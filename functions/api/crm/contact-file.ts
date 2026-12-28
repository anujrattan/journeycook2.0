/**
 * CRM desk access to a registered customer's reusable document vault.
 * GET ?email=...                  -> list saved customer documents
 * GET ?email=...&doc=<uuid>       -> download a saved customer document
 * POST { email, docId, leadId, kind? } -> copy a saved document onto a trip (reusable without re-upload)
 */

import { shapeLead } from '../../../shared/crm'
import { json, service, UNREACHABLE, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { addVoucher } from '../../../shared/itinerary'
import { DOCUMENT_KINDS, isUuid, readJourney, type DocumentKind } from '../../../shared/journey'
import { changeJourney, findLead, isAdmin, maySeeContact, refuseOthers } from '../../../shared/journeyStore'
import { accountTravelers, loadTravelerVault, type CustomerDocKind } from '../../../shared/travelerAccount'

const NOT_YOURS = 'Someone else on the team looks after this customer. Ask an admin if you need their files.'
const BUCKET = 'journeycook-files'

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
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

  const db = service(context.env)
  if (!db) return json({ error: 'Files are not available yet.' }, 503)
  const { url, key } = db

  const params = new URL(context.request.url).searchParams
  const email = params.get('email')?.trim().toLowerCase() ?? ''
  if (!email.includes('@')) return json({ error: 'A contact email is required.' }, 400)

  const allowed = await maySeeContact(db, email, actor).catch(() => null)
  if (allowed === null) return json({ error: UNREACHABLE }, 502)
  if (!allowed) return json({ error: NOT_YOURS, code: 'not_yours' }, 403)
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

  const db = service(context.env)
  if (!db) return json({ error: 'Files are not available yet.' }, 503)
  const { url, key } = db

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

  const allowed = await maySeeContact(db, email, actor).catch(() => null)
  if (allowed === null) return json({ error: UNREACHABLE }, 502)
  if (!allowed) return json({ error: NOT_YOURS, code: 'not_yours' }, 403)
  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'That contact does not have a portal account.' }, 404)
  const doc = vault.documents.find((item) => item.id === docId)
  if (!doc) return json({ error: 'That saved document was not found.' }, 404)

  const current = await findLead(db, leadId).catch(() => undefined)
  if (current === undefined) return json({ error: 'The database could not be reached. Try again.' }, 502)
  if (!current) return json({ error: 'That trip no longer exists.' }, 404)
  const refused = refuseOthers(current, actor)
  if (refused) return refused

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

  const saved = await changeJourney(db, leadId, 'That trip no longer exists.', (_row, latest) => ({
    journey: { ...latest, documents: [...latest.documents, added.document] },
    note: `${doc.name} attached from customer vault`,
  }), actor).catch(() => json({ error: 'Could not save the trip document record.' }, 502))
  if (saved instanceof Response) {
    await fetch(`${url}/storage/v1/object/${BUCKET}/trips/${leadId}/${added.document.id}`, {
      method: 'DELETE',
      headers: storageHeaders(key),
    }).catch(() => undefined)
    return saved
  }
  return json({ lead: shapeLead(saved.row, { finance: isAdmin(actor) }), document: added.document }, 201)
}
