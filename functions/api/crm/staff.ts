/**
 * Admin-only desk logins.
 * GET lists people. POST creates a login with its own temporary password, returned once.
 * PATCH changes role, disables a login, or gives it a new temporary password.
 */

import { authorizeDesk, createDeskStaff, deskFailureResponse, listDeskStaff, updateDeskStaff } from '../../../shared/deskAccount'

type Env = Record<string, string | undefined>

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (actor.role !== 'admin') {
    return deskFailureResponse({ ok: false, status: 403, error: 'You need an admin login to manage people.' })
  }
  const listed = await listDeskStaff(context.env)
  if ('ok' in listed) return deskFailureResponse(listed)
  return Response.json(listed, { headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (actor.role !== 'admin') {
    return deskFailureResponse({ ok: false, status: 403, error: 'You need an admin login to manage people.' })
  }
  let body: { firstName?: unknown; lastName?: unknown; email?: unknown; designation?: unknown; role?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return deskFailureResponse({ ok: false, status: 400, error: 'Invalid JSON body.' })
  }
  const created = await createDeskStaff(context.env, body)
  if ('ok' in created) return deskFailureResponse(created)
  return Response.json(created, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (actor.role !== 'admin') {
    return deskFailureResponse({ ok: false, status: 403, error: 'You need an admin login to manage people.' })
  }
  let body: { id?: unknown; role?: unknown; disabled?: unknown; resetPassword?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return deskFailureResponse({ ok: false, status: 400, error: 'Invalid JSON body.' })
  }
  const updated = await updateDeskStaff(context.env, actor, body)
  if ('ok' in updated) return deskFailureResponse(updated)
  return Response.json(updated, { headers: { 'Cache-Control': 'private, no-store' } })
}
