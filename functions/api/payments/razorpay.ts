/**
 * POST /api/payments/razorpay — messages from Razorpay, so a payment counts even if the customer closed the page.
 * In the Razorpay dashboard add this address as a webhook with these events, and save the same secret as RAZORPAY_WEBHOOK_SECRET:
 *   payment_link.paid, payment_link.cancelled, payment_link.expired   payments and changes on payment links
 *   payment.captured                                                 payments from the traveler dashboard
 *   refund.processed                                                 refunds made at Razorpay
 */

import { json, select, service, type Env } from '../../../shared/db'
import { readEnv } from '../../../shared/deskGate'
import { recordEvent } from '../../../shared/events'
import type { PaymentRequestRow } from '../../../shared/finance'
import { confirmRequest } from '../../../shared/financeStore'
import { linkRowsFor, markLink, recordLinkPayment } from '../../../shared/linkStore'
import { signatureMatches, type GatewayPayment } from '../../../shared/gateway'

type Message = {
  event?: string
  payload?: { payment_link?: { entity?: { id?: string } }; payment?: { entity?: GatewayPayment }; refund?: { entity?: { amount?: number; id?: string } } }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const secret = readEnv(context.env, 'RAZORPAY_WEBHOOK_SECRET')
  const db = service(context.env)
  if (!secret || !db) return json({ error: 'Not set up.' }, 503)
  const raw = await context.request.text()
  if (!(await signatureMatches(secret, raw, context.request.headers.get('X-Razorpay-Signature') ?? ''))) return json({ error: 'Not recognised.' }, 401)

  let message: Message
  try {
    message = JSON.parse(raw) as Message
  } catch {
    return json({ error: 'Not readable.' }, 400)
  }
  const payment = message.payload?.payment?.entity
  const linkId = message.payload?.payment_link?.entity?.id

  try {
    if (linkId) {
      const [link] = await linkRowsFor(db, { gateway_link_id: `eq.${linkId}` })
      // A link made by hand at Razorpay belongs to no trip here.
      if (!link) return json({ ok: true })
      if (message.event === 'payment_link.paid' && payment?.status === 'captured' && payment.currency === 'INR') await recordLinkPayment(db, link, payment)
      if (message.event === 'payment_link.cancelled') await markLink(db, link, 'cancelled', 'Razorpay')
      if (message.event === 'payment_link.expired') await markLink(db, link, 'expired', 'Razorpay')
      return json({ ok: true })
    }
    if (!payment) return json({ ok: true })
    const find = (filter: Record<string, string>) => select<PaymentRequestRow>(db, 'payment_requests', filter)
    // A payment on a link has no order of ours, so it is found by its own id.
    const [request] = [...(await find({ gateway_payment_id: `eq.${payment.id}` })), ...(payment.order_id ? await find({ gateway_order_id: `eq.${payment.order_id}` }) : [])]
    if (!request) return json({ ok: true })
    if (message.event === 'payment.captured' && request.status !== 'confirmed') {
      if (payment.status !== 'captured' || payment.amount !== request.amount * 100 || payment.currency !== 'INR') return json({ ok: true })
      await confirmRequest(db, request, { name: 'Online payment', gatewayPaymentId: payment.id, gatewayMethod: payment.method })
    }
    if (message.event === 'refund.processed') {
      const amount = Math.round((message.payload?.refund?.entity?.amount ?? 0) / 100)
      await recordEvent(db, { leadId: request.lead_id, kind: 'payment_refunded', detail: `₹${amount.toLocaleString('en-IN')} was refunded at Razorpay. Add the refund to the trip’s payments.` })
    }
    return json({ ok: true })
  } catch {
    // Razorpay tries again later when it does not get a success.
    return json({ error: 'Try again.' }, 500)
  }
}
