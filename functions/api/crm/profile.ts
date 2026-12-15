/** The signed-in desk employee's profile. */

import { loadDeskProfile, saveDeskProfile, type DeskProfile } from '../../../shared/deskAccount'
import { readDeskSession, readEnv } from '../../../shared/deskGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function emailOf(context: { request: Request; env: Env }): Promise<string | Response> {
  const email = await readDeskSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to open the desk.' }, 401)
  return email
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await emailOf(context)
  if (email instanceof Response) return email
  const loaded = await loadDeskProfile(context.env, email)
  if ('ok' in loaded) return json({ error: loaded.error, missing: loaded.missing }, loaded.status)
  return json({ profile: loaded.profile })
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const email = await emailOf(context)
  if (email instanceof Response) return email
  let body: Partial<DeskProfile>
  try {
    body = (await context.request.json()) as Partial<DeskProfile>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const saved = await saveDeskProfile(context.env, email, {
    name: typeof body.name === 'string' ? body.name : '',
    designation: typeof body.designation === 'string' ? body.designation : '',
    phone: typeof body.phone === 'string' ? body.phone : '',
    emergencyName: typeof body.emergencyName === 'string' ? body.emergencyName : '',
    emergencyPhone: typeof body.emergencyPhone === 'string' ? body.emergencyPhone : '',
  })
  if (!saved.ok) return json({ error: saved.error, missing: saved.missing }, saved.status)
  const loaded = await loadDeskProfile(context.env, email)
  if ('ok' in loaded) return json({ error: loaded.error }, loaded.status)
  return json({ profile: loaded.profile })
}
