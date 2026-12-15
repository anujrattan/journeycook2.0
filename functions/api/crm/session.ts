/**
 * POST /api/crm/session signs the desk in.
 * DELETE /api/crm/session clears that session.
 *
 * CRM_EMAIL, CRM_PASSWORD, and CRM_SESSION_SECRET are Pages secrets.
 */

import { changeDeskPassword, loginDesk } from '../../../shared/deskAccount'
import { clearSessionCookie, readDeskSession, readEnv, sessionCookie } from '../../../shared/deskGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200, cookie?: string): Response {
  const headers = new Headers({ 'Cache-Control': 'private, no-store' })
  if (cookie) headers.set('Set-Cookie', cookie)
  return Response.json(body, { status, headers })
}

function secureCookie(request: Request): boolean {
  return new URL(request.url).protocol === 'https:'
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  let body: { email?: unknown; password?: unknown }
  try {
    body = (await context.request.json()) as { email?: unknown; password?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const email = typeof body.email === 'string' ? body.email : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (!email.trim() || !password || email.length > 200 || password.length > 200) {
    return json({ error: 'Those details do not match.' }, 401)
  }

  const secret = readEnv(context.env, 'CRM_SESSION_SECRET')
  if (!secret) {
    return json({ error: 'The desk sign-in is not configured yet.', missing: ['CRM_SESSION_SECRET'] }, 503)
  }

  const matched = await loginDesk(context.env, email, password)
  if (!matched.ok) {
    return json({ error: matched.error, missing: matched.missing }, matched.status)
  }

  const cookie = await sessionCookie(secret, email, secureCookie(context.request))
  return json({ ok: true }, 200, cookie)
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const secret = readEnv(context.env, 'CRM_SESSION_SECRET')
  const email = await readDeskSession(context.request, secret)
  if (!email) return json({ error: 'Sign in to open the desk.' }, 401)

  let body: { currentPassword?: unknown; newPassword?: unknown }
  try {
    body = (await context.request.json()) as { currentPassword?: unknown; newPassword?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  if (!currentPassword || !newPassword) {
    return json({ error: 'Enter the current password and a new one.' }, 400)
  }

  const changed = await changeDeskPassword(context.env, email, currentPassword, newPassword)
  if (!changed.ok) return json({ error: changed.error, missing: changed.missing }, changed.status)
  return json({ ok: true })
}

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  return json({ ok: true }, 200, clearSessionCookie(secureCookie(context.request)))
}
