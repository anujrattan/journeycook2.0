/** The steps of a payment made from the traveler dashboard. Payment links have their own in linkStore.ts. */

import { CLIENT_ID } from './crm'
import { insert, json, select, type Env, type Service } from './db'
import { recordEvent } from './events'
import type { PaymentRequestRow } from './finance'
import { confirmRequest } from './financeStore'
import { capturePayment, createOrder, fetchPayment, gatewayKeys, signatureMatches } from './gateway'
import { clipText } from './notify'
import type { Settings } from './settings'

export const rupees = (value: number) => `₹${value.toLocaleString('en-IN')}`

export type Paying = {
  leadId: string
  invoiceId: string | null
  email: string
  amount: number
}

/** Opens an online payment. Returns what the browser needs to show the gateway's form. */
export async function startOnline(
  env: Env,
  db: Service,
  paying: Paying,
  show: { settings: Settings; description: string; prefill: { name: string; email: string; contact: string } },
): Promise<Response> {
  const keys = show.settings.finance.payOnline ? gatewayKeys(env) : null
  if (!keys) return json({ error: 'Online payment is not switched on. Please pay by UPI or bank transfer.' }, 503)
  let order: { id: string }
  try {
    order = await createOrder(keys, paying.amount, paying.leadId)
  } catch {
    return json({ error: 'The payment service did not answer. You have not been charged. Try again.' }, 502)
  }
  await insert(
    db,
    'payment_requests',
    { client_id: CLIENT_ID, lead_id: paying.leadId, invoice_id: paying.invoiceId, payer_email: paying.email, amount: paying.amount, method: 'gateway', status: 'created', gateway_order_id: order.id },
    {},
    'return=minimal',
  )
  return json({ order: order.id, key: keys.id, amount: paying.amount * 100, name: show.settings.business.tradeName, description: show.description, prefill: show.prefill })
}

/** Letters and digits only, so "UTR 123-456" and "utr123456" are the same payment. */
export const bareReference = (value: string | null | undefined) => (value ?? '').replace(/[^A-Za-z0-9]/g, '').toLowerCase()

/** The customer says they paid. It counts once an admin confirms it. Null when it was saved. */
export async function reportPaid(db: Service, paying: Paying, input: { method: unknown; reference: unknown; balance: number | null }): Promise<Response | null> {
  const method = input.method === 'bank_transfer' ? 'bank_transfer' : 'upi'
  const reference = clipText(input.reference, 60).replace(/\s+/g, ' ')
  if (bareReference(reference).length < 6) return json({ error: 'Add the reference number from your payment. It helps us find it.' }, 400)
  const same = await select<PaymentRequestRow>(db, 'payment_requests', { lead_id: `eq.${paying.leadId}`, status: 'in.(reported,confirmed)', select: 'id,reference,amount,status' })
  if (same.some((item) => bareReference(item.reference) === bareReference(reference))) return json({ error: 'You already told us about this payment.' }, 409)
  const waiting = same.filter((item) => item.status === 'reported').reduce((sum, item) => sum + item.amount, 0)
  if (input.balance !== null && waiting + paying.amount > input.balance) {
    return json({ error: `You already have ${rupees(waiting)} waiting to be confirmed. That and this payment are more than the balance.` }, 409)
  }
  await insert(
    db,
    'payment_requests',
    { client_id: CLIENT_ID, lead_id: paying.leadId, invoice_id: paying.invoiceId, payer_email: paying.email, amount: paying.amount, method, status: 'reported', reference },
    {},
    'return=minimal',
  )
  await recordEvent(db, {
    leadId: paying.leadId,
    kind: 'payment_reported',
    detail: `${rupees(paying.amount)} by ${method === 'upi' ? 'UPI' : 'bank transfer'}, reference ${reference}`,
    actor: paying.email,
  })
  return null
}

/** The browser came back from the gateway. The payment is checked with the gateway itself. Null when it is on the trip. */
export async function verifyOnline(env: Env, db: Service, body: Record<string, unknown>, leadId: string): Promise<Response | null> {
  const keys = gatewayKeys(env)
  const order = clipText(body.order, 60)
  const paymentId = clipText(body.payment, 60)
  if (!keys || !(await signatureMatches(keys.secret, `${order}|${paymentId}`, clipText(body.signature, 80)))) {
    return json({ error: 'The payment could not be checked. If money left your account, it will show here shortly.' }, 400)
  }
  const [request] = await select<PaymentRequestRow>(db, 'payment_requests', {
    gateway_order_id: `eq.${order}`,
    lead_id: `eq.${leadId}`,
  })
  if (!request) return json({ error: 'That payment is not on this trip.' }, 404)
  if (request.status === 'confirmed') return null
  let payment = await fetchPayment(keys, paymentId)
  if (payment.order_id !== order || payment.amount !== request.amount * 100 || payment.currency !== 'INR') {
    return json({ error: 'The payment does not match this trip. Please contact us.' }, 400)
  }
  if (payment.status === 'authorized') {
    // The gateway may capture it on its own at the same moment, so look again before giving up.
    payment = await capturePayment(keys, payment).catch(() => fetchPayment(keys, paymentId))
  }
  if (payment.status !== 'captured') {
    return json({ error: 'Your payment is still being processed. It will show here once it completes.', code: 'processing' }, 202)
  }
  await confirmRequest(db, request, { name: 'Online payment', gatewayPaymentId: payment.id, gatewayMethod: payment.method })
  return null
}
