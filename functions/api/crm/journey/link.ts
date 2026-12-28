/**
 * Generates a fresh 30-minute traveler portal link for a trip so the desk can share it manually (e.g., WhatsApp).
 */

import { CLIENT_ID, type LeadRow } from '../../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../../shared/deskAccount'
import { readEnv } from '../../../../shared/deskGate'
import { isUuid, readJourney } from '../../../../shared/journey'
import { refuseOthers } from '../../../../shared/journeyStore'
import { travelerLink } from '../../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  const secret = readEnv(context.env, 'CRM_SESSION_SECRET')
  if (!url || !key || !secret) return json({ error: 'Trip links are not set up on the server yet.' }, 503)

  let body: { id?: unknown }
  try {
    body = (await context.request.json()) as { id?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)

  try {
    const endpoint = new URL(`${url}/rest/v1/leads`)
    endpoint.searchParams.set('id', `eq.${id}`)
    endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
    endpoint.searchParams.set('deleted_at', 'is.null')
    endpoint.searchParams.set('select', 'id,additional_data')
    const response = await fetch(endpoint, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
    })
    if (!response.ok) return json({ error: 'The database could not be reached. Try again.' }, 502)
    const rows = (await response.json()) as LeadRow[]
    const row = rows[0]
    if (!row) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(row, actor)
    if (refused) return refused
    const journey = readJourney(row.additional_data)
    if (!journey.trip?.contactEmail) return json({ error: 'This enquiry does not have a trip yet.' }, 404)

    const token = await travelerLink(journey.trip.contactEmail, secret)
    const portalUrl = `${new URL(context.request.url).origin}/trips?token=${encodeURIComponent(token)}`
    return json({ url: portalUrl, email: journey.trip.contactEmail, expiresInMinutes: 30 })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}
