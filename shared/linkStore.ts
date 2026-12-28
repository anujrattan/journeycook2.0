/** Keeps payment links in step with Razorpay. The CRM and the Razorpay webhook both use it. */

import { CLIENT_ID } from './crm'
import { insert, select, update, type Service } from './db'
import type { PaymentRequestRow } from './finance'
import { confirmRequest } from './financeStore'
import { cancelPaymentLink, fetchPaymentLink, GatewayError, type GatewayKeys, type GatewayLink } from './gateway'
import { readJourney } from './journey'
import { findLead } from './journeyStore'
import type { PayLinkRow } from './payLinks'

export async function linkRowsFor(db: Service, filter: Record<string, string>): Promise<PayLinkRow[]> {
  return select<PayLinkRow>(db, 'payment_links', { client_id: `eq.${CLIENT_ID}`, order: 'created_at.asc', ...filter })
}

/** Puts a payment made on a link onto its trip, once, however many times Razorpay reports it. */
export async function recordLinkPayment(db: Service, link: PayLinkRow, payment: { id: string; amount: number; method?: string }): Promise<void> {
  const known = () => select<PaymentRequestRow>(db, 'payment_requests', { gateway_payment_id: `eq.${payment.id}` })
  let [request] = await known()
  if (!request) {
    const lead = await findLead(db, link.lead_id)
    const email = readJourney(lead?.additional_data).trip?.contactEmail ?? lead?.email ?? ''
    const row = {
      client_id: CLIENT_ID,
      lead_id: link.lead_id,
      invoice_id: link.invoice_id,
      link_id: link.id,
      payer_email: email,
      amount: Math.round(payment.amount / 100),
      method: 'gateway',
      status: 'created',
      gateway_payment_id: payment.id,
    }
    // Two messages about the same payment can arrive together. The payment id is unique, so the second one finds the first.
    ;[request] = await insert<PaymentRequestRow>(db, 'payment_requests', row).catch(known)
  }
  if (!request) throw new Error('The payment was not saved.')
  if (request.status !== 'confirmed') await confirmRequest(db, request, { name: 'Online payment', gatewayPaymentId: payment.id, gatewayMethod: payment.method })
}

/** Asks Razorpay what happened on a link and catches up with it. */
export async function syncLink(db: Service, keys: GatewayKeys, link: PayLinkRow): Promise<GatewayLink> {
  const now = await fetchPaymentLink(keys, link.gateway_link_id)
  for (const payment of now.payments ?? []) {
    if (payment.status === 'captured') await recordLinkPayment(db, link, { id: payment.payment_id, amount: payment.amount, method: payment.method })
  }
  if (now.status === 'cancelled' || now.status === 'expired') await markLink(db, link, now.status, null)
  return now
}

export async function markLink(db: Service, link: PayLinkRow, status: 'cancelled' | 'expired', by: string | null): Promise<void> {
  await update(db, 'payment_links', { client_id: `eq.${CLIENT_ID}`, id: `eq.${link.id}`, status: 'eq.open' }, { status, closed_by: by, updated_at: new Date().toISOString() })
}

/** Makes sure nobody can pay on a link any more. "paid" means the customer got there first, and the payment is now on the trip. */
export async function closeLink(db: Service, keys: GatewayKeys, link: PayLinkRow): Promise<'closed' | 'paid'> {
  if (link.status !== 'open') return 'closed'
  try {
    await cancelPaymentLink(keys, link.gateway_link_id)
    return 'closed'
  } catch (reason: unknown) {
    // Links made with the test keys are unknown to the live ones, so there is nothing left to close.
    if (reason instanceof GatewayError && /does not exist/i.test(reason.message)) return 'closed'
    const now = await syncLink(db, keys, link)
    if (now.status === 'paid' || now.status === 'partially_paid') return 'paid'
    if (now.status === 'cancelled' || now.status === 'expired') return 'closed'
    throw reason
  }
}
