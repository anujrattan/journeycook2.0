import { CLIENT_ID, type LeadRow } from './crm'
import { rpc, select, type Service } from './db'
import { recordEvent } from './events'
import { paidTotal, toInvoice, type FinanceTrip, type Invoice, type InvoiceRow, type PaymentRequestRow } from './finance'
import { normalizeEmail, readJourney, type Journey, type PaymentMode } from './journey'

export async function invoicesFor(db: Service, leadIds: string[], issuedOnly = false): Promise<Invoice[]> {
  if (leadIds.length === 0) return []
  const query: Record<string, string> = { client_id: `eq.${CLIENT_ID}`, lead_id: `in.(${leadIds.join(',')})`, order: 'created_at.desc' }
  if (issuedOnly) query.status = 'neq.draft'
  return (await select<InvoiceRow>(db, 'invoices', query)).map(toInvoice)
}

export async function findInvoice(db: Service, id: string): Promise<Invoice | null> {
  const rows = await select<InvoiceRow>(db, 'invoices', { id: `eq.${id}`, client_id: `eq.${CLIENT_ID}` })
  return rows[0] ? toInvoice(rows[0]) : null
}

/** The person the trip is booked under. Others travelling can see the trip, but not the bills. */
export function isPayer(email: string, leadEmail: string | null, journey: Journey): boolean {
  const needle = normalizeEmail(email)
  return Boolean(needle) && (needle === normalizeEmail(journey.trip?.contactEmail) || needle === normalizeEmail(leadEmail))
}

/** What the customer agreed to pay. */
export function agreedTotal(journey: Journey): number | null {
  return journey.trip?.total ?? (journey.quote?.status === 'accepted' ? journey.quote.amount : null)
}

export function paidSoFar(journey: Journey): number {
  return journey.payments.length > 0 ? paidTotal(journey.payments) : (journey.trip?.paid ?? 0)
}

export function toFinanceTrip(row: LeadRow): FinanceTrip | null {
  const journey = readJourney(row.additional_data)
  if (!journey.trip) return null
  const desk = (row.additional_data as { desk?: { owner?: unknown } } | null)?.desk
  return {
    leadId: row.id,
    customer: `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim() || journey.trip.contactEmail,
    email: journey.trip.contactEmail,
    phone: row.phone,
    title: journey.trip.title,
    destination: journey.trip.destination,
    stage: row.status ?? 'New',
    tripStatus: journey.trip.status,
    start: journey.trip.start,
    end: journey.trip.end,
    owner: typeof desk?.owner === 'string' ? desk.owner : null,
    total: agreedTotal(journey),
    paid: paidSoFar(journey),
    quote: journey.quote?.amount ?? null,
    quoteAccepted: journey.quote?.status === 'accepted',
    cost: journey.quote?.dmcAmount ?? null,
    payments: journey.payments,
  }
}

const GATEWAY_MODES: Record<string, PaymentMode> = { upi: 'upi', card: 'card', emi: 'card', netbanking: 'bank_transfer' }

/** Today in India, which is what goes on the receipt. */
export function indiaToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
}

/** Puts a confirmed payment on the trip, once, however many times it is reported. */
export async function confirmRequest(
  db: Service,
  request: PaymentRequestRow,
  by: { name: string; gatewayPaymentId?: string; gatewayMethod?: string },
): Promise<boolean> {
  const mode: PaymentMode = request.method === 'gateway' ? (GATEWAY_MODES[by.gatewayMethod ?? ''] ?? 'other') : request.method === 'bank_transfer' ? 'bank_transfer' : 'upi'
  const reference = by.gatewayPaymentId ? `Online ${by.gatewayPaymentId}` : request.reference ? `Ref ${request.reference}` : null
  const result = await rpc<{ lead_id: string; added: boolean }[]>(db, 'confirm_payment', {
    p_request: request.id,
    p_client: CLIENT_ID,
    p_payment: {
      id: crypto.randomUUID(),
      date: indiaToday(),
      amount: request.amount,
      mode,
      note: reference,
      refund: false,
      invoiceId: request.invoice_id,
      linkId: request.link_id,
    },
    p_gateway_payment: by.gatewayPaymentId ?? null,
    p_by: by.name,
  })
  const added = result[0]?.added === true
  if (added && by.gatewayPaymentId) {
    await recordEvent(db, {
      leadId: request.lead_id,
      kind: 'payment_received',
      detail: `₹${request.amount.toLocaleString('en-IN')} paid online`,
      actor: request.payer_email,
    })
  }
  return added
}
