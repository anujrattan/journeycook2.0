/**
 * First open of an enquiry. Clears the unread mark.
 */

import { readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { json, NOT_READY, readBody, service, UNREACHABLE, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { isUuid } from '../../../shared/journey'
import { byline, findLead, isAdmin, refuseOthers, writeLead } from '../../../shared/journeyStore'

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const body = await readBody(context.request)
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)
  const access = { finance: isAdmin(actor) }

  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const current = await findLead(db, id)
      if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
      const refused = refuseOthers(current, actor)
      if (refused) return refused
      const desk = readDesk(current.additional_data)
      if (desk.openedAt) return json({ lead: shapeLead(current, access) })

      const now = new Date().toISOString()
      desk.openedAt = now
      desk.touches = [
        ...desk.touches.slice(-29),
        {
          at: now,
          status: current.status ?? 'New',
          followUpOn: desk.followUpOn,
          priority: desk.priority,
          owner: desk.owner,
          note: `Read by ${actor.name || actor.email}`,
          ...byline(actor),
        },
      ]
      const row = await writeLead(db, current, { additional_data: withDesk(current.additional_data, desk) })
      if (row) return json({ lead: shapeLead(row, access) })
    }
    return json({ error: 'The enquiry could not be opened.' }, 502)
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
