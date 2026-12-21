/**
 * Opens a trip on an enquiry and assigns it to a contact.
 * The contact is someone who already left a name, a phone number, and an email.
 */

import { CLIENT_ID, type LeadRow, isStage, readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { readEnv } from '../../../shared/deskGate'
import {
  applyStartDate,
  deskNext,
  proposeItinerary,
  publishQuote,
  reviseItinerary,
  reviseQuote,
  saveDays,
  saveParty,
  savePayments,
  saveQuote,
  updateTripDetails,
  type ActivityDraft,
  type DayDraft,
  type QuoteDraft,
} from '../../../shared/itinerary'
import {
  appendMessage,
  leadStatusForJourney,
  openJourney,
  readJourney,
  travelerPhase,
  withJourney,
  type Journey,
  type JourneyPayment,
  type PartyMember,
  type PaymentMode,
} from '../../../shared/journey'
import { emailDesk } from '../../../shared/notify'
import { findTravelerAccount } from '../../../shared/travelerAccount'
import { travelerLink } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function config(env: Env): { url: string; key: string } | { missing: string[] } {
  const url = readEnv(env, 'SUPABASE_URL')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  const missing: string[] = []
  if (!url) missing.push('SUPABASE_URL')
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  if (missing.length > 0) return { missing }
  return { url: url!.replace(/\/$/, ''), key: key! }
}

function headers(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json', ...extra }
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string; error?: string }
    return body.message || body.error || `Database error (${response.status})`
  } catch {
    return `Database error (${response.status})`
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

async function signedIn(context: { request: Request; env: Env }): Promise<Response | null> {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  return null
}

async function loadLead(url: string, key: string, id: string): Promise<LeadRow | null | Response> {
  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const response = await fetch(endpoint, { headers: headers(key) })
  if (!response.ok) return json({ error: await readError(response) }, 502)
  const rows = (await response.json()) as LeadRow[]
  return rows[0] ?? null
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

async function contactRowsFor(url: string, key: string, email: string): Promise<LeadRow[] | Response> {
  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('email', `ilike.${escapeLike(email)}`)
  endpoint.searchParams.set('select', SELECT)
  endpoint.searchParams.set('order', 'updated_at.desc')
  endpoint.searchParams.set('limit', '20')
  const response = await fetch(endpoint, { headers: headers(key) })
  if (!response.ok) return json({ error: await readError(response) }, 502)
  const rows = (await response.json()) as LeadRow[]
  return rows.filter((row) => (row.email ?? '').trim().toLowerCase() === email)
}

function isRealContact(rows: LeadRow[]): LeadRow | null {
  return (
    rows.find((row) => {
      const name = `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()
      return Boolean(name && row.phone?.trim())
    }) ?? null
  )
}

type OpenBody = {
  id?: unknown
  contactEmail?: unknown
  title?: unknown
  destination?: unknown
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const resolved = config(context.env)
  if ('missing' in resolved) return json({ error: 'Trips are not set up on the server yet.', missing: resolved.missing }, 503)

  let body: OpenBody
  try {
    body = (await context.request.json()) as OpenBody
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const rawId = typeof body.id === 'string' ? body.id.trim() : ''
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : ''
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const destination = typeof body.destination === 'string' ? body.destination.trim() : ''
  if (rawId && !isUuid(rawId)) return json({ error: 'A lead id is required.' }, 400)
  if (!contactEmail.includes('@')) return json({ error: 'Assign a contact before opening a trip.' }, 400)

  try {
    const [matches, portalAccount] = await Promise.all([
      contactRowsFor(resolved.url, resolved.key, contactEmail),
      findTravelerAccount(context.env, contactEmail).catch(() => null),
    ])
    if (matches instanceof Response) return matches
    const contactRow = isRealContact(matches)
    if (!contactRow && !portalAccount) {
      return json({ error: 'That contact needs a portal account, or a name, phone number, and email.' }, 400)
    }

    const now = new Date().toISOString()

    // Repeat trip or direct trip for a registered portal traveler when no unused lead id is provided.
    if (!rawId) {
      const fallbackParts = (portalAccount?.name ?? '').trim().split(/\s+/).filter(Boolean)
      const firstName = contactRow?.first_name ?? (fallbackParts[0] || contactEmail.split('@')[0] || 'Traveler')
      const lastName = contactRow?.last_name ?? fallbackParts.slice(1).join(' ')
      const phone = contactRow?.phone ?? (portalAccount?.phone || null)
      const name = `${firstName} ${lastName}`.trim() || contactEmail
      const opened = openJourney(
        readJourney(null),
        {
          contactEmail,
          title: title || `${name}'s trip`,
          destination: destination || null,
          name,
          phone,
          days: [],
        },
        now,
      )
      if (!opened?.trip) return json({ error: 'Assign a contact before opening a trip.' }, 400)
      const creator = actor.name || actor.email
      const desk = readDesk(null)
      desk.openedAt = now
      desk.owner = creator
      desk.touches = [
        {
          at: now,
          status: 'Contacted',
          followUpOn: null,
          priority: 'routine',
          owner: creator,
          note: contactRow ? `Repeat trip created for ${contactEmail}` : `Trip created for portal user ${contactEmail}`,
        },
      ]
      const extra = withDesk(
        withJourney({ form_version: contactRow ? 'crm_repeat_trip_v1' : 'crm_portal_trip_v1', destination: destination || null }, opened),
        desk,
      )
      const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
      endpoint.searchParams.set('select', SELECT)
      const insert = await fetch(endpoint, {
        method: 'POST',
        headers: headers(resolved.key, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
        body: JSON.stringify({
          client_id: CLIENT_ID,
          source: contactRow ? 'crm_repeat_trip' : 'crm_portal_trip',
          status: 'Contacted',
          first_name: firstName,
          last_name: lastName,
          email: contactEmail,
          phone,
          whatsapp_same: contactRow?.whatsapp_same === true,
          company: contactRow?.company ?? null,
          company_name: contactRow?.company_name ?? contactRow?.company ?? null,
          service_need: contactRow ? 'Repeat trip' : 'Portal trip',
          additional_data: extra,
          created_at: now,
          updated_at: now,
        }),
      })
      if (!insert.ok) return json({ error: await readError(insert) }, 502)
      const created = (await insert.json()) as LeadRow[]
      const row = created[0]
      if (!row) return json({ error: 'The trip did not save.' }, 502)
      return json({ lead: shapeLead(row) }, 201)
    }

    const current = await loadLead(resolved.url, resolved.key, rawId)
    if (current instanceof Response) return current
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    if (readJourney(current.additional_data).trip) return json({ error: 'This enquiry already has a trip.' }, 409)

    const name = `${current.first_name ?? ''} ${current.last_name ?? ''}`.trim() || contactEmail
    const opened = openJourney(
      readJourney(current.additional_data),
      {
        contactEmail,
        title: title || 'Trip',
        destination: destination || null,
        name,
        phone: current.phone,
        days: [],
      },
      now,
    )
    if (!opened?.trip) return json({ error: 'Assign a contact before opening a trip.' }, 400)

    const status = leadStatusForJourney(current.status ?? 'New', opened)
    const nextStatus = isStage(status) ? status : current.status ?? 'New'
    const desk = readDesk(current.additional_data)
    desk.touches = desk.touches.slice(-29)
    desk.touches.push({
      at: now,
      status: nextStatus,
      followUpOn: desk.followUpOn,
      priority: desk.priority,
      owner: desk.owner,
      note: `Trip assigned to ${contactEmail}`,
    })

    const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
    endpoint.searchParams.set('id', `eq.${rawId}`)
    endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
    endpoint.searchParams.set('select', SELECT)
    const update = await fetch(endpoint, {
      method: 'PATCH',
      headers: headers(resolved.key, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify({
        status: nextStatus,
        additional_data: withDesk(withJourney(current.additional_data, opened), desk),
        updated_at: now,
      }),
    })
    if (!update.ok) return json({ error: await readError(update) }, 502)
    const updated = (await update.json()) as LeadRow[]
    const row = updated[0]
    if (!row) return json({ error: 'The trip did not save.' }, 502)
    return json({ lead: shapeLead(row) })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const denied = await signedIn(context)
  if (denied) return denied
  const resolved = config(context.env)
  if ('missing' in resolved) return json({ error: 'Trips are not set up on the server yet.', missing: resolved.missing }, 503)
  const id = new URL(context.request.url).searchParams.get('id')?.trim() ?? ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)
  try {
    const current = await loadLead(resolved.url, resolved.key, id)
    if (current instanceof Response) return current
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const journey = readJourney(current.additional_data)
    if (!journey.trip) return json({ error: 'This enquiry does not have a trip yet.' }, 404)
    return json(tripPayload(current, journey))
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const resolved = config(context.env)
  if ('missing' in resolved) return json({ error: 'Trips are not set up on the server yet.', missing: resolved.missing }, 503)

  let body: Record<string, unknown>
  try {
    body = (await context.request.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const action = typeof body.action === 'string' ? body.action : ''
  const expectedUpdatedAt =
    typeof body.expectedUpdatedAt === 'string' && body.expectedUpdatedAt.trim() ? body.expectedUpdatedAt.trim() : null
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)

  try {
    const current = await loadLead(resolved.url, resolved.key, id)
    if (current instanceof Response) return current
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    if (expectedUpdatedAt && current.updated_at !== expectedUpdatedAt) {
      return json(
        { error: 'Someone else updated this trip. Refresh to load the latest version before saving.', code: 'conflict' },
        409,
      )
    }
    const journey = readJourney(current.additional_data)
    if (!journey.trip) return json({ error: 'This enquiry does not have a trip yet.' }, 404)

    const now = new Date().toISOString()
    const result = applyDeskAction(journey, action, body, now, actor.name || actor.email)
    if ('error' in result) return json({ error: result.error }, 400)
    const saved = await persist(
      resolved,
      current,
      readJourney(withJourney(current.additional_data, result.journey)),
      result.note,
      expectedUpdatedAt,
    )
    if (saved instanceof Response) return saved
    let mailSent: boolean | undefined
    let mailError: string | undefined
    if (result.mail) {
      const email = saved.journey.trip?.contactEmail ?? ''
      const sent = await mailTraveler(context.env, context.request, email, result.mail.subject, result.mail.lines)
      mailSent = sent.ok
      mailError = sent.error
    }
    return json({ ...tripPayload(saved.row, saved.journey), mailSent, mailError })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}

function tripPayload(row: LeadRow, journey: Journey) {
  return { lead: shapeLead(row), journey, phase: travelerPhase(journey), next: deskNext(journey) }
}

function applyDeskAction(
  journey: Journey,
  action: string,
  body: Record<string, unknown>,
  now: string,
  actorName: string,
): { journey: Journey; note: string; mail?: { subject: string; lines: string[] } } | { error: string } {
  if (action === 'save_days' || action === 'propose') {
    const days = readDays(body.days)
    if (!days) return { error: 'The days could not be read.' }
    const saved = saveDays(journey, days)
    if ('error' in saved) return saved
    if (action === 'save_days') {
      return { journey: saved.journey, note: journey.plan.status === 'proposed' ? 'Itinerary updated while with the traveler' : 'Itinerary saved' }
    }
    const proposed = proposeItinerary(saved.journey, now)
    if ('error' in proposed) return proposed
    const title = proposed.journey.trip?.title || 'your trip'
    return {
      journey: proposed.journey,
      note: 'Itinerary sent to the traveler',
      mail: {
        subject: `Your itinerary is ready — ${title}`,
        lines: [`Your itinerary for ${title} is ready to read.`, 'The link works for 30 minutes. You can ask for another from Your trips.'],
      },
    }
  }
  if (action === 'save_quote' || action === 'publish_quote') {
    const draft = readQuoteDraft(body.quote)
    if (!draft) return { error: 'The quote could not be read.' }
    const saved = saveQuote(journey, draft)
    if ('error' in saved) return saved
    if (action === 'save_quote') return { journey: saved.journey, note: 'Quote saved' }
    const published = publishQuote(saved.journey)
    if ('error' in published) return published
    const title = published.journey.trip?.title || 'your trip'
    return {
      journey: published.journey,
      note: 'Quote published to the traveler',
      mail: {
        subject: `Your quote is ready — ${title}`,
        lines: [`Your quote for ${title} is ready to read.`, 'The link works for 30 minutes. You can ask for another from Your trips.'],
      },
    }
  }
  if (action === 'set_start') {
    const start = typeof body.start === 'string' ? body.start : ''
    const dated = applyStartDate(journey, start)
    if ('error' in dated) return dated
    return { journey: dated.journey, note: `Itinerary dated from ${start}` }
  }
  if (action === 'revise_plan') {
    const revised = reviseItinerary(journey)
    if ('error' in revised) return revised
    return { journey: revised.journey, note: 'Itinerary reopened for revision' }
  }
  if (action === 'revise_quote') {
    const revised = reviseQuote(journey)
    if ('error' in revised) return revised
    return { journey: revised.journey, note: 'Quote reopened for revision' }
  }
  if (action === 'update_trip') {
    const updated = updateTripDetails(journey, {
      status: typeof body.status === 'string' ? body.status : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
      destination: body.destination === null ? null : typeof body.destination === 'string' ? body.destination : undefined,
    })
    if ('error' in updated) return updated
    return { journey: updated.journey, note: 'Trip details updated' }
  }
  if (action === 'save_party') {
    const members = readParty(body.party)
    if (!members) return { error: 'Travelers could not be read.' }
    const saved = saveParty(journey, members)
    if ('error' in saved) return saved
    return { journey: saved.journey, note: 'Travelers saved' }
  }
  if (action === 'save_payments') {
    const payments = readPayments(body.payments)
    if (!payments) return { error: 'Payments could not be read.' }
    const total = asMoney(body.total)
    const paid = asMoney(body.paid)
    const saved = savePayments(journey, { total, paid, payments })
    if ('error' in saved) return saved
    return { journey: saved.journey, note: 'Payments updated' }
  }
  if (action === 'send_message') {
    const text = typeof body.text === 'string' ? body.text : ''
    const added = appendMessage(journey, { sender: 'desk', senderName: actorName, text, now })
    if ('error' in added) return added
    const title = added.journey.trip?.title || 'your trip'
    return {
      journey: added.journey,
      note: `Message sent: ${added.message.text.slice(0, 140)}`,
      mail: {
        subject: `New message on ${title}`,
        lines: [`${actorName} from JourneyCook sent a message on ${title}:`, '', added.message.text],
      },
    }
  }
  return { error: 'That action is not available.' }
}

function readDays(value: unknown): DayDraft[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : undefined,
      title: typeof raw.title === 'string' ? raw.title : '',
      activities: Array.isArray(raw.activities) ? raw.activities.map(readActivityDraft) : [],
    }
  })
}

function readActivityDraft(value: unknown): ActivityDraft {
  const raw = recordOf(value)
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    time: typeof raw.time === 'string' ? raw.time : null,
    title: typeof raw.title === 'string' ? raw.title : '',
    note: typeof raw.note === 'string' ? raw.note : '',
  }
}

function readQuoteDraft(value: unknown): QuoteDraft | null {
  const raw = recordOf(value)
  if (!Object.keys(raw).length) return null
  return {
    title: typeof raw.title === 'string' ? raw.title : '',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    includes: typeof raw.includes === 'string' ? raw.includes : '',
    amount: asMoney(raw.amount),
    validUntil: typeof raw.validUntil === 'string' ? raw.validUntil : null,
    dmcName: typeof raw.dmcName === 'string' ? raw.dmcName : null,
    dmcAmount: asMoney(raw.dmcAmount),
    dmcNote: typeof raw.dmcNote === 'string' ? raw.dmcNote : null,
  }
}

function readParty(value: unknown): PartyMember[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : '',
      name: typeof raw.name === 'string' ? raw.name : '',
      email: typeof raw.email === 'string' ? raw.email : null,
      phone: typeof raw.phone === 'string' ? raw.phone : null,
      role: raw.role === 'organizer' ? 'organizer' : 'traveler',
      meal: typeof raw.meal === 'string' ? raw.meal : null,
      room: typeof raw.room === 'string' ? raw.room : null,
      ref: typeof raw.ref === 'string' ? raw.ref : null,
    }
  })
}

