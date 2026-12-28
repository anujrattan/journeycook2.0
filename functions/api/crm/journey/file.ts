/** Private trip files. The desk uploads, toggles visibility, deletes, and downloads them. */

import { json, NOT_READY, service, UNREACHABLE, type Env, type Service } from '../../../../shared/db'
import { authorizeDesk, deskFailureResponse, type DeskActor } from '../../../../shared/deskAccount'
import { addVoucher, removeDocument, setDocumentNote, setDocumentShared } from '../../../../shared/itinerary'
import { DOCUMENT_KINDS, isUuid, readJourney, type DocumentKind, type Journey, type JourneyDocument } from '../../../../shared/journey'
import { changeJourney, findLead, refuseOthers, tripPayload } from '../../../../shared/journeyStore'
import { mailTraveler } from '../../../../shared/travelerMail'

const BUCKET = 'journeycook-files'
const TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const LIMIT = 8 * 1024 * 1024

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

type Opened = { db: Service; actor: DeskActor }

async function gate(context: { request: Request; env: Env }): Promise<Opened | Response> {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  return db ? { db, actor } : json({ error: NOT_READY }, 503)
}

const GONE = 'That enquiry no longer exists.'

/** Database trouble becomes a plain message instead of a crash. */
function guarded(run: (opened: Opened, context: Parameters<PagesFunction<Env>>[0]) => Promise<Response>): PagesFunction<Env> {
  return async (context) => {
    const opened = await gate(context)
    if (opened instanceof Response) return opened
    try {
      return await run(opened, context)
    } catch {
      return json({ error: UNREACHABLE }, 502)
    }
  }
}

export const onRequestGet = guarded(async (opened, context) => {
  const params = new URL(context.request.url).searchParams
  const leadId = params.get('lead')?.trim() ?? ''
  const docId = params.get('doc')?.trim() ?? ''
  if (!isUuid(leadId) || !isUuid(docId)) return json({ error: 'That file is not on this trip.' }, 400)
  const current = await findLead(opened.db, leadId)
  if (!current) return json({ error: 'That file is not on this trip.' }, 404)
  const refused = refuseOthers(current, opened.actor)
  if (refused) return refused
  const journey = readJourney(current.additional_data)
  const document = journey.documents.find((item) => item.id === docId)
  if (!document) return json({ error: 'That file is not on this trip.' }, 404)
  return streamFile(opened, leadId, docId, document.name)
})

export const onRequestPost = guarded(async (opened, context) => {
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

  const current = await findLead(opened.db, leadId)
  if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
  const refused = refuseOthers(current, opened.actor)
  if (refused) return refused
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

  await fetch(`${opened.db.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: storageHeaders(opened.db.key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  }).catch(() => undefined)

  const path = `trips/${leadId}/${added.document.id}`
  const upload = await fetch(`${opened.db.url}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: storageHeaders(opened.db.key, { 'Content-Type': file.type, 'x-upsert': 'true' }),
    body: await file.arrayBuffer(),
  })
  if (!upload.ok) return json({ error: 'The file did not save.' }, 502)

  const label = DOCUMENT_KINDS.find((item) => item.id === kind)?.label ?? 'Document'
  const saved = await changeJourney(opened.db, leadId, GONE, (_row, latest) => ({
    journey: { ...latest, documents: [...latest.documents, added.document] },
    note: `${label} added`,
  }), opened.actor)
  if (saved instanceof Response) return saved

  // Several files in one go make one email, sent with the last of them.
  const also = Math.min(50, Math.max(0, Number(form.get('also')) || 0))
  const mail = added.document.shared && form.get('quiet') !== 'true' ? await tellCustomer(context, saved.journey, added.document, also) : null
  return json({ ...tripPayload(saved.row, saved.journey, opened.actor), mailSent: mail?.ok, mailError: mail?.error })
})

/** Lets the customer know a document is on their dashboard. */
function tellCustomer(context: { env: Env; request: Request }, journey: Journey, document: JourneyDocument, also = 0) {
  const label = DOCUMENT_KINDS.find((item) => item.id === document.kind)?.label ?? 'Document'
  const title = journey.trip?.title || 'your trip'
  return mailTraveler(context.env, context.request, journey.trip?.contactEmail ?? '', also > 0 ? `${also + 1} documents are ready for ${title}` : `A document is ready for ${title}`, [
    also > 0 ? `${document.name} (${label.toLowerCase()}) and ${also} more ${also === 1 ? 'document is' : 'documents are'} on your dashboard.` : `${document.name} (${label.toLowerCase()}) is on your dashboard.`,
    'The link works for 30 minutes. You can ask for another from Your trips.',
  ])
}

export const onRequestPatch = guarded(async (opened, context) => {

  let body: { lead?: unknown; doc?: unknown; shared?: unknown; note?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const leadId = typeof body.lead === 'string' ? body.lead.trim() : ''
  const docId = typeof body.doc === 'string' ? body.doc.trim() : ''
  const { shared, note } = body
  if (!isUuid(leadId) || !isUuid(docId) || (typeof shared !== 'boolean' && typeof note !== 'string')) {
    return json({ error: 'A file id and sharing choice are required.' }, 400)
  }

  const saved = await changeJourney<{ document: JourneyDocument; fresh: boolean }>(
    opened.db,
    leadId,
    GONE,
    (_row, journey) => {
      const before = journey.documents.find((item) => item.id === docId)
      const changed = typeof shared === 'boolean' ? setDocumentShared(journey, docId, shared, new Date().toISOString()) : setDocumentNote(journey, docId, String(note))
      if ('error' in changed) return { error: changed.error, status: 404 }
      const { name } = changed.document
      return {
        journey: changed.journey,
        note: typeof shared !== 'boolean' ? `${name}: reason for keeping it back updated` : shared ? `${name} shared with the customer` : `${name} kept back from the customer`,
        document: changed.document,
        fresh: shared === true && before?.shared !== true,
      }
    },
    opened.actor,
  )
  if (saved instanceof Response) return saved
  const mail = saved.change.fresh ? await tellCustomer(context, saved.journey, saved.change.document) : null
  return json({ ...tripPayload(saved.row, saved.journey, opened.actor), mailSent: mail?.ok, mailError: mail?.error })
})

export const onRequestDelete = guarded(async (opened, context) => {

  const params = new URL(context.request.url).searchParams
  const leadId = params.get('lead')?.trim() ?? ''
  const docId = params.get('doc')?.trim() ?? ''
  if (!isUuid(leadId) || !isUuid(docId)) return json({ error: 'That file is not on this trip.' }, 400)

  const saved = await changeJourney<{ document: JourneyDocument }>(opened.db, leadId, GONE, (_row, journey) => {
    const removed = removeDocument(journey, docId)
    if ('error' in removed) return { error: removed.error, status: 404 }
    return { journey: removed.journey, note: `${removed.document.name} removed`, document: removed.document }
  }, opened.actor)
  if (saved instanceof Response) return saved
  // The file goes only once the trip no longer lists it.
  await fetch(`${opened.db.url}/storage/v1/object/${BUCKET}/trips/${leadId}/${docId}`, {
    method: 'DELETE',
    headers: storageHeaders(opened.db.key),
  }).catch(() => undefined)
  return json(tripPayload(saved.row, saved.journey, opened.actor))
})

async function streamFile(opened: Opened, leadId: string, docId: string, name: string): Promise<Response> {
  const upstream = await fetch(`${opened.db.url}/storage/v1/object/${BUCKET}/trips/${leadId}/${docId}`, {
    headers: storageHeaders(opened.db.key),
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
