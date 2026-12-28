/**
 * The Finance section. Admins only.
 * GET returns every trip's money, the invoices, reported payments, templates and setup.
 * POST runs one action and returns the same again, so the screen is always current.
 */

import { balanceOf } from '../../../shared/billing'
import { CLIENT_ID, LEAD_SELECT, type LeadRow } from '../../../shared/crm'
import { DbError, insert, json, NOT_READY, readBody, remove, rpc, select, selectAll, service, UNREACHABLE, update, type Env, type Service } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse, type DeskActor } from '../../../shared/deskAccount'
import {
  financialYear,
  invoiceProblem,
  invoiceTotals,
  paidTotal,
  readInvoiceContent,
  readTemplate,
  sellerFrom,
  settleInvoices,
  toInvoice,
  toPaymentRequest,
  type Invoice,
  type InvoiceRow,
  type InvoiceTemplate,
  type PaymentRequestRow,
} from '../../../shared/finance'
import { confirmRequest, findInvoice, indiaToday, invoicesFor, paidSoFar, toFinanceTrip } from '../../../shared/financeStore'
import { cancelPaymentLink, createPaymentLink, GatewayError, gatewayKeys, gatewayStatus } from '../../../shared/gateway'
import { savePayments } from '../../../shared/itinerary'
import { isUuid, PAYMENT_MODES, readJourney, type Journey, type JourneyPayment } from '../../../shared/journey'
import { changeJourney, findLead, isAdmin, LIVE } from '../../../shared/journeyStore'
import { closeLink, linkRowsFor, markLink, syncLink } from '../../../shared/linkStore'
import { clipText, emailDesk } from '../../../shared/notify'
import { bareReference, rupees } from '../../../shared/payFlow'
import { linkLeft, linkReceived, newLinkCode, toPayLink, type PayLinkRow } from '../../../shared/payLinks'
import { loadSettings } from '../../../shared/settingsStore'
import { mailTraveler } from '../../../shared/travelerMail'

type TemplateRow = { id: string; name: string; is_default: boolean; config: unknown }

