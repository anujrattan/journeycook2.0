/** The signed-in traveler's trips, enquiries, approvals, and self-service profile updates. */

import { CLIENT_ID, type LeadRow, isStage, readDesk, withDesk } from '../../../shared/crm'
import { readEnv } from '../../../shared/deskGate'
import { applyTravelerAction } from '../../../shared/itinerary'
import { appendMessage, applyProfile, leadStatusForJourney, normalizeEmail, readJourney, toTravelerTrip, travelerCanSee, withJourney, type Journey } from '../../../shared/journey'
import { emailDesk } from '../../../shared/notify'
import { accountTravelers, choosePartyFromAccount, loadTravelerAccount, toTravelerEnquiry } from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function config(env: Env): { url: string; key: string } | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  return { url, key }
}

function headers(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json', ...extra }
}

async function sessionEmail(context: { request: Request; env: Env }): Promise<string | Response> {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to see your trips.' }, 401)
  const resolved = config(context.env)
  if (!resolved) return json({ error: 'Your trips are not available yet.' }, 503)
  return email
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await sessionEmail(context)
  if (email instanceof Response) return email
  const resolved = config(context.env)
  if (!resolved) return json({ error: 'Your trips are not available yet.' }, 503)
  try {
    const [journeyRows, ownRows] = await Promise.all([
      loadJourneyRows(resolved),
      loadOwnLeadRows(resolved, email),
    ])
    if (journeyRows instanceof Response) return journeyRows
    if (ownRows instanceof Response) return ownRows

    const trips = journeyRows
      .map((row) => ({ row, journey: readJourney(row.additional_data) }))
      .filter((item) => item.journey.trip && travelerCanSee(email, item.row.email, item.journey))
      .map((item) => toTravelerTrip(item.row.id, item.journey, email))

    const enquiries = ownRows
      .filter((row) => normalizeEmail(row.email) === normalizeEmail(email))
      .map(toTravelerEnquiry)

    return json({ email, trips, enquiries })
  } catch {
    return json({ error: 'Your trips could not be loaded.' }, 502)
  }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await sessionEmail(context)
  if (email instanceof Response) return email
  const resolved = config(context.env)
  if (!resolved) return json({ error: 'Your trips are not available yet.' }, 503)
  let body: { id?: unknown; action?: unknown; note?: unknown; phone?: unknown; meal?: unknown; text?: unknown; travelers?: unknown; lead?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const action = typeof body.action === 'string' ? body.action : ''
  const note = typeof body.note === 'string' ? body.note : ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: 'A trip id is required.' }, 400)

  try {
    const current = await loadOne(resolved, id)
    if (current instanceof Response) return current
    if (!current) return json({ error: 'That trip is not on this sign-in.' }, 404)
    const journey = readJourney(current.additional_data)
    if (!journey.trip || !travelerCanSee(email, current.email, journey)) return json({ error: 'That trip is not on this sign-in.' }, 404)

    if (action === 'update_profile') {
      const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) || null : null
      const meal = typeof body.meal === 'string' ? body.meal.trim().slice(0, 80) || null : null
      const updatedJourney = applyProfile(journey, email, phone, meal)
      const saved = await persist(resolved, current, readJourney(withJourney(current.additional_data, updatedJourney)), 'Traveler updated phone or meal preference')
      if (saved instanceof Response) return saved
      return json({ trip: toTravelerTrip(saved.row.id, saved.journey, email) })
    }

    if (action === 'set_travelers') {
      const today = new Date().toISOString().slice(0, 10)
      if (journey.trip.end && journey.trip.end < today) return json({ error: 'This trip is over, so its travelers can no longer change.' }, 400)
      const refs = Array.isArray(body.travelers) ? body.travelers.filter((item): item is string => typeof item === 'string') : []
      const lead = typeof body.lead === 'string' ? body.lead : ''
      const account = await loadTravelerAccount(context.env, email)
      const chosen = choosePartyFromAccount(journey, accountTravelers({ email, profile: account.profile, companions: account.companions }), refs, lead)
      if ('error' in chosen) return json({ error: chosen.error }, 400)
      const names = chosen.journey.party.map((member) => `${member.name}${member.role === 'organizer' ? ' (lead)' : ''}`)
      const saved = await persist(resolved, current, readJourney(withJourney(current.additional_data, chosen.journey)), `Traveler set who is travelling: ${names.join(', ').slice(0, 160)}`)
      if (saved instanceof Response) return saved
      context.waitUntil(
        emailDesk(context.env, {
          subject: `Travelers updated: ${journey.trip.title}`,
          lines: [`${email} updated who is travelling on ${journey.trip.title}:`, '', ...names.map((name) => `• ${name}`)],
        }).catch(() => undefined),
      )
      return json({ trip: toTravelerTrip(saved.row.id, saved.journey, email) })
    }

    if (action === 'send_message') {
      const messageText = typeof body.text === 'string' ? body.text : ''
      const senderName = `${current.first_name ?? ''} ${current.last_name ?? ''}`.trim() || email
      const added = appendMessage(journey, {
        sender: 'traveler',
        senderName,
        text: messageText,
        now: new Date().toISOString(),
      })
      if ('error' in added) return json({ error: added.error }, 400)
      const saved = await persist(
        resolved,
        current,
        readJourney(withJourney(current.additional_data, added.journey)),
        `Traveler message: ${added.message.text.slice(0, 140)}`,
      )
      if (saved instanceof Response) return saved
      context.waitUntil(
        emailDesk(context.env, {
          subject: `Trip message: ${journey.trip.title} — ${senderName}`,
          lines: [
            `${senderName} (${email}) sent a message on ${journey.trip.title}.`,
            '',
            added.message.text,
          ],
        }).catch(() => undefined),
      )
      return json({ trip: toTravelerTrip(saved.row.id, saved.journey, email) })
    }

    const result = applyTravelerAction(journey, action, note, new Date().toISOString())
    if ('error' in result) return json({ error: result.error }, 400)
    const saved = await persist(resolved, current, readJourney(withJourney(current.additional_data, result.journey)), result.note)
    if (saved instanceof Response) return saved
    return json({ trip: toTravelerTrip(saved.row.id, saved.journey, email) })
  } catch {
    return json({ error: 'That update did not save.' }, 502)
  }
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