function readPayments(value: unknown): JourneyPayment[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : '',
      date: typeof raw.date === 'string' ? raw.date : '',
      amount: asMoney(raw.amount) ?? 0,
      mode: (typeof raw.mode === 'string' ? raw.mode : 'other') as PaymentMode,
      note: typeof raw.note === 'string' ? raw.note : null,
    }
  })
}

function asMoney(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return Math.round(value)
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

async function persist(
  resolved: { url: string; key: string },
  current: LeadRow,
  journey: Journey,
  note: string,
  expectedUpdatedAt: string | null = null,
): Promise<{ row: LeadRow; journey: Journey } | Response> {
  const status = leadStatusForJourney(current.status ?? 'New', journey)
  const nextStatus = isStage(status) ? status : current.status ?? 'New'
  const desk = readDesk(current.additional_data)
  desk.touches = desk.touches.slice(-29)
  desk.touches.push({
    at: new Date().toISOString(),
    status: nextStatus,
    followUpOn: desk.followUpOn,
    priority: desk.priority,
    owner: desk.owner,
    note,
  })
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${current.id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  if (expectedUpdatedAt) endpoint.searchParams.set('updated_at', `eq.${expectedUpdatedAt}`)
  endpoint.searchParams.set('select', SELECT)
  const update = await fetch(endpoint, {
    method: 'PATCH',
    headers: headers(resolved.key, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify({
      status: nextStatus,
      additional_data: withDesk(withJourney(current.additional_data, journey), desk),
      updated_at: new Date().toISOString(),
    }),
  })
  if (!update.ok) return json({ error: await readError(update) }, 502)
  const updated = (await update.json()) as LeadRow[]
  const row = updated[0]
  if (!row) {
    if (expectedUpdatedAt) {
      return json(
        { error: 'Someone else updated this trip. Refresh to load the latest version before saving.', code: 'conflict' },
        409,
      )
    }
    return json({ error: 'The trip did not save.' }, 502)
  }
  return { row, journey: readJourney(row.additional_data) }
}

async function mailTraveler(
  env: Env,
  request: Request,
  email: string,
  subject: string,
  lines: string[],
): Promise<{ ok: boolean; error?: string }> {
  const secret = readEnv(env, 'CRM_SESSION_SECRET')
  if (!secret || !email.includes('@')) return { ok: false, error: 'Email is not configured on the server.' }
  if (!readEnv(env, 'RESEND_API_KEY')) return { ok: false, error: 'Email service (RESEND_API_KEY) is not configured.' }
  const token = await travelerLink(email, secret)
  const url = `${new URL(request.url).origin}/trips?token=${encodeURIComponent(token)}`
  const ok = await emailDesk(env, { subject, lines: [...lines, `Open your trip: ${url}`] }, [email])
  return ok ? { ok: true } : { ok: false, error: 'The email could not be delivered.' }
}
