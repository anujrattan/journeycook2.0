/** What the customer who booked a trip sees about bills, and what they can pay. */

import type { LeadRow } from './crm'
import { select, type Env, type Service } from './db'
import { invoiceState, settleInvoices, toPaymentRequest, tripTotal, type Invoice, type PaymentRequest, type PaymentRequestRow } from './finance'
import { agreedTotal, indiaToday, invoicesFor, isPayer, paidSoFar } from './financeStore'
import { gatewayKeys } from './gateway'
import { readJourney, toTravelerTrip, type Journey, type TravelerTrip, type TripBilling } from './journey'
import { linkRowsFor } from './linkStore'
import { linkLeft, linkReceived, type PayLinkRow } from './payLinks'
import type { Settings } from './settings'
import { loadSettings } from './settingsStore'

export type BillingContext = { settings: Settings; online: boolean; invoices: Invoice[]; requests: PaymentRequest[]; links: PayLinkRow[] }

export async function loadBilling(env: Env, db: Service, leadIds: string[]): Promise<BillingContext> {
  const settings = await loadSettings(db)
  const online = settings.finance.payOnline && gatewayKeys(env) !== null
  if (leadIds.length === 0) return { settings, online, invoices: [], requests: [], links: [] }
  const [invoices, requests, links] = await Promise.all([
    invoicesFor(db, leadIds, true),
    select<PaymentRequestRow>(db, 'payment_requests', { lead_id: `in.(${leadIds.join(',')})`, status: 'in.(reported,rejected)', order: 'created_at.desc' }),
    linkRowsFor(db, { lead_id: `in.(${leadIds.join(',')})`, status: 'eq.open' }),
  ])
  return { settings, online, invoices, requests: requests.map(toPaymentRequest), links }
}

/** What is still owed on the whole trip, or null when no price is agreed yet. */
export function balanceOf(journey: Journey, invoices: Invoice[]): number | null {
  const total = tripTotal(agreedTotal(journey), invoices)
  return total === null ? null : Math.max(0, total - paidSoFar(journey))
}

const MONTH = 30 * 86_400_000

export function toBilledTrip(row: LeadRow, viewer: string, context: BillingContext): TravelerTrip {
  const journey = readJourney(row.additional_data)
  const trip = toTravelerTrip(row.id, journey, viewer)
  const invoices = context.invoices.filter((item) => item.leadId === row.id)
  const total = tripTotal(trip.total, invoices)
  const billed: TravelerTrip = { ...trip, total, balance: total === null ? null : Math.max(0, total - (trip.paid ?? 0)) }
  if (!isPayer(viewer, row.email, journey)) return billed

  const { finance, business } = context.settings
  const today = indiaToday()
  const settled = settleInvoices(invoices, journey.payments, paidSoFar(journey))
  const requests = context.requests.filter((item) => item.leadId === row.id)
  const billing: TripBilling = {
    invoices: invoices.map((item) => {
      const paid = settled.get(item.id) ?? 0
      return {
        id: item.id,
        number: item.number ?? '',
        total: item.total,
        paid,
        issueDate: item.issueDate,
        dueDate: item.dueDate,
        state: invoiceState(item, paid, today) as TripBilling['invoices'][number]['state'],
      }
    }),
    waiting: requests.filter((item) => item.status === 'reported').map((item) => ({ id: item.id, amount: item.amount, reference: item.reference, at: item.createdAt })),
    declined: requests
      .filter((item) => item.status === 'rejected' && Date.now() - Date.parse(item.createdAt) < MONTH)
      .map((item) => ({ id: item.id, amount: item.amount, reference: item.reference, note: item.note })),
    links: context.links
      .filter((link) => link.lead_id === row.id && linkLeft(link, linkReceived(link, journey.payments)) > 0)
      .map((link) => ({ url: link.url, code: link.code, purpose: link.purpose, amount: link.amount, dueDate: link.due_date, invoiceId: link.invoice_id })),
    online: context.online,
    // With Razorpay on, money comes in only through it, so every payment can be matched to a trip.
    upi: !context.online && finance.upiId ? { id: finance.upiId, name: finance.accountName || business.legalName || business.tradeName } : null,
    bank: !context.online && finance.accountNumber
      ? { bankName: finance.bankName, accountName: finance.accountName, accountNumber: finance.accountNumber, ifsc: finance.ifsc }
      : null,
  }
  return { ...billed, billing }
}