async function loadOwnLeadRows(resolved: { url: string; key: string }, email: string): Promise<LeadRow[] | Response> {
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('email', `ilike.${escapeLike(email)}`)
  endpoint.searchParams.set('select', SELECT)
  endpoint.searchParams.set('order', 'created_at.desc')
  endpoint.searchParams.set('limit', '100')
  const response = await fetch(endpoint, { headers: headers(resolved.key) })
  if (!response.ok) return json({ error: 'Your enquiries could not be loaded.' }, 502)
  return (await response.json()) as LeadRow[]
}

async function loadJourneyRows(resolved: { url: string; key: string }): Promise<LeadRow[] | Response> {
  const all: LeadRow[] = []
  const pageSize = 500
  for (let page = 0; page < 10; page++) {
    const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
    endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
    endpoint.searchParams.set('additional_data->journey', 'not.is.null')
    endpoint.searchParams.set('select', SELECT)
    endpoint.searchParams.set('order', 'created_at.desc')
    endpoint.searchParams.set('limit', String(pageSize))
    endpoint.searchParams.set('offset', String(page * pageSize))
    const response = await fetch(endpoint, { headers: headers(resolved.key) })
    if (!response.ok) return json({ error: 'Your trips could not be loaded.' }, 502)
    const rows = (await response.json()) as LeadRow[]
    all.push(...rows)
    if (rows.length < pageSize) break
  }
  return all
}

async function loadOne(resolved: { url: string; key: string }, id: string): Promise<LeadRow | null | Response> {
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const response = await fetch(endpoint, { headers: headers(resolved.key) })
  if (!response.ok) return json({ error: 'Your trips could not be loaded.' }, 502)
  const rows = (await response.json()) as LeadRow[]
  return rows[0] ?? null
}

async function persist(
  resolved: { url: string; key: string },
  current: LeadRow,
  journey: Journey,
  note: string,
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
  if (!update.ok) return json({ error: 'That update did not save.' }, 502)
  const updated = (await update.json()) as LeadRow[]
  const row = updated[0]
  if (!row) return json({ error: 'That update did not save.' }, 502)
  return { row, journey: readJourney(row.additional_data) }
}