async function overview(env: Env, db: Service) {
  const [rows, invoices, requests, links, templates, settings] = await Promise.all([
    selectAll<LeadRow>(db, 'leads', { ...LIVE, 'additional_data->journey': 'not.is.null', select: LEAD_SELECT, order: 'created_at.desc' }),
    selectAll<InvoiceRow>(db, 'invoices', { client_id: `eq.${CLIENT_ID}`, order: 'created_at.desc' }),
    selectAll<PaymentRequestRow>(db, 'payment_requests', { client_id: `eq.${CLIENT_ID}`, status: 'neq.created', order: 'created_at.desc' }),
    selectAll<PayLinkRow>(db, 'payment_links', { client_id: `eq.${CLIENT_ID}`, order: 'created_at.desc' }),
    select<TemplateRow>(db, 'invoice_templates', { client_id: `eq.${CLIENT_ID}`, deleted_at: 'is.null', order: 'created_at.asc' }),
    loadSettings(db),
  ])
  return {
    trips: rows.map(toFinanceTrip).filter((trip) => trip !== null),
    invoices: invoices.map(toInvoice),
    requests: requests.map(toPaymentRequest),
    links: links.map(toPayLink),
    templates: templates.map((row): InvoiceTemplate => ({ id: row.id, name: row.name, isDefault: row.is_default, config: readTemplate(row.config) })),
    settings,
    ...gatewayStatus(env),
    today: indiaToday(),
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (!isAdmin(actor)) return json({ error: 'Finance is for admins only.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  try {
    return json(await overview(context.env, db))
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

type Done = { invoiceId?: string; linkId?: string; mailSent?: boolean; mailError?: string }
type Work = { env: Env; request: Request; db: Service; actor: DeskActor; body: Record<string, unknown> }

const fail = (error: string, status = 400) => json({ error }, status)
const changed = () => json({ error: 'This invoice changed since you opened it. Refresh and try again.', code: 'conflict' }, 409)

function ymd(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : value
}

const own = (id: string) => ({ id: `eq.${id}`, client_id: `eq.${CLIENT_ID}` })

const ACTIONS: Record<string, (work: Work) => Promise<Done | Response>> = {
  async save_invoice({ db, body, actor }) {
    const leadId = typeof body.leadId === 'string' ? body.leadId : ''
    if (!isUuid(leadId)) return fail('Choose a trip for this invoice.')
    const lead = await findLead(db, leadId)
    if (!lead || !readJourney(lead.additional_data).trip) return fail('That trip no longer exists.', 404)
    const settings = await loadSettings(db)
    // A draft always follows the current business details. They are fixed when it is issued.
    const content = { ...readInvoiceContent(body.content), seller: null }
    const row = {
      lead_id: leadId,
      issue_date: ymd(body.issueDate),
      due_date: ymd(body.dueDate),
      total: invoiceTotals(content, sellerFrom(settings.business, settings.finance)).total,
      content,
      updated_at: new Date().toISOString(),
    }
    if (typeof body.id === 'string' && body.id) {
      if (!isUuid(body.id)) return fail('That invoice was not found.', 404)
      const [saved] = await update<InvoiceRow>(db, 'invoices', { ...own(body.id), status: 'eq.draft', updated_at: `eq.${String(body.expected ?? '')}` }, row)
      return saved ? { invoiceId: saved.id } : changed()
    }
    const [created] = await insert<InvoiceRow>(db, 'invoices', { ...row, client_id: CLIENT_ID, status: 'draft', created_by: actor.email })
    return created ? { invoiceId: created.id } : fail('The invoice did not save.', 502)
  },

  async issue_invoice(work) {
    const { db, body } = work
    const invoice = await readInvoice(work)
    if (invoice instanceof Response) return invoice
    if (invoice.status !== 'draft') return fail('This invoice was already issued.', 409)
    const settings = await loadSettings(db)
    const seller = sellerFrom(settings.business, settings.finance)
    const problem = invoiceProblem(invoice.content, seller)
    if (problem) return fail(problem)
    const today = indiaToday()
    const issueDate = invoice.issueDate ?? today
    if (issueDate > today) return fail('An invoice cannot be dated in the future.')
    if (invoice.dueDate && invoice.dueDate < issueDate) return fail('The due date has to be on or after the invoice date.')
    const content = { ...invoice.content, seller }
    const [issued] = await rpc<InvoiceRow[]>(db, 'issue_invoice', {
      p_id: invoice.id,
      p_client: CLIENT_ID,
      p_series: `${settings.finance.invoicePrefix}${financialYear(issueDate)}/`,
      p_issue_date: issueDate,
      p_due_date: invoice.dueDate,
      p_total: invoiceTotals(content, seller).total,
      p_content: content,
      p_expected: typeof body.expected === 'string' ? body.expected : invoice.updatedAt,
    })
    if (!issued) return changed()
    return body.send === true ? sendInvoice(work, toInvoice(issued)) : { invoiceId: issued.id }
  },

  async send_invoice(work) {
    const invoice = await readInvoice(work)
    if (invoice instanceof Response) return invoice
    if (invoice.status !== 'issued') return fail('Only an issued invoice can be sent.', 409)
    return sendInvoice(work, invoice)
  },

  async cancel_invoice(work) {
    const invoice = await readInvoice(work)
    if (invoice instanceof Response) return invoice
    const reason = clipText(work.body.reason, 300)
    if (!reason) return fail('Say why the invoice is being cancelled.')
    // Nobody should be able to pay a cancelled invoice, so its links close first.
    for (const link of invoice.status === 'issued' ? await linkRowsFor(work.db, { invoice_id: `eq.${invoice.id}`, status: 'eq.open' }) : []) {
      const closed = await shut(work, link)
      if (closed) return closed
      await markLink(work.db, link, 'cancelled', work.actor.name || work.actor.email)
    }
    const now = new Date().toISOString()
    const [saved] = await update<InvoiceRow>(work.db, 'invoices', { ...own(invoice.id), status: 'eq.issued' }, { status: 'cancelled', cancelled_at: now, cancel_reason: reason, updated_at: now })
    return saved ? { invoiceId: saved.id } : fail('Only an issued invoice can be cancelled.', 409)
  },

  async delete_draft(work) {
    const invoice = await readInvoice(work)
    if (invoice instanceof Response) return invoice
    const gone = await remove<InvoiceRow>(work.db, 'invoices', { ...own(invoice.id), status: 'eq.draft' })
    return gone.length > 0 ? {} : fail('Only a draft can be removed. Cancel an issued invoice instead.', 409)
  },

  async create_link(work) {
    const { env, db, body, actor } = work
    const keys = gatewayKeys(env)
    if (!keys) return fail(NO_GATEWAY, 503)
    const leadId = typeof body.leadId === 'string' && isUuid(body.leadId) ? body.leadId : ''
    const lead = leadId ? await findLead(db, leadId) : null
    const journey = readJourney(lead?.additional_data)
    if (!lead || !journey.trip) return fail('Choose the trip this payment is for.')
    const amount = typeof body.amount === 'number' && Number.isInteger(body.amount) ? body.amount : 0
    if (amount <= 0 || amount > 100_000_000) return fail('Enter the amount in whole rupees.')
    const purpose = clipText(body.purpose, 80)
    if (!purpose) return fail('Say what the payment is for, such as Advance or Balance.')
    const dueDate = body.dueDate ? ymd(body.dueDate) : null
    if (body.dueDate && (!dueDate || dueDate < indiaToday())) return fail('The pay-by date has to be today or later.')

    const invoices = await invoicesFor(db, [leadId], true)
    const balance = balanceOf(journey, invoices)
    if (balance !== null && amount > balance) return fail(balance > 0 ? `Only ${rupees(balance)} is still due on this trip.` : 'This trip is already paid in full.')
    let invoiceId: string | null = null
    let invoiceNumber = ''
    if (typeof body.invoiceId === 'string' && body.invoiceId) {
      const invoice = invoices.find((item) => item.id === body.invoiceId && item.status === 'issued')
      if (!invoice) return fail('Choose an issued invoice of this trip.')
      const due = invoice.total - (settleInvoices(invoices, journey.payments, paidSoFar(journey)).get(invoice.id) ?? 0)
      if (amount > due) return fail(due > 0 ? `Only ${rupees(due)} is still due on ${invoice.number}.` : `${invoice.number} is already paid.`)
      invoiceId = invoice.id
      invoiceNumber = invoice.number ?? ''
    }
    const code = newLinkCode()
    let link
    try {
      link = await createPaymentLink(keys, {
        amount,
        code,
        description: `${purpose} for ${journey.trip.title}${invoiceNumber ? `, invoice ${invoiceNumber}` : ''}`,
        customer: { name: `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim(), email: journey.trip.contactEmail, phone: lead.phone ?? '' },
      })
    } catch (reason: unknown) {
      return refused(reason)
    }
    const row = { client_id: CLIENT_ID, lead_id: leadId, invoice_id: invoiceId, code, gateway_link_id: link.id, url: link.short_url, amount, purpose, due_date: dueDate, created_by: actor.name || actor.email }
    try {
      const [created] = await insert<PayLinkRow>(db, 'payment_links', row)
      if (created) return { linkId: created.id }
    } catch {
      // Falls through: a link we have no record of must not stay payable.
    }
    await cancelPaymentLink(keys, link.id).catch(() => undefined)
    return fail('The link was not saved. Try again.', 502)
  },

  async email_link(work) {
    const { env, db } = work
    const link = await readLink(work)
    if (link instanceof Response) return link
    const lead = await findLead(db, link.lead_id)
    const journey = readJourney(lead?.additional_data)
    if (!journey.trip) return fail('That trip no longer exists.', 404)
    if (linkLeft(link, linkReceived(link, journey.payments)) <= 0) return fail('This link can no longer be paid.', 409)
    const { business } = await loadSettings(db)
    const sent = await emailDesk(
      env,
      {
        subject: `Payment for ${journey.trip.title}: ${rupees(link.amount)}`,
        lines: [
          `Hello ${lead?.first_name || 'there'},`,
          '',
          `Here is your payment link for ${journey.trip.title}.`,
          `For: ${link.purpose}`,
          `Amount: ${rupees(link.amount)}`,
          ...(link.due_date ? [`Please pay by: ${longDate(link.due_date)}`] : []),
          `Reference: ${link.code}`,
          '',
          `Pay here, by UPI, card or net banking: ${link.url}`,
          '',
          business.tradeName,
        ],
      },
      [journey.trip.contactEmail],
    )
    if (sent) await update(db, 'payment_links', own(link.id), { sent_at: new Date().toISOString() })
    return { linkId: link.id, mailSent: sent, mailError: sent ? undefined : 'The email could not be delivered.' }
  },

  async cancel_link(work) {
    const link = await readLink(work)
    if (link instanceof Response) return link
    if (link.status !== 'open') return fail('This link was already closed.', 409)
    const closed = await shut(work, link)
    if (closed) return closed
    await markLink(work.db, link, 'cancelled', work.actor.name || work.actor.email)
    return { linkId: link.id }
  },

  /** Asks Razorpay about a link, in case its message never reached us. */
  async check_link(work) {
    const link = await readLink(work)
    if (link instanceof Response) return link
    const keys = gatewayKeys(work.env)
    if (!keys) return fail(NO_GATEWAY, 503)
    try {
      await syncLink(work.db, keys, link)
    } catch (reason: unknown) {
      return refused(reason)
    }
    return { linkId: link.id }
  },

  /** Money for a link that came some other way, such as cash. The link closes at Razorpay first, so it cannot be paid twice. */
  async receive_on_link(work) {
    const { db, body, actor } = work
    const link = await readLink(work)
    if (link instanceof Response) return link
    if (link.status !== 'open') return fail('This link is closed. Make a new one for this payment.', 409)
    const date = ymd(body.date)
    if (!date || date > indiaToday()) return fail('Choose the day the money came. It cannot be in the future.')
    const amount = typeof body.amount === 'number' && Number.isInteger(body.amount) ? body.amount : 0
    if (amount <= 0) return fail('Enter the amount in whole rupees.')
    const mode = PAYMENT_MODES.find((item) => item.id === body.mode)?.id ?? 'other'
    const reference = clipText(body.reference, 60).replace(/\s+/g, ' ')
    if (mode !== 'cash' && bareReference(reference).length < 6) return fail('Add the reference from the bank or app, so this payment can be found again.')
    if (amount > link.amount) return fail(`This link is for ${rupees(link.amount)}. Make another link for the rest.`)
    if (reference) {
      const known = await select<PaymentRequestRow>(db, 'payment_requests', { client_id: `eq.${CLIENT_ID}`, status: 'in.(reported,confirmed)', reference: 'not.is.null', select: 'id,reference' })
      if (known.some((item) => bareReference(item.reference) === bareReference(reference))) return fail('That reference is already on another payment.', 409)
    }
    const closed = await shut(work, link)
    if (closed) return closed
    const saved = await changeJourney<unknown>(db, link.lead_id, 'That trip no longer exists.', (_row, journey) => {
      if (!journey.trip) return { error: 'That trip no longer exists.', status: 404 }
      if (linkReceived(link, journey.payments) > 0) return { error: 'This link is already paid.', status: 409 }
      const note = reference ? `Ref ${reference}` : null
      if (note && journey.payments.some((item) => bareReference(item.note?.replace(/^(Ref|Online) /, '')) === bareReference(reference))) return { error: 'That reference is already on another payment.', status: 409 }
      const next = addPayment(journey, { date, amount, mode, note, refund: false, invoiceId: link.invoice_id, linkId: link.id })
      if ('error' in next) return next
      return { journey: next.journey, note: `Payment of ${rupees(amount)} on ${link.code} recorded by ${actor.name || actor.email}` }
    }, actor)
    if (saved instanceof Response) return saved
    await markLink(db, link, 'cancelled', actor.name || actor.email)
    return { linkId: link.id }
  },

  /** Money given back. Money received always goes through a payment link. */
  async record_payment({ db, body, actor }) {
    if (body.refund !== true) return fail('Make a payment link first, then record the money on it.')
    const leadId = typeof body.leadId === 'string' && isUuid(body.leadId) ? body.leadId : ''
    if (!leadId) return fail('Choose the trip this refund is for.')
    const date = ymd(body.date)
    if (!date || date > indiaToday()) return fail('Choose the day the money moved. It cannot be in the future.')
    const amount = typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.round(body.amount) : 0
    if (amount <= 0 || amount > 100_000_000) return fail('Enter the amount in rupees.')
    const mode = PAYMENT_MODES.find((item) => item.id === body.mode)?.id ?? 'other'
    let invoiceId: string | null = null
    if (typeof body.invoiceId === 'string' && body.invoiceId) {
      const invoice = isUuid(body.invoiceId) ? await findInvoice(db, body.invoiceId) : null
      if (!invoice || invoice.leadId !== leadId || invoice.status !== 'issued') return fail('Choose an issued invoice of this trip.')
      invoiceId = invoice.id
    }
    const saved = await changeJourney<unknown>(db, leadId, 'That trip no longer exists.', (_row, journey) => {
      const next = addPayment(journey, { date, amount, mode, note: clipText(body.note, 200) || null, refund: true, invoiceId, linkId: null })
      if ('error' in next) return next
      return { journey: next.journey, note: `Refund of ${rupees(amount)} recorded by ${actor.name || actor.email}` }
    }, actor)
    return saved instanceof Response ? saved : {}
  },

  async confirm_request({ db, body, actor }) {
    const request = await readRequest(db, body)
    if (request instanceof Response) return request
    await confirmRequest(db, request, { name: actor.name || actor.email })
    return {}
  },

  async reject_request({ db, body, actor, env, request: incoming }) {
    const request = await readRequest(db, body)
    if (request instanceof Response) return request
    const note = clipText(body.note, 300)
    if (!note) return fail('Tell the customer why, so they know what to check.')
    const [saved] = await update<PaymentRequestRow>(
      db,
      'payment_requests',
      { ...own(request.id), status: 'eq.reported' },
      { status: 'rejected', note, decided_by: actor.name || actor.email, updated_at: new Date().toISOString() },
    )
    if (!saved) return fail('This payment was already settled.', 409)
    const sent = await mailTraveler(env, incoming, request.payer_email, 'We could not find your payment', [
      `You told us about a payment of ₹${request.amount.toLocaleString('en-IN')} with reference ${request.reference ?? '—'}.`,
      `We could not match it yet: ${note}`,
      '',
      'Please check the reference and tell us again from your trip, or reply to this email.',
    ])
    return { mailSent: sent.ok, mailError: sent.error }
  },

  async save_template({ db, body }) {
    const name = clipText(body.name, 60)
    if (!name) return fail('Give the template a name.')
    const config = readTemplate(body.config)
    const now = new Date().toISOString()
    let id = typeof body.id === 'string' ? body.id : ''
    if (id) {
      if (!isUuid(id)) return fail('That template was not found.', 404)
      const [saved] = await update<TemplateRow>(db, 'invoice_templates', { ...own(id), deleted_at: 'is.null' }, { name, config, updated_at: now })
      if (!saved) return fail('That template was not found.', 404)
    } else {
      const [created] = await insert<TemplateRow>(db, 'invoice_templates', { client_id: CLIENT_ID, name, config, is_default: false })
      if (!created) return fail('The template did not save.', 502)
      id = created.id
    }
    if (body.isDefault === true) {
      await update(db, 'invoice_templates', { client_id: `eq.${CLIENT_ID}`, is_default: 'is.true', id: `neq.${id}` }, { is_default: false })
      await update(db, 'invoice_templates', own(id), { is_default: true })
    }
    return {}
  },

  async delete_template({ db, body }) {
    const id = typeof body.id === 'string' ? body.id : ''
    if (!isUuid(id)) return fail('That template was not found.', 404)
    await update(db, 'invoice_templates', own(id), { deleted_at: new Date().toISOString(), is_default: false })
    return {}
  },
}

/** Adds one line to the trip. A trip that only had a typed-in "paid" figure keeps it as a line of its own. */
function addPayment(journey: Journey, payment: Omit<JourneyPayment, 'id'>): { journey: Journey } | { error: string; status?: number } {
  if (!journey.trip) return { error: 'That trip no longer exists.', status: 404 }
  const earlier: JourneyPayment[] =
    journey.payments.length === 0 && (journey.trip.paid ?? 0) > 0
      ? [{ id: crypto.randomUUID(), date: payment.date, amount: journey.trip.paid!, mode: 'other', note: 'Paid before payments were listed', refund: false, invoiceId: null, linkId: null }]
      : []
  const payments = [...earlier, ...journey.payments, { id: crypto.randomUUID(), ...payment }]
  if (paidTotal(payments) < 0) return { error: 'The refund is more than the customer has paid.' }
  return savePayments(journey, { total: journey.trip.total, paid: null, payments })
}

const longDate = (day: string) => new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))

const NO_GATEWAY = 'Razorpay is not connected yet, so links cannot be made. Add its keys in the hosting settings.'

/** Razorpay's own words when it said no. They tell an admin what to fix. */
const refused = (reason: unknown) => (reason instanceof GatewayError ? fail(`Razorpay said: ${reason.message}`, 502) : fail('Razorpay could not be reached. Try again in a minute.', 502))

async function readLink({ db, body }: Work): Promise<PayLinkRow | Response> {
  const id = typeof body.id === 'string' ? body.id : ''
  const [row] = isUuid(id) ? await select<PayLinkRow>(db, 'payment_links', own(id)) : []
  return row ?? fail('That payment link was not found.', 404)
}

/** Closes a link at Razorpay. Null when nobody can pay on it any more. */
async function shut({ env, db }: Work, link: PayLinkRow): Promise<Response | null> {
  const keys = gatewayKeys(env)
  if (!keys) return fail(NO_GATEWAY, 503)
  try {
    return (await closeLink(db, keys, link)) === 'paid' ? fail(`The customer has just paid ${link.code} online. It is on the trip now.`, 409) : null
  } catch (reason: unknown) {
    return refused(reason)
  }
}

async function readInvoice({ db, body }: Work): Promise<Invoice | Response> {
  const id = typeof body.id === 'string' ? body.id : ''
  const invoice = isUuid(id) ? await findInvoice(db, id) : null
  return invoice ?? fail('That invoice was not found.', 404)
}

async function readRequest(db: Service, body: Record<string, unknown>): Promise<PaymentRequestRow | Response> {
  const id = typeof body.id === 'string' ? body.id : ''
  const [request] = isUuid(id) ? await select<PaymentRequestRow>(db, 'payment_requests', own(id)) : []
  if (!request) return fail('That payment was not found.', 404)
  return request.status === 'reported' ? request : fail('This payment was already settled.', 409)
}

async function sendInvoice({ env, request, db }: Work, invoice: Invoice): Promise<Done> {
  const lead = await findLead(db, invoice.leadId)
  const trip = readJourney(lead?.additional_data).trip
  // The link signs the reader in, so it only ever goes to the person the trip is booked under.
  const email = trip?.contactEmail ?? ''
  const sent = await mailTraveler(env, request, email, `Invoice ${invoice.number} for ${trip?.title ?? 'your trip'}`, [
    `Your invoice ${invoice.number} is ready.`,
    `Amount: ₹${invoice.total.toLocaleString('en-IN')}`,
    ...(invoice.dueDate ? [`Due by: ${longDate(invoice.dueDate)}`] : []),
    '',
    'You can view, download and pay it from your trip. The link works for 30 minutes. After that, sign in as usual.',
  ])
  if (sent.ok) await update(db, 'invoices', own(invoice.id), { sent_at: new Date().toISOString() })
  return { invoiceId: invoice.id, mailSent: sent.ok, mailError: sent.error }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (!isAdmin(actor)) return json({ error: 'Finance is for admins only.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const body = await readBody(context.request)
  const run = typeof body?.action === 'string' && Object.hasOwn(ACTIONS, body.action) ? ACTIONS[body.action] : null
  if (!body || !run) return fail('That action is not available.')
  try {
    const done = await run({ env: context.env, request: context.request, db, actor, body })
    if (done instanceof Response) return done
    return json({ ...(await overview(context.env, db)), ...done })
  } catch (reason) {
    // Rules inside the database answer in plain words, such as a number that is too long.
    if (reason instanceof DbError && reason.status === 400) return fail(reason.message)
    return json({ error: UNREACHABLE }, 502)
  }
}
