/** Private trip files. The desk uploads, toggles visibility, deletes, and downloads them. */

import { CLIENT_ID, type LeadRow, isStage, readDesk, shapeLead, withDesk } from '../../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../../shared/deskAccount'
import { readEnv } from '../../../../shared/deskGate'
import { addVoucher, deskNext, removeDocument, setDocumentShared } from '../../../../shared/itinerary'
import { DOCUMENT_KINDS, leadStatusForJourney, readJourney, travelerPhase, withJourney, type DocumentKind, type Journey } from '../../../../shared/journey'
import { emailDesk } from '../../../../shared/notify'
import { travelerLink } from '../../../../shared/travelerGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'
const BUCKET = 'journeycook-files'
const TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const LIMIT = 8 * 1024 * 1024

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

async function gate(context: { request: Request; env: Env }): Promise<{ url: string; key: string } | Response> {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'Files are not available yet.' }, 503)
  return { url, key }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const opened = await gate(context)
  if (opened instanceof Response) return opened
  const params = new URL(context.request.url).searchParams
  const leadId = params.get('lead')?.trim() ?? ''
  const docId = params.get('doc')?.trim() ?? ''
  if (!isUuid(leadId) || !isUuid(docId)) return json({ error: 'That file is not on this trip.' }, 400)
  const current = await loadLead(opened, leadId)
  if (current instanceof Response) return current
  if (!current) return json({ error: 'That file is not on this trip.' }, 404)
  const journey = readJourney(current.additional_data)
  const document = journey.documents.find((item) => item.id === docId)
  if (!document) return json({ error: 'That file is not on this trip.' }, 404)
  return streamFile(opened, leadId, docId, document.name)
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const opened = await gate(context)
  if (opened instanceof Response) return opened
  let form: FormData
  try {
    form = await context.request.formData()
  } catch {
    return json({ error: 'The file did not arrive.' }, 400)
  }
  const leadId = typeof form.get('lead') === 'string' ? String(form.get('lead')).trim() : ''
  const kind = typeof form.get('kind') === 'string' ? String(form.get('kind')) : ''
  const sharedRaw = form.get('shared')
  const file = form.get('file')
  if (!isUuid(leadId)) return json({ error: 'A trip is required.' }, 400)
  if (!(file instanceof File)) return json({ error: 'Choose a file.' }, 400)
  if (!TYPES.has(file.type)) return json({ error: 'Use a PDF, JPEG, PNG, or WebP.' }, 400)
  if (file.size <= 0 || file.size > LIMIT) return json({ error: 'The file needs to be under 8 MB.' }, 400)
  if (!DOCUMENT_KINDS.some((item) => item.id === kind)) {
    return json({ error: 'Choose a valid document type.' }, 400)
  }

  const current = await loadLead(opened, leadId)
  if (current instanceof Response) return current
  if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
  const journey = readJourney(current.additional_data)
  const shared = sharedRaw === 'true' ? true : sharedRaw === 'false' ? false : undefined
  const added = addVoucher(journey, {
    leadId,
    name: file.name || 'Document',
    kind: kind as DocumentKind,
    now: new Date().toISOString(),
    shared,
  })
  if ('error' in added) return json({ error: added.error }, 400)

  await fetch(`${opened.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: storageHeaders(opened.key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  }).catch(() => undefined)

  const path = `trips/${leadId}/${added.document.id}`
  const upload = await fetch(`${opened.url}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: storageHeaders(opened.key, { 'Content-Type': file.type, 'x-upsert': 'true' }),
    body: await file.arrayBuffer(),
  })
  if (!upload.ok) return json({ error: 'The file did not save.' }, 502)

  const label = DOCUMENT_KINDS.find((item) => item.id === kind)?.label ?? 'Document'
  const saved = await persist(opened, current, added.journey, `${label} added`)
  if (saved instanceof Response) return saved

  let mailSent: boolean | undefined
  let mailError: string | undefined
  if (added.document.shared) {
    const email = saved.journey.trip?.contactEmail ?? ''
    const title = saved.journey.trip?.title || 'your trip'
    const sent = await mailTraveler(context.env, context.request, email, `A document is on ${title}`, [
      `A ${label.toLowerCase()} is ready to view: ${added.document.name}.`,
      'The link works for 30 minutes. You can ask for another from Your trips.',
    ])
    mailSent = sent.ok
    mailError = sent.error
  }
  return json({
    lead: shapeLead(saved.row),
    journey: saved.journey,
    phase: travelerPhase(saved.journey),
    next: deskNext(saved.journey),
    mailSent,
    mailError,
  })
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const opened = await gate(context)
  if (opened instanceof Response) return opened

  let body: { lead?: unknown; doc?: unknown; shared?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const leadId = typeof body.lead === 'string' ? body.lead.trim() : ''
  const docId = typeof body.doc === 'string' ? body.doc.trim() : ''
  if (!isUuid(leadId) || !isUuid(docId) || typeof body.shared !== 'boolean') {
    return json({ error: 'A file id and sharing choice are required.' }, 400)
  }

  const current = await loadLead(opened, leadId)
  if (current instanceof Response) return current
  if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
  const journey = readJourney(current.additional_data)
  const changed = setDocumentShared(journey, docId, body.shared)
  if ('error' in changed) return json({ error: changed.error }, 404)

  const note = body.shared ? `${changed.document.name} shared with traveler` : `${changed.document.name} hidden from traveler`
  const saved = await persist(opened, current, changed.journey, note)
  if (saved instanceof Response) return saved
  return json({ lead: shapeLead(saved.row), journey: saved.journey, phase: travelerPhase(saved.journey), next: deskNext(saved.journey) })
}

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const opened = await gate(context)
  if (opened instanceof Response) return opened

  const params = new URL(context.request.url).searchParams
  const leadId = params.get('lead')?.trim() ?? ''
  const docId = params.get('doc')?.trim() ?? ''
  if (!isUuid(leadId) || !isUuid(docId)) return json({ error: 'That file is not on this trip.' }, 400)

  const current = await loadLead(opened, leadId)
  if (current instanceof Response) return current
  if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
  const journey = readJourney(current.additional_data)
  const removed = removeDocument(journey, docId)
  if ('error' in removed) return json({ error: removed.error }, 404)

  await fetch(`${opened.url}/storage/v1/object/${BUCKET}/trips/${leadId}/${docId}`, {
    method: 'DELETE',
    headers: storageHeaders(opened.key),
  }).catch(() => undefined)

  const saved = await persist(opened, current, removed.journey, `${removed.document.name} removed`)
  if (saved instanceof Response) return saved
  return json({ lead: shapeLead(saved.row), journey: saved.journey, phase: travelerPhase(saved.journey), next: deskNext(saved.journey) })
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

