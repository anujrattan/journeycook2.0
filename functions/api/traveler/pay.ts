/**
 * Paying for a trip.
 *   report  the customer paid by UPI or bank transfer. An admin confirms it before it counts.
 *   order   starts an online payment with the gateway.
 *   verify  the browser came back from the gateway. The payment is checked with the gateway itself.
 */

import { balanceOf, loadBilling, toBilledTrip } from '../../../shared/billing'
import { json, readBody, service, type Env } from '../../../shared/db'
import { readEnv } from '../../../shared/deskGate'
import { settleInvoices } from '../../../shared/finance'
import { invoicesFor, isPayer, paidSoFar } from '../../../shared/financeStore'
import { gatewayKeys } from '../../../shared/gateway'
import { isUuid, readJourney } from '../../../shared/journey'
import { findLead } from '../../../shared/journeyStore'
import { tooMany, withinLimits } from '../../../shared/limits'
import { linkRowsFor } from '../../../shared/linkStore'
import { reportPaid, rupees, startOnline, verifyOnline } from '../../../shared/payFlow'
import { linkLeft, linkReceived } from '../../../shared/payLinks'
import { loadSettings } from '../../../shared/settingsStore'
import { readTravelerSession } from '../../../shared/travelerGate'

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to pay for your trip.' }, 401)
  const db = service(context.env)
  if (!db) return json({ error: 'Payments are not available yet.' }, 503)
  const body = await readBody(context.request)
  const tripId = typeof body?.trip === 'string' ? body.trip : ''
  if (!body || !isUuid(tripId)) return json({ error: 'Choose a trip first.' }, 400)

  try {
    const lead = await findLead(db, tripId)
    const journey = readJourney(lead?.additional_data)
    if (!lead || !journey.trip || !isPayer(email, lead.email, journey)) return json({ error: 'That trip is not on this sign-in.' }, 404)

    const billed = async () => {
      const fresh = await findLead(db, tripId)
      return fresh ? json({ trip: toBilledTrip(fresh, email, await loadBilling(context.env, db, [tripId])) }) : json({ error: 'That trip is not on this sign-in.' }, 404)
    }
    if (body.action === 'verify') return (await verifyOnline(context.env, db, body, tripId)) ?? (await billed())
    if (body.action !== 'report' && body.action !== 'order') return json({ error: 'That action is not available.' }, 400)
    if (!(await withinLimits(context.env, context.request, [{ name: 'pay', max: 20, seconds: 3600, by: email }]))) return tooMany()

    const [invoices, links] = await Promise.all([invoicesFor(db, [tripId], true), linkRowsFor(db, { lead_id: `eq.${tripId}`, status: 'eq.open' })])
    // What an open payment link asks for is paid on that link, so it is never paid twice.
    const asked = (invoiceId: string | null) => links.filter((link) => !invoiceId || link.invoice_id === invoiceId).reduce((sum, link) => sum + linkLeft(link, linkReceived(link, journey.payments)), 0)
    const balance = balanceOf(journey, invoices)
    const amount = typeof body.amount === 'number' && Number.isInteger(body.amount) ? body.amount : 0
    const invoiceId = typeof body.invoice === 'string' && body.invoice ? body.invoice : null
    const invoice = invoiceId ? invoices.find((item) => item.id === invoiceId && item.status === 'issued') : null
    if (invoiceId && !invoice) return json({ error: 'That invoice can no longer be paid.' }, 400)
    if (balance === null) return json({ error: 'The price of this trip is not agreed yet.' }, 400)
    const due = invoice ? invoice.total - (settleInvoices(invoices, journey.payments, paidSoFar(journey)).get(invoice.id) ?? 0) : balance
    if (Math.min(balance, due) <= 0) return json({ error: 'This is already paid in full.' }, 400)
    const most = Math.min(balance - asked(null), invoice ? due - asked(invoice.id) : Infinity)
    if (most <= 0) return json({ error: 'Please use the payment link we sent you for this.' }, 409)
    if (amount < 1) return json({ error: 'Enter the amount in whole rupees.' }, 400)
    if (amount > most) return json({ error: `The most you can pay here is ${rupees(most)}.` }, 400)

    const paying = { leadId: tripId, invoiceId: invoice?.id ?? null, email, amount }
    const settings = await loadSettings(db)
    if (body.action === 'order') {
      return await startOnline(context.env, db, paying, {
        settings,
        description: invoice?.number ? `Invoice ${invoice.number}` : journey.trip.title,
        prefill: { name: `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim(), email, contact: lead.phone ?? '' },
      })
    }
    if (settings.finance.payOnline && gatewayKeys(context.env)) return json({ error: 'Please pay online. We no longer take direct transfers here.' }, 409)
    return (await reportPaid(db, paying, { method: body.method, reference: body.reference, balance })) ?? (await billed())
  } catch {
    return json({ error: 'That did not go through. Please try again.' }, 502)
  }
}
