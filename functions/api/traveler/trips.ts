/** The signed-in traveler's trips, and the approvals they can give. */

import { CLIENT_ID, type LeadRow, isStage, readDesk, withDesk } from '../../../shared/crm'
import { readEnv } from '../../../shared/deskGate'
import { applyTravelerAction } from '../../../shared/itinerary'
import { leadStatusForJourney, readJourney, toTravelerTrip, travelerCanSee, withJourney, type Journey } from '../../../shared/journey'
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
    const rows = await loadForEmail(resolved, email)
    if (rows instanceof Response) return rows
    const trips = rows
      .map((row) => ({ row, journey: readJourney(row.additional_data) }))
      .filter((item) => item.journey.trip && travelerCanSee(email, item.row.email, item.journey))
      .map((item) => toTravelerTrip(item.row.id, item.journey))
    return json({ email, trips })
  } catch {
    return json({ error: 'Your trips could not be loaded.' }, 502)
  }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await sessionEmail(context)
  if (email instanceof Response) return email
  const resolved = config(context.env)
  if (!resolved) return json({ error: 'Your trips are not available yet.' }, 503)
  let body: { id?: unknown; action?: unknown; note?: unknown }
  try {
    body = (await context.request.json()) as { id?: unknown; action?: unknown; note?: unknown }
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
    const result = applyTravelerAction(journey, action, note, new Date().toISOString())
    if ('error' in result) return json({ error: result.error }, 400)
    const saved = await persist(resolved, current, readJourney(withJourney(current.additional_data, result.journey)), result.note)
    if (saved instanceof Response) return saved
    return json({ trip: toTravelerTrip(saved.row.id, saved.journey) })
  } catch {
    return json({ error: 'That update did not save.' }, 502)
  }
}

async function loadForEmail(resolved: { url: string; key: string }, email: string): Promise<LeadRow[] | Response> {
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('email', `ilike.${email}`)
  endpoint.searchParams.set('select', SELECT)
  endpoint.searchParams.set('order', 'created_at.desc')
  endpoint.searchParams.set('limit', '40')
  const response = await fetch(endpoint, { headers: headers(resolved.key) })
  if (!response.ok) return json({ error: 'Your trips could not be loaded.' }, 502)
  return (await response.json()) as LeadRow[]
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
