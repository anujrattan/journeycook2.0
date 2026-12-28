/**
 * What customers did on their trips. Everyone sees the trips assigned to them.
 * Trips assigned to nobody go to admins, and so does anything about money.
 * GET ?scope=all shows an admin every trip. POST marks entries as read.
 */

import { CLIENT_ID, ownedBy, readDesk, type LeadRow } from '../../../shared/crm'
import { insert, json, NOT_READY, readBody, select, service, UNREACHABLE, type Env, type Service } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse, type DeskActor } from '../../../shared/deskAccount'
import type { ActivityEvent, EventKind, EventRow } from '../../../shared/events'
import { isUuid, readJourney } from '../../../shared/journey'
import { isAdmin, LIVE } from '../../../shared/journeyStore'

const DAYS = 60
const LIMIT = '300'

async function eventsFor(db: Service, actor: DeskActor, everyone: boolean): Promise<ActivityEvent[]> {
  const admin = isAdmin(actor)
  const query: Record<string, string> = {
    client_id: `eq.${CLIENT_ID}`,
    created_at: `gte.${new Date(Date.now() - DAYS * 86_400_000).toISOString()}`,
    order: 'created_at.desc',
    limit: LIMIT,
  }
  if (!admin) query.admin_only = 'is.false'
  const events = await select<EventRow>(db, 'crm_events', query)
  if (events.length === 0) return []

  const leadIds = [...new Set(events.map((event) => event.lead_id))]
  const reads = select<{ event_id: string }>(db, 'crm_event_reads', { email: `eq.${actor.email}`, select: 'event_id', order: 'read_at.desc', limit: '1000' })
  const leads = new Map<string, LeadRow>()
  // A long list of ids has to fit in a web address, so ask in parts.
  for (let at = 0; at < leadIds.length; at += 80) {
    const rows = await select<LeadRow>(db, 'leads', {
      ...LIVE,
      id: `in.(${leadIds.slice(at, at + 80).join(',')})`,
      select: 'id,first_name,last_name,email,additional_data',
    })
    rows.forEach((row) => leads.set(row.id, row))
  }
  const read = new Set((await reads).map((row) => row.event_id))

  return events.flatMap((event) => {
    const lead = leads.get(event.lead_id)
    if (!lead) return []
    const desk = readDesk(lead.additional_data)
    const { owner } = desk
    const mine = ownedBy(desk, actor.person) || (admin && (!owner || event.admin_only))
    if (!mine && !(admin && everyone)) return []
    return [
      {
        id: event.id,
        leadId: event.lead_id,
        kind: event.kind as EventKind,
        title: event.title,
        detail: event.detail,
        actor: event.actor,
        at: event.created_at,
        read: read.has(event.id),
        customer: `${lead.first_name ?? ''} ${lead.last_name ?? ''}`.trim() || lead.email || 'Customer',
        trip: readJourney(lead.additional_data).trip?.title ?? 'Trip',
        owner,
        adminOnly: event.admin_only,
      },
    ]
  })
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  try {
    const everyone = new URL(context.request.url).searchParams.get('scope') === 'all'
    const [events, waiting] = await Promise.all([
      eventsFor(db, actor, everyone),
      isAdmin(actor)
        ? select<{ id: string }>(db, 'payment_requests', { client_id: `eq.${CLIENT_ID}`, status: 'eq.reported', select: 'id' })
        : Promise.resolve([]),
    ])
    return json({ events, paymentsWaiting: waiting.length })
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
  const asked = Array.isArray(body?.ids) ? body.ids.filter((id): id is string => typeof id === 'string' && isUuid(id)) : []
  if (asked.length === 0) return json({ error: 'Choose what to mark as read.' }, 400)
  try {
    // Only what this person can see can be marked.
    const visible = new Set((await eventsFor(db, actor, true)).map((event) => event.id))
    const rows = asked.filter((id) => visible.has(id)).map((id) => ({ event_id: id, email: actor.email }))
    if (rows.length > 0) await insert(db, 'crm_event_reads', rows, { on_conflict: 'event_id,email' }, 'resolution=ignore-duplicates,return=minimal')
    return json({ ok: true })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
