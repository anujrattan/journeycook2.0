/**
 * CRM desk access to a registered customer's reusable document vault.
 * GET ?email=...                  -> list saved customer documents
 * GET ?email=...&doc=<uuid>       -> download a saved customer document
 * POST { email, docId, leadId, kind? } -> copy a saved document onto a trip (reusable without re-upload)
 */

import { CLIENT_ID, type LeadRow, isStage, readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { readEnv } from '../../../shared/deskGate'
import { addVoucher } from '../../../shared/itinerary'
import { DOCUMENT_KINDS, leadStatusForJourney, readJourney, withJourney, type DocumentKind } from '../../../shared/journey'
import { accountTravelers, loadTravelerVault, type CustomerDocKind } from '../../../shared/travelerAccount'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'
const BUCKET = 'journeycook-files'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function mapVaultKindToTripKind(kind: CustomerDocKind): DocumentKind {
  switch (kind) {
    case 'visa':
      return 'visa'
    case 'insurance':
      return 'insurance'
    default:
      return 'other'
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'Files are not available yet.' }, 503)

  const params = new URL(context.request.url).searchParams
  const email = params.get('email')?.trim().toLowerCase() ?? ''
  if (!email.includes('@')) return json({ error: 'A contact email is required.' }, 400)

  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ documents: [], travelers: [] })

  const docId = params.get('doc')?.trim() ?? ''
  // The customer's saved travelers come with their passport details, so the desk can fill in bookings.
  if (!docId) return json({ documents: vault.documents, travelers: accountTravelers({ email, profile: vault.profile, companions: vault.companions }) })

  if (!isUuid(docId)) return json({ error: 'That file was not found.' }, 400)
  const doc = vault.documents.find((item) => item.id === docId)
  if (!doc) return json({ error: 'That file was not found.' }, 404)

  const upstream = await fetch(`${url}/storage/v1/object/${BUCKET}/travelers/${vault.userId}/${doc.id}`, {
    headers: storageHeaders(key),
  })
  if (!upstream.ok || !upstream.body) return json({ error: 'That file could not be loaded.' }, 404)

  const safe = doc.name.replace(/["\r\n]/g, '') || 'document'
  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || doc.mime || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safe}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'Files are not available yet.' }, 503)

  let body: { email?: unknown; docId?: unknown; leadId?: unknown; kind?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const docId = typeof body.docId === 'string' ? body.docId.trim() : ''
  const leadId = typeof body.leadId === 'string' ? body.leadId.trim() : ''
  if (!email.includes('@') || !isUuid(docId) || !isUuid(leadId)) {
    return json({ error: 'Contact email, document id, and trip id are required.' }, 400)
  }

  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'That contact does not have a portal account.' }, 404)
  const doc = vault.documents.find((item) => item.id === docId)
  if (!doc) return json({ error: 'That saved document was not found.' }, 404)

  const leadEndpoint = new URL(`${url}/rest/v1/leads`)
  leadEndpoint.searchParams.set('id', `eq.${leadId}`)
  leadEndpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  leadEndpoint.searchParams.set('select', SELECT)
  const leadResponse = await fetch(leadEndpoint, { headers: storageHeaders(key, { Accept: 'application/json' }) })
  if (!leadResponse.ok) return json({ error: 'The database could not be reached. Try again.' }, 502)
  const rows = (await leadResponse.json()) as LeadRow[]
  const current = rows[0]
  if (!current) return json({ error: 'That trip no longer exists.' }, 404)

  const journey = readJourney(current.additional_data)
  const requestedKind = typeof body.kind === 'string' && DOCUMENT_KINDS.some((k) => k.id === body.kind)
    ? (body.kind as DocumentKind)
    : mapVaultKindToTripKind(doc.kind)

  const added = addVoucher(journey, {
    leadId,
    name: doc.name,
    kind: requestedKind,
    now: new Date().toISOString(),
    shared: false,
  })
  if ('error' in added) return json({ error: added.error }, 400)

  const source = await fetch(`${url}/storage/v1/object/${BUCKET}/travelers/${vault.userId}/${doc.id}`, {
    headers: storageHeaders(key),
  })
  if (!source.ok) return json({ error: 'Could not read the saved document file.' }, 404)
  const bytes = await source.arrayBuffer()
  const contentType = source.headers.get('Content-Type') || doc.mime || 'application/octet-stream'

  const upload = await fetch(`${url}/storage/v1/object/${BUCKET}/trips/${leadId}/${added.document.id}`, {
    method: 'POST',
    headers: storageHeaders(key, { 'Content-Type': contentType, 'x-upsert': 'true' }),
    body: bytes,
  })
  if (!upload.ok) return json({ error: 'Could not attach the file to this trip.' }, 502)

  const status = leadStatusForJourney(current.status ?? 'New', added.journey)
  const nextStatus = isStage(status) ? status : current.status ?? 'New'
  const desk = readDesk(current.additional_data)
  desk.touches = desk.touches.slice(-29)
  desk.touches.push({
    at: new Date().toISOString(),
    status: nextStatus,
    followUpOn: desk.followUpOn,
    priority: desk.priority,
    owner: desk.owner,
    note: `${doc.name} attached from customer vault`,
  })

  const update = await fetch(leadEndpoint, {
    method: 'PATCH',
    headers: storageHeaders(key, {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    }),
    body: JSON.stringify({
      status: nextStatus,
      additional_data: withDesk(withJourney(current.additional_data, added.journey), desk),
      updated_at: new Date().toISOString(),
    }),
  })
  if (!update.ok) {
    await fetch(`${url}/storage/v1/object/${BUCKET}/trips/${leadId}/${added.document.id}`, {
      method: 'DELETE',
      headers: storageHeaders(key),
    }).catch(() => undefined)
    return json({ error: 'Could not save the trip document record.' }, 502)
  }
  const updatedRows = (await update.json()) as LeadRow[]
  const row = updatedRows[0]
  if (!row) return json({ error: 'Could not save the trip document record.' }, 502)

  return json({ lead: shapeLead(row), document: added.document }, 201)
}
