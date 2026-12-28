/** GET ?trip=&id= — the customer's copy of an invoice, ready to print or save as a PDF. */

import { json, service, type Env } from '../../../shared/db'
import { readEnv } from '../../../shared/deskGate'
import { settleInvoices } from '../../../shared/finance'
import { invoicesFor, isPayer, paidSoFar } from '../../../shared/financeStore'
import { gatewayKeys } from '../../../shared/gateway'
import { invoiceHtml } from '../../../shared/invoiceHtml'
import { invoiceView } from '../../../shared/invoiceView'
import { isUuid, readJourney } from '../../../shared/journey'
import { findLead } from '../../../shared/journeyStore'
import { loadSettings } from '../../../shared/settingsStore'
import { readTravelerSession } from '../../../shared/travelerGate'

const LOGO = '/assets/logos/JC%20-%20No%20bg.png'

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to see your invoices.' }, 401)
  const db = service(context.env)
  if (!db) return json({ error: 'Invoices are not available yet.' }, 503)
  const params = new URL(context.request.url).searchParams
  const trip = params.get('trip') ?? ''
  const id = params.get('id') ?? ''
  const missing = json({ error: 'That invoice is not on this trip.' }, 404)
  if (!isUuid(trip) || !isUuid(id)) return missing
  try {
    const [lead, invoices, settings] = await Promise.all([findLead(db, trip), invoicesFor(db, [trip], true), loadSettings(db)])
    const invoice = invoices.find((item) => item.id === id)
    const journey = readJourney(lead?.additional_data)
    if (!lead || !invoice || !isPayer(email, lead.email, journey)) return missing
    const paid = settleInvoices(invoices, journey.payments, paidSoFar(journey)).get(invoice.id) ?? 0
    const page = invoiceHtml(invoiceView(invoice, settings, paid, LOGO, gatewayKeys(context.env) !== null), { toolbar: true })
    return new Response(page, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'self'",
      },
    })
  } catch {
    return json({ error: 'The invoice could not be loaded. Try again.' }, 502)
  }
}
