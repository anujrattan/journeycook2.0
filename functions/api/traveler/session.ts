/**
 * Traveler sign-in. A short-lived link is emailed to the contact.
 * The session cookie is separate from the desk cookie.
 */

import { CLIENT_ID, type LeadRow } from '../../../shared/crm'
import { readEnv } from '../../../shared/deskGate'
import { readJourney, travelerCanSee } from '../../../shared/journey'
import { emailDesk } from '../../../shared/notify'
import { clearTravelerCookie, readTravelerLink, readTravelerSession, travelerLink, travelerSessionCookie } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  const next = new Headers(headers)
  next.set('Cache-Control', 'private, no-store')
  return Response.json(body, { status, headers: next })
}

function config(env: Env): { url: string; key: string } | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  return { url, key }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to see your trips.' }, 401)
  return json({ email })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const secret = readEnv(context.env, 'CRM_SESSION_SECRET')
  if (!secret) return json({ error: 'Trip sign-in is not available yet.' }, 503)
  let body: { email?: unknown; token?: unknown }
  try {
    body = (await context.request.json()) as { email?: unknown; token?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  if (typeof body.token === 'string' && body.token) {
    const email = await readTravelerLink(body.token, secret)
    if (!email) return json({ error: 'That link has expired. Ask for another.' }, 401)
    const secure = new URL(context.request.url).protocol === 'https:'
    return json({ email }, 200, { 'Set-Cookie': await travelerSessionCookie(email, secret, secure) })
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const message = 'If that email has a trip with us, the link is on its way.'
  if (!email.includes('@')) return json({ ok: true, message })
  const pending = sendLink(context.env, context.request, email, secret).catch(() => undefined)
  context.waitUntil(pending)
  return json({ ok: true, message })
}

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const secure = new URL(context.request.url).protocol === 'https:'
  return json({ ok: true }, 200, { 'Set-Cookie': clearTravelerCookie(secure) })
}

async function sendLink(env: Env, request: Request, email: string, secret: string): Promise<void> {
  const resolved = config(env)
  if (!resolved) return
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('email', `ilike.${email}`)
  endpoint.searchParams.set('select', 'email,additional_data')
  endpoint.searchParams.set('limit', '20')
  const response = await fetch(endpoint, {
    headers: { apikey: resolved.key, Authorization: `Bearer ${resolved.key}`, Accept: 'application/json' },
  })
  if (!response.ok) return
  const rows = (await response.json()) as LeadRow[]
  const owns = rows.some((row) => travelerCanSee(email, row.email, readJourney(row.additional_data)))
  if (!owns) return
  const token = await travelerLink(email, secret)
  const url = `${new URL(request.url).origin}/trips?token=${encodeURIComponent(token)}`
  await emailDesk(
    env,
    {
      subject: 'Your JourneyCook trip',
      lines: ['Here is your trip.', 'The link works for 30 minutes. You can ask for another from Your trips.', `Open your trip: ${url}`],
    },
    [email],
  )
}
