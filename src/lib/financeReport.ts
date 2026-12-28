import { invoiceState, paidTotal, settleInvoices, tripTotal, type FinanceTrip, type Invoice, type InvoiceState } from '../../shared/finance'
import type { JourneyPayment } from '../../shared/journey'

const BOOKED = new Set(['Booked', 'Traveling', 'Completed'])
const DEAD = new Set(['Lost', 'Cancelled'])

export type Period = 'month' | 'year' | 'all'
export type LedgerLine = { trip: FinanceTrip; payment: JourneyPayment }
export type InvoiceLine = { invoice: Invoice; trip: FinanceTrip | null; paid: number; state: InvoiceState }
export type Receivable = { trip: FinanceTrip; total: number; paid: number; due: number; overdue: number; dueDate: string | null }

/** The first day of the period. The financial year runs April to March. */
export function periodStart(period: Period, today: string): string {
  if (period === 'all') return ''
  if (period === 'month') return `${today.slice(0, 7)}-01`
  return `${Number(today.slice(0, 4)) - (Number(today.slice(5, 7)) < 4 ? 1 : 0)}-04-01`
}

export function invoiceLines(trips: FinanceTrip[], invoices: Invoice[], today: string): InvoiceLine[] {
  const byLead = new Map(trips.map((trip) => [trip.leadId, trip]))
  const paidOn = new Map<string, number>()
  for (const trip of trips) {
    for (const [id, paid] of settleInvoices(invoices.filter((item) => item.leadId === trip.leadId), trip.payments, trip.paid)) paidOn.set(id, paid)
  }
  return invoices.map((invoice) => {
    const trip = byLead.get(invoice.leadId) ?? null
    const paid = paidOn.get(invoice.id) ?? 0
    return { invoice, trip, paid, state: invoiceState(invoice, paid, today) }
  })
}

/** Every payment and refund, newest first. */
export function ledger(trips: FinanceTrip[]): LedgerLine[] {
  return trips.flatMap((trip) => trip.payments.map((payment) => ({ trip, payment }))).sort((a, b) => b.payment.date.localeCompare(a.payment.date))
}

/** The last `count` months with what came in, less refunds. */
function monthly(lines: LedgerLine[], today: string, count: number) {
  const months: { month: string; amount: number }[] = []
  const date = new Date(`${today.slice(0, 7)}-01T00:00:00Z`)
  for (let index = 0; index < count; index++) {
    const month = date.toISOString().slice(0, 7)
    months.unshift({ month, amount: paidTotal(lines.filter((line) => line.payment.date.startsWith(month)).map((line) => line.payment)) })
    date.setUTCMonth(date.getUTCMonth() - 1)
  }
  return months
}

export function financeSummary(trips: FinanceTrip[], lines: InvoiceLine[], today: string, period: Period) {
  const from = periodStart(period, today)
  const payments = ledger(trips)
  const inPeriod = payments.filter((line) => line.payment.date >= from)
  // Trips whose amount paid was typed in, with no dated payments, can only count towards all time.
  const undated = period === 'all' ? trips.filter((trip) => trip.payments.length === 0).reduce((sum, trip) => sum + trip.paid, 0) : 0
  const issued = lines.filter((line) => line.invoice.status === 'issued')

  const receivables: Receivable[] = []
  let bookedValue = 0
  let bookedCount = 0
  let margin = 0
  let marginBase = 0
  let marginCount = 0
  for (const trip of trips) {
    const mine = issued.filter((line) => line.invoice.leadId === trip.leadId)
    if (DEAD.has(trip.stage)) continue
    const agreed = BOOKED.has(trip.stage) || trip.quoteAccepted || mine.length > 0
    if (!agreed) continue
    const total = tripTotal(trip.total ?? trip.quote, mine.map((line) => line.invoice)) ?? 0
    bookedValue += total
    bookedCount += 1
    if (trip.quote !== null && trip.cost !== null) {
      margin += trip.quote - trip.cost
      marginBase += trip.quote
      marginCount += 1
    }
    const due = total - trip.paid
    if (due > 0) {
      const late = mine.filter((line) => line.state === 'overdue')
      const open = mine.filter((line) => line.state === 'due' || line.state === 'part' || line.state === 'overdue').map((line) => line.invoice.dueDate).filter((value) => value !== null).sort()
      receivables.push({
        trip,
        total,
        paid: trip.paid,
        due,
        overdue: Math.min(due, late.reduce((sum, line) => sum + line.invoice.total - line.paid, 0)),
        dueDate: open[0] ?? null,
      })
    }
  }
  receivables.sort((a, b) => b.overdue - a.overdue || (a.trip.start ?? '9999').localeCompare(b.trip.start ?? '9999'))

  const modes = new Map<string, number>()
  for (const { payment } of inPeriod) modes.set(payment.mode, (modes.get(payment.mode) ?? 0) + (payment.refund ? -payment.amount : payment.amount))

  return {
    collected: paidTotal(inPeriod.map((line) => line.payment)) + undated,
    refunded: inPeriod.filter((line) => line.payment.refund).reduce((sum, line) => sum + line.payment.amount, 0),
    receipts: inPeriod.filter((line) => !line.payment.refund).length,
    invoiced: issued.filter((line) => (line.invoice.issueDate ?? '') >= from).reduce((sum, line) => sum + line.invoice.total, 0),
    invoicedCount: issued.filter((line) => (line.invoice.issueDate ?? '') >= from).length,
    outstanding: receivables.reduce((sum, item) => sum + item.due, 0),
    overdue: receivables.reduce((sum, item) => sum + item.overdue, 0),
    overdueCount: receivables.filter((item) => item.overdue > 0).length,
    bookedValue,
    bookedCount,
    margin,
    marginCount,
    marginPercent: marginBase > 0 ? Math.round((margin / marginBase) * 100) : null,
    modes: [...modes.entries()].filter(([, amount]) => amount > 0).sort((a, b) => b[1] - a[1]),
    months: monthly(payments, today, 6),
    receivables,
  }
}
