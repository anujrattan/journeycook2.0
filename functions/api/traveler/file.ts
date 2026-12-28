/** A traveler downloads a document that was shared on their trip. */

import { CLIENT_ID, type LeadRow } from '../../../shared/crm'
import { readEnv } from '../../../shared/deskGate'
import { readJourney, travelerCanSee } from '../../../shared/journey'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

const BUCKET = 'journeycook-files'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to see your trips.' }, 401)
  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'Your trips are not available yet.' }, 503)

  const params = new URL(context.request.url).searchParams
  const leadId = params.get('lead')?.trim() ?? ''
  const docId = params.get('doc')?.trim() ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(leadId) || !/^[0-9a-f-]{36}$/i.test(docId)) return json({ error: 'That file is not on this trip.' }, 400)

  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${leadId}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('deleted_at', 'is.null')
  endpoint.searchParams.set('select', 'id,email,additional_data')
  const response = await fetch(endpoint, {
    headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
  })
  if (!response.ok) return json({ error: 'That file is not on this trip.' }, 502)
  const rows = (await response.json()) as LeadRow[]
  const row = rows[0]
  if (!row) return json({ error: 'That file is not on this trip.' }, 404)
  const journey = readJourney(row.additional_data)
  const document = journey.documents.find((item) => item.id === docId && item.shared)
  if (!journey.trip || !travelerCanSee(email, row.email, journey) || !document) return json({ error: 'That file is not on this trip.' }, 404)

  const upstream = await fetch(`${url}/storage/v1/object/${BUCKET}/trips/${leadId}/${docId}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  })
  if (!upstream.ok || !upstream.body) return json({ error: 'That file is not on this trip.' }, 404)
  const safe = document.name.replace(/["\r\n]/g, '') || 'document'
  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safe}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}
