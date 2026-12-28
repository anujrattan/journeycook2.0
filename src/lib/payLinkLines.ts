import { tripTotal, type FinanceTrip, type Invoice } from '../../shared/finance'
import { linkLeft, linkReceived, linkState, type PayLink, type PayLinkState } from '../../shared/payLinks'
import type { Finance } from './financeClient'
import { invoiceLines } from './financeReport'

export type PayLinkLine = {
  link: PayLink
  trip: FinanceTrip | null
  invoice: Invoice | null
  received: number
  /** What the link still asks for. */
  left: number
  state: PayLinkState
}

export function payLinkLines(finance: Finance): PayLinkLine[] {
  const trips = new Map(finance.trips.map((trip) => [trip.leadId, trip]))
  return finance.links.map((link) => {
    const trip = trips.get(link.leadId) ?? null
    const received = linkReceived(link, trip?.payments ?? [])
    return {
      link,
      trip,
      invoice: finance.invoices.find((item) => item.id === link.invoiceId) ?? null,
      received,
      left: linkLeft(link, received),
      state: linkState(link, received, finance.today),
    }
  })
}

/** What to ask for next on a trip or one of its invoices, leaving out what other open links already ask for. */
export function nextAsk(finance: Finance, leadId: string, invoiceId: string): { due: number | null; asked: number; /** Payments the customer reported that nobody has confirmed. */ reported: number; amount: number | null; purpose: string; dueDate: string } {
  const trip = finance.trips.find((item) => item.leadId === leadId)
  const lines = invoiceLines(finance.trips, finance.invoices, finance.today).filter((line) => line.invoice.leadId === leadId)
  const line = invoiceId ? lines.find((item) => item.invoice.id === invoiceId) : undefined
  const total = trip ? tripTotal(trip.total, lines.map((item) => item.invoice)) : null
  const due = line ? line.invoice.total - line.paid : total === null || !trip ? null : Math.max(0, total - trip.paid)
  const asked = payLinkLines(finance)
    .filter((item) => item.link.leadId === leadId && (!invoiceId || item.link.invoiceId === invoiceId))
    .reduce((sum, item) => sum + item.left, 0)
  const reported = finance.requests.filter((item) => item.leadId === leadId && item.status === 'reported').reduce((sum, item) => sum + item.amount, 0)
  const dueDate = line?.invoice.dueDate ?? ''
  return {
    due,
    asked,
    reported,
    amount: due === null ? null : Math.max(0, due - asked - reported) || null,
    purpose: (trip?.paid ?? 0) + asked + reported > 0 ? 'Balance' : 'Advance',
    dueDate: dueDate >= finance.today ? dueDate : '',
  }
}
