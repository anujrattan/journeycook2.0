/**
 * POST /api/crm/session signs the desk in.
 * DELETE /api/crm/session clears that session.
 *
 * CRM_SESSION_SECRET signs the cookie. CRM_EMAIL and CRM_PASSWORD create the admin on first sign-in.
 */

import { authorizeDesk, changeDeskPassword, deskFailureResponse, loginDesk } from '../../../shared/deskAccount'
import { clearSessionCookie, readEnv, sessionCookie } from '../../../shared/deskGate'
import { signInLimits, tooMany, withinLimits } from '../../../shared/limits'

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
    return json({ error: 'Sign-in is not set up on the server yet.', missing: ['CRM_SESSION_SECRET'] }, 503)
  }

  if (!(await withinLimits(context.env, context.request, signInLimits('desk', context.request, email)))) return tooMany()

  const matched = await loginDesk(context.env, email, password)
  if (!matched.ok) {
    return json({ error: matched.error, missing: matched.missing, code: matched.code }, matched.status)
  }

  const cookie = await sessionCookie(secret, matched.email, secureCookie(context.request))
  return json(
    {
      ok: true,
      email: matched.email,
      role: matched.role,
      ownRole: matched.role,
      mustChangePassword: matched.mustChangePassword,
      name: matched.name,
      designation: matched.designation,
    },
    200,
    cookie,
  )
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request, { allowPasswordChange: true })
  if ('ok' in actor) return deskFailureResponse(actor)
  return json({
    email: actor.email,
    role: actor.role,
    ownRole: actor.ownRole,
    // Whose view an admin has open.
    viewing: actor.role !== actor.ownRole ? actor.person : null,
    mustChangePassword: actor.mustChangePassword,
    name: actor.name,
    designation: actor.designation,
  })
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request, { allowPasswordChange: true })
  if ('ok' in actor) return deskFailureResponse(actor)
  const email = actor.email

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
