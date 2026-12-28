/**
 * Marks a trip's traveler messages as read by the desk.
 *
 * The read time lives in additional_data.inbox, apart from the trip and desk state, and the row's
 * updated_at is left alone. Reading a thread is not an edit, so it never makes a colleague's open
 * trip page report a conflict.
 */

import { CLIENT_ID, LEAD_SELECT, type LeadRow, shapeLead, withInboxRead } from '../../../shared/crm'
import { json, NOT_READY, readBody, service, UNREACHABLE, update, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { isUuid } from '../../../shared/journey'
import { findLead, isAdmin, refuseOthers } from '../../../shared/journeyStore'

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const body = await readBody(context.request)
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)

  try {
    const current = await findLead(db, id)
    if (!current) return json({ error: 'That trip no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused
    // Only write if nobody saved the record in the meantime, so their change is never overwritten.
    const updated = await update<LeadRow>(
      db,
      'leads',
      { id: `eq.${id}`, client_id: `eq.${CLIENT_ID}`, updated_at: `eq.${current.updated_at}`, select: LEAD_SELECT },
      { additional_data: withInboxRead(current.additional_data, new Date().toISOString()) },
    )
    // A save landed first. The thread stays unread and the next open marks it.
    return json({ lead: shapeLead(updated[0] ?? current, { finance: isAdmin(actor) }) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
