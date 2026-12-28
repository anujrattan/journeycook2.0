/**
 * Lists active desk team members for assignee pickers.
 * Safe for any signed-in desk user (no passwords or admin actions).
 */

import { authorizeDesk, deskFailureResponse, listDeskAssignees } from '../../../shared/deskAccount'

type Env = Record<string, string | undefined>

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const listed = await listDeskAssignees(context.env)
  if ('ok' in listed) return deskFailureResponse(listed)
  return Response.json(listed, { headers: { 'Cache-Control': 'private, no-store' } })
}