async function streamFile(opened: { url: string; key: string }, leadId: string, docId: string, name: string): Promise<Response> {
  const upstream = await fetch(`${opened.url}/storage/v1/object/${BUCKET}/trips/${leadId}/${docId}`, {
    headers: storageHeaders(opened.key),
  })
  if (!upstream.ok || !upstream.body) return json({ error: 'That file is not on this trip.' }, 404)
  const safe = name.replace(/["\r\n]/g, '') || 'document'
  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safe}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

async function loadLead(opened: { url: string; key: string }, id: string): Promise<LeadRow | null | Response> {
  const endpoint = new URL(`${opened.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const response = await fetch(endpoint, { headers: storageHeaders(opened.key, { Accept: 'application/json' }) })
  if (!response.ok) return json({ error: 'The database could not be reached. Try again.' }, 502)
  const rows = (await response.json()) as LeadRow[]
  return rows[0] ?? null
}

async function persist(
  opened: { url: string; key: string },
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
  const endpoint = new URL(`${opened.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${current.id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const update = await fetch(endpoint, {
    method: 'PATCH',
    headers: storageHeaders(opened.key, { Accept: 'application/json', 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify({
      status: nextStatus,
      additional_data: withDesk(withJourney(current.additional_data, journey), desk),
      updated_at: new Date().toISOString(),
    }),
  })
  if (!update.ok) return json({ error: 'The file did not save.' }, 502)
  const updated = (await update.json()) as LeadRow[]
  const row = updated[0]
  if (!row) return json({ error: 'The file did not save.' }, 502)
  return { row, journey: readJourney(row.additional_data) }
}
