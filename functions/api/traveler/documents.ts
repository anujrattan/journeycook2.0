/**
 * Private reusable traveler documents attached to the signed-in customer account.
 * Files live in Supabase Storage at `journeycook-files/travelers/<userId>/<docId>`.
 * Metadata lives on the Supabase Auth user (`user_metadata.traveler_documents`).
 */

import { readEnv } from '../../../shared/deskGate'
import {
  CUSTOMER_DOC_KINDS,
  loadTravelerVault,
  saveTravelerDocumentsList,
  type CustomerDocKind,
  type CustomerDocument,
} from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

const BUCKET = 'journeycook-files'
const TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
const LIMIT = 8 * 1024 * 1024
const MAX_DOCS = 40

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

function cleanYmd(value: unknown): string {
  const s = cleanText(value, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''
}

function isDocKind(value: string): value is CustomerDocKind {
  return CUSTOMER_DOC_KINDS.some((item) => item.id === value)
}

function storageConfig(env: Env): { url: string; key: string } | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  return { url, key }
}

function resolveHolder(
  holderIdRaw: string,
  profileName: string,
  email: string,
  companions: { id: string; name: string }[],
): { holderId: string; holderName: string } {
  const candidate = holderIdRaw.trim()
  if (candidate && candidate !== 'self') {
    const found = companions.find((c) => c.id === candidate)
    if (found) return { holderId: found.id, holderName: found.name }
  }
  return { holderId: 'self', holderName: profileName || email.split('@')[0] || 'Account holder' }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)
  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'Create an account with this email to store documents.' }, 404)

  const params = new URL(context.request.url).searchParams
  const docId = params.get('doc')?.trim() ?? ''
  if (!docId) return json({ documents: vault.documents })

  if (!isUuid(docId)) return json({ error: 'That document was not found.' }, 400)
  const doc = vault.documents.find((item) => item.id === docId)
  if (!doc) return json({ error: 'That document was not found.' }, 404)

  const store = storageConfig(context.env)
  if (!store) return json({ error: 'Document storage is not available yet.' }, 503)

  const upstream = await fetch(`${store.url}/storage/v1/object/${BUCKET}/travelers/${vault.userId}/${doc.id}`, {
    headers: storageHeaders(store.key),
  })
  if (!upstream.ok || !upstream.body) return json({ error: 'That file could not be loaded.' }, 404)

  const contentType = upstream.headers.get('Content-Type') || doc.mime || 'application/octet-stream'
  const safeName = doc.name.replace(/["\r\n]/g, '') || 'document'
  const inline = params.get('inline') === '1' && TYPES.has(contentType)

  return new Response(upstream.body, {
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)

  const store = storageConfig(context.env)
  if (!store) return json({ error: 'Document storage is not available yet.' }, 503)

  let form: FormData
  try {
    form = await context.request.formData()
  } catch {
    return json({ error: 'The file did not arrive.' }, 400)
  }

  const file = form.get('file')
  const kind = cleanText(form.get('kind'), 40)
  const holderRaw = cleanText(form.get('holderId'), 60)
  const expiresOn = cleanYmd(form.get('expiresOn'))
  const note = cleanText(form.get('note'), 160)
  const replaceId = cleanText(form.get('replaceId'), 60)

  if (!(file instanceof File)) return json({ error: 'Choose an image or PDF file.' }, 400)
  if (!TYPES.has(file.type)) return json({ error: 'Use a JPEG, PNG, WebP image or a PDF.' }, 400)
  if (file.size <= 0 || file.size > LIMIT) return json({ error: 'Each file must be under 8 MB.' }, 400)
  if (!isDocKind(kind)) return json({ error: 'Choose a valid document type.' }, 400)

  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'Create an account with this email to save documents.' }, 404)

  const replacing = replaceId && isUuid(replaceId) ? vault.documents.find((item) => item.id === replaceId) ?? null : null
  if (!replacing && vault.documents.length >= MAX_DOCS) {
    return json({ error: `You can store up to ${MAX_DOCS} documents. Remove an older file first.` }, 400)
  }

  const holder = resolveHolder(holderRaw || replacing?.holderId || 'self', vault.profile.name, email, vault.companions)
  const newId = crypto.randomUUID()
  const entry: CustomerDocument = {
    id: newId,
    kind,
    holderId: holder.holderId,
    holderName: holder.holderName,
    name: cleanText(file.name, 160) || 'Document',
    mime: file.type,
    size: file.size,
    expiresOn: expiresOn || (replacing && !form.has('expiresOn') ? replacing.expiresOn : ''),
    note: note || (replacing && !form.has('note') ? replacing.note : ''),
    uploadedAt: new Date().toISOString(),
  }

  // Ensure private bucket exists (no-op if already present).
  await fetch(`${store.url}/storage/v1/bucket`, {
    method: 'POST',
    headers: storageHeaders(store.key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  }).catch(() => undefined)

  const objectPath = `travelers/${vault.userId}/${newId}`
  const upload = await fetch(`${store.url}/storage/v1/object/${BUCKET}/${objectPath}`, {
    method: 'POST',
    headers: storageHeaders(store.key, { 'Content-Type': file.type, 'x-upsert': 'true' }),
    body: await file.arrayBuffer(),
  })
  if (!upload.ok) return json({ error: 'Could not upload the file. Try again.' }, 502)

  const nextDocs = replacing
    ? vault.documents.map((item) => (item.id === replacing.id ? entry : item))
    : [entry, ...vault.documents]

  const saved = await saveTravelerDocumentsList(context.env, email, nextDocs)
  if ('ok' in saved) {
    // Clean up newly uploaded orphan object on metadata failure.
    await fetch(`${store.url}/storage/v1/object/${BUCKET}/${objectPath}`, {
      method: 'DELETE',
      headers: storageHeaders(store.key),
    }).catch(() => undefined)
    return json({ error: saved.error }, saved.status)
  }

  if (replacing) {
    await fetch(`${store.url}/storage/v1/object/${BUCKET}/travelers/${vault.userId}/${replacing.id}`, {
      method: 'DELETE',
      headers: storageHeaders(store.key),
    }).catch(() => undefined)
  }

  return json({ ...saved, document: entry }, replacing ? 200 : 201)
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)

  let body: { id?: unknown; kind?: unknown; holderId?: unknown; expiresOn?: unknown; note?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const id = cleanText(body.id, 60)
  if (!isUuid(id)) return json({ error: 'A document id is required.' }, 400)

  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'Account not found.' }, 404)
  const existing = vault.documents.find((item) => item.id === id)
  if (!existing) return json({ error: 'That document was not found.' }, 404)

  const nextKind = typeof body.kind === 'string' && isDocKind(body.kind) ? body.kind : existing.kind
  const holder =
    typeof body.holderId === 'string'
      ? resolveHolder(body.holderId, vault.profile.name, email, vault.companions)
      : { holderId: existing.holderId, holderName: existing.holderName }
  const nextExpires = 'expiresOn' in body ? cleanYmd(body.expiresOn) : existing.expiresOn
  const nextNote = 'note' in body ? cleanText(body.note, 160) : existing.note

  const updatedEntry: CustomerDocument = {
    ...existing,
    kind: nextKind,
    holderId: holder.holderId,
    holderName: holder.holderName,
    expiresOn: nextExpires,
    note: nextNote,
  }

  const nextDocs = vault.documents.map((item) => (item.id === id ? updatedEntry : item))
  const saved = await saveTravelerDocumentsList(context.env, email, nextDocs)
  if ('ok' in saved) return json({ error: saved.error }, saved.status)
  return json({ ...saved, document: updatedEntry })
}

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)

  const docId = new URL(context.request.url).searchParams.get('doc')?.trim() ?? ''
  if (!isUuid(docId)) return json({ error: 'A document id is required.' }, 400)

  const vault = await loadTravelerVault(context.env, email)
  if (!vault) return json({ error: 'Account not found.' }, 404)
  const target = vault.documents.find((item) => item.id === docId)
  if (!target) return json({ error: 'That document was not found.' }, 404)

  const nextDocs = vault.documents.filter((item) => item.id !== docId)
  const saved = await saveTravelerDocumentsList(context.env, email, nextDocs)
  if ('ok' in saved) return json({ error: saved.error }, saved.status)

  const store = storageConfig(context.env)
  if (store) {
    await fetch(`${store.url}/storage/v1/object/${BUCKET}/travelers/${vault.userId}/${target.id}`, {
      method: 'DELETE',
      headers: storageHeaders(store.key),
    }).catch(() => undefined)
  }

  return json(saved)
}
