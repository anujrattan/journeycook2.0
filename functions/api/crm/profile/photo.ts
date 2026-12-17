/** Profile picture for the signed-in desk employee. Stored privately and served only to the desk. */

import { authorizeDesk, deskFailureResponse, loadDeskProfile, markDeskPhoto } from '../../../../shared/deskAccount'
import { readEnv } from '../../../../shared/deskGate'

type Env = Record<string, string | undefined>

const BUCKET = 'journeycook-files'
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function storageHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, ...extra }
}

async function session(context: { request: Request; env: Env }): Promise<{ email: string; url: string; key: string } | Response> {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const email = actor.email
  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'The desk profile is not available yet.' }, 503)
  return { email, url, key }
}

async function ensureBucket(url: string, key: string): Promise<void> {
  await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: storageHeaders(key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }),
  }).catch(() => undefined)
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const gate = await session(context)
  if (gate instanceof Response) return gate
  const loaded = await loadDeskProfile(context.env, gate.email)
  if (!('profile' in loaded) || !loaded.profile.hasPhoto) return new Response(null, { status: 404 })
  const path = `profiles/${loaded.userId}/avatar`
  const upstream = await fetch(`${gate.url}/storage/v1/object/${BUCKET}/${path}`, { headers: storageHeaders(gate.key) })
  if (!upstream.ok || !upstream.body) return new Response(null, { status: 404 })
  return new Response(upstream.body, {
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'image/jpeg',
      'Cache-Control': 'private, no-store',
    },
  })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const gate = await session(context)
  if (gate instanceof Response) return gate
  const loaded = await loadDeskProfile(context.env, gate.email)
  if (!('profile' in loaded)) return json({ error: loaded.error }, loaded.status)

  let form: FormData
  try {
    form = await context.request.formData()
  } catch {
    return json({ error: 'Choose a picture.' }, 400)
  }
  const file = form.get('photo')
  if (!(file instanceof File) || file.size === 0) return json({ error: 'Choose a picture.' }, 400)
  if (file.size > 2 * 1024 * 1024) return json({ error: 'Use a picture under 2 MB.' }, 400)
  const type = file.type || 'image/jpeg'
  if (!TYPES.has(type)) return json({ error: 'Use a JPEG, PNG, or WebP picture.' }, 400)

  await ensureBucket(gate.url, gate.key)
  const path = `profiles/${loaded.userId}/avatar`
  const upload = await fetch(`${gate.url}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST',
    headers: storageHeaders(gate.key, { 'Content-Type': type, 'x-upsert': 'true' }),
    body: await file.arrayBuffer(),
  })
  if (!upload.ok) return json({ error: 'The picture did not save.' }, 502)

  const marked = await markDeskPhoto(context.env, gate.email)
  if (!marked.ok) return json({ error: marked.error }, marked.status)
  const fresh = await loadDeskProfile(context.env, gate.email)
  if (!('profile' in fresh)) return json({ error: fresh.error }, fresh.status)
  return json({ profile: fresh.profile })
}
