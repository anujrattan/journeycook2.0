/**
 * Putting records away.
 * GET lists deleted records (admins). POST archives, unarchives, deletes or restores one.
 * Deleting only hides a record. It stays in the database and an admin can bring it back.
 */

import { LEAD_SELECT, type LeadRow, readDesk, shapeLead, withDesk, CLIENT_ID } from '../../../shared/crm'
import { json, NOT_READY, readBody, select, selectAll, service, UNREACHABLE, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { isUuid, readJourney } from '../../../shared/journey'
import { byline, conflict, isAdmin, refuseOthers, writeLead } from '../../../shared/journeyStore'

const NOTES = { archive: 'Archived', unarchive: 'Moved back from the archive', delete: 'Deleted', restore: 'Restored' } as const
type Action = keyof typeof NOTES

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (!isAdmin(actor)) return json({ error: 'Only an admin can see deleted records.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  try {
    const rows = await selectAll<LeadRow>(db, 'leads', { client_id: `eq.${CLIENT_ID}`, deleted_at: 'not.is.null', select: LEAD_SELECT, order: 'deleted_at.desc' })
    return json({ leads: rows.map((row) => shapeLead(row, { finance: true })) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const body = await readBody(context.request)
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  const action = typeof body?.action === 'string' && body.action in NOTES ? (body.action as Action) : null
  if (!isUuid(id) || !action) return json({ error: 'Choose a record first.' }, 400)
  const admin = isAdmin(actor)
  if ((action === 'delete' || action === 'restore') && !admin) return json({ error: 'Only an admin can delete or restore records.' }, 403)

  try {
    const rows = await select<LeadRow>(db, 'leads', { id: `eq.${id}`, client_id: `eq.${CLIENT_ID}`, select: LEAD_SELECT })
    const current = rows[0]
    if (!current || (current.deleted_at && action !== 'restore')) return json({ error: 'That record no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused

    if (action === 'delete') {
      const journey = readJourney(current.additional_data)
      if (journey.payments.length > 0 || (journey.trip?.paid ?? 0) > 0) {
        return json({ error: 'This trip has payments, so it cannot be deleted. Cancel or archive it instead.' }, 409)
      }
      const [invoices, requests] = await Promise.all([
        select(db, 'invoices', { lead_id: `eq.${id}`, status: 'neq.draft', select: 'id', limit: '1' }),
        select(db, 'payment_requests', { lead_id: `eq.${id}`, status: 'in.(reported,confirmed)', select: 'id', limit: '1' }),
      ])
      if (invoices.length > 0) return json({ error: 'This trip has invoices, so it cannot be deleted. Cancel or archive it instead.' }, 409)
      if (requests.length > 0) return json({ error: 'A payment on this trip is waiting to be confirmed. Settle that first.' }, 409)
    }

    const now = new Date().toISOString()
    const who = actor.name || actor.email
    const patch: Record<Action, Record<string, unknown>> = {
      archive: { archived_at: now, archived_by: who },
      unarchive: { archived_at: null, archived_by: null },
      delete: { deleted_at: now, deleted_by: who },
      restore: { deleted_at: null, deleted_by: null, archived_at: null, archived_by: null },
    }
    const desk = readDesk(current.additional_data)
    desk.touches = [
      ...desk.touches.slice(-29),
      { at: now, status: current.status ?? 'New', followUpOn: desk.followUpOn, priority: desk.priority, owner: desk.owner, note: `${NOTES[action]} by ${who}`, ...byline(actor) },
    ]
    const row = await writeLead(db, current, { ...patch[action], additional_data: withDesk(current.additional_data, desk) })
    if (!row) return conflict('Someone else updated this record. Refresh and try again.')
    return json({ lead: shapeLead(row, { finance: admin }) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
