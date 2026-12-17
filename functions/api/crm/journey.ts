/**
 * Opens a trip on an enquiry and assigns it to a contact.
 * The contact is someone who already left a name, a phone number, and an email.
 */

import { CLIENT_ID, type LeadRow, isStage, readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { readEnv } from '../../../shared/deskGate'
import { leadStatusForJourney, openJourney, readJourney, withJourney } from '../../../shared/journey'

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

async function contactIsReal(url: string, key: string, email: string): Promise<boolean | Response> {
  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('email', `ilike.${email}`)
  endpoint.searchParams.set('select', 'first_name,last_name,phone,email')
  endpoint.searchParams.set('limit', '20')
  const response = await fetch(endpoint, { headers: headers(key) })
  if (!response.ok) return json({ error: await readError(response) }, 502)
  const rows = (await response.json()) as { first_name?: string | null; last_name?: string | null; phone?: string | null }[]
  return rows.some((row) => {
    const name = `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()
    return Boolean(name && row.phone?.trim())
  })
}

type OpenBody = {
  id?: unknown
  contactEmail?: unknown
  title?: unknown
  destination?: unknown
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const denied = await signedIn(context)
  if (denied) return denied
  const resolved = config(context.env)
  if ('missing' in resolved) return json({ error: 'The desk cannot open a trip yet.', missing: resolved.missing }, 503)

  let body: OpenBody
  try {
    body = (await context.request.json()) as OpenBody
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : ''
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const destination = typeof body.destination === 'string' ? body.destination.trim() : ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)
  if (!contactEmail.includes('@')) return json({ error: 'Assign a contact before opening a trip.' }, 400)

  try {
    const real = await contactIsReal(resolved.url, resolved.key, contactEmail)
    if (real instanceof Response) return real
    if (!real) return json({ error: 'That contact needs a name, a phone number, and an email.' }, 400)

    const current = await loadLead(resolved.url, resolved.key, id)
    if (current instanceof Response) return current
    if (!current) return json({ error: 'That enquiry is not on the JourneyCook desk.' }, 404)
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
      new Date().toISOString(),
    )
    if (!opened?.trip) return json({ error: 'Assign a contact before opening a trip.' }, 400)

    const status = leadStatusForJourney(current.status ?? 'New', opened)
    const nextStatus = isStage(status) ? status : current.status ?? 'New'
    const desk = readDesk(current.additional_data)
    desk.touches = desk.touches.slice(-29)
    desk.touches.push({
      at: new Date().toISOString(),
      status: nextStatus,
      followUpOn: desk.followUpOn,
      priority: desk.priority,
      owner: desk.owner,
      note: `Trip assigned to ${contactEmail}`,
    })

    const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
    endpoint.searchParams.set('id', `eq.${id}`)
    endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
    endpoint.searchParams.set('select', SELECT)
    const update = await fetch(endpoint, {
      method: 'PATCH',
      headers: headers(resolved.key, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
      body: JSON.stringify({
        status: nextStatus,
        additional_data: withDesk(withJourney(current.additional_data, opened), desk),
        updated_at: new Date().toISOString(),
      }),
    })
    if (!update.ok) return json({ error: await readError(update) }, 502)
    const updated = (await update.json()) as LeadRow[]
    const row = updated[0]
    if (!row) return json({ error: 'The trip did not save.' }, 502)
    return json({ lead: shapeLead(row) })
  } catch {
    return json({ error: 'The desk could not reach the leads table.' }, 502)
  }
}
