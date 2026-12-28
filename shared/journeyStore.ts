/** Loads and saves one trip. Every save checks that nobody else saved in between, so no change is lost. */

import { CLIENT_ID, LEAD_SELECT, type LeadRow, isStage, ownedBy, readDesk, shapeLead, withDesk } from './crm'
import { json, select, update, type Service } from './db'
import type { DeskActor } from './deskAccount'
import { deskNext } from './itinerary'
import { leadStatusForJourney, normalizeEmail, readJourney, travelerPhase, withJourney, type Journey } from './journey'

export const LIVE = { client_id: `eq.${CLIENT_ID}`, deleted_at: 'is.null' } as const

export function isAdmin(actor: DeskActor): boolean {
  return actor.role === 'admin'
}

/** Admins see every record. Everyone else sees their own and the ones nobody has taken yet. */
export function maySee(row: Pick<LeadRow, 'additional_data'>, actor: DeskActor): boolean {
  if (isAdmin(actor)) return true
  const desk = readDesk(row.additional_data)
  return !desk.owner || ownedBy(desk, actor.person)
}

/** The refusal to send when a record belongs to a colleague. Null when it may be opened. */
export function refuseOthers(row: LeadRow, actor: DeskActor): Response | null {
  return maySee(row, actor) ? null : json({ error: 'This is assigned to someone else on the team. Ask an admin if you need it.', code: 'not_yours' }, 403)
}

/** Every address a record is about: who asked, and who the trip is for. */
export function emailsOn(row: LeadRow): string[] {
  return [normalizeEmail(row.email), normalizeEmail(readJourney(row.additional_data).trip?.contactEmail)].filter((email) => email.includes('@'))
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}

export async function contactRows(db: Service, email: string): Promise<LeadRow[]> {
  const rows = await select<LeadRow>(db, 'leads', { ...LIVE, email: `ilike.${escapeLike(email)}`, select: LEAD_SELECT, order: 'updated_at.desc', limit: '100' })
  return rows.filter((row) => normalizeEmail(row.email) === email)
}

/** A customer's own details and files follow their records: closed when all of those belong to colleagues. */
export async function maySeeContact(db: Service, email: string, actor: DeskActor): Promise<boolean> {
  if (isAdmin(actor)) return true
  const [asked, booked] = await Promise.all([
    contactRows(db, email),
    select<LeadRow>(db, 'leads', { ...LIVE, 'additional_data->journey->trip->>contactEmail': `eq.${email}`, select: LEAD_SELECT, limit: '100' }),
  ])
  const rows = [...asked, ...booked]
  return rows.length === 0 || rows.some((row) => maySee(row, actor))
}

/** What goes in a record's history to say who did something. */
export function byline(actor: DeskActor | null | undefined): { by: string | null; byEmail: string | null } {
  return { by: actor ? actor.name || actor.email : null, byEmail: actor?.email ?? null }
}

export async function findLead(db: Service, id: string): Promise<LeadRow | null> {
  const rows = await select<LeadRow>(db, 'leads', { ...LIVE, id: `eq.${id}`, select: LEAD_SELECT })
  return rows[0] ?? null
}

/** Null when someone else saved first. */
export async function writeLead(db: Service, current: LeadRow, patch: Record<string, unknown>): Promise<LeadRow | null> {
  const rows = await update<LeadRow>(
    db,
    'leads',
    { client_id: `eq.${CLIENT_ID}`, id: `eq.${current.id}`, updated_at: `eq.${current.updated_at}`, select: LEAD_SELECT },
    { ...patch, updated_at: new Date().toISOString() },
  )
  return rows[0] ?? null
}

/** Saves the trip, moves the stage along, and adds a line to the record's history. */
export async function saveJourney(
  db: Service,
  current: LeadRow,
  journey: Journey,
  note: string,
  extra: Record<string, unknown> = {},
  /** Left out when the customer did it. */
  actor?: DeskActor,
): Promise<{ row: LeadRow; journey: Journey } | null> {
  const status = leadStatusForJourney(current.status ?? 'New', journey)
  const nextStatus = isStage(status) ? status : (current.status ?? 'New')
  const desk = readDesk(current.additional_data)
  desk.touches = [
    ...desk.touches.slice(-29),
    { at: new Date().toISOString(), status: nextStatus, followUpOn: desk.followUpOn, priority: desk.priority, owner: desk.owner, note, ...byline(actor) },
  ]
  const clean = readJourney(withJourney(current.additional_data, journey))
  const row = await writeLead(db, current, {
    ...extra,
    status: nextStatus,
    additional_data: withDesk(withJourney(current.additional_data, clean), desk),
  })
  return row ? { row, journey: readJourney(row.additional_data) } : null
}

type Change<T> = { journey: Journey; note: string; extra?: Record<string, unknown> } & T
export type Changed<T> = { row: LeadRow; journey: Journey; change: Change<T> }

export const CONFLICT = 'Someone else updated this trip. Refresh to load the latest version before saving.'

export function conflict(message = CONFLICT): Response {
  return json({ error: message, code: 'conflict' }, 409)
}

/**
 * Applies a change to the newest version of the trip. If another save lands first the change is applied again
 * to that version, so quick actions from two people both count.
 */
export async function changeJourney<T = unknown>(
  db: Service,
  id: string,
  missing: string,
  apply: (row: LeadRow, journey: Journey) => Change<T> | { error: string; status?: number } | Promise<Change<T> | { error: string; status?: number }>,
  /** The team member doing it. They can only change records they may see. */
  actor?: DeskActor,
): Promise<Changed<T> | Response> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await findLead(db, id)
    if (!current) return json({ error: missing }, 404)
    const refused = actor ? refuseOthers(current, actor) : null
    if (refused) return refused
    const change = await apply(current, readJourney(current.additional_data))
    if ('error' in change) return json({ error: change.error }, change.status ?? 400)
    const saved = await saveJourney(db, current, change.journey, change.note, change.extra, actor)
    if (saved) return { ...saved, change }
  }
  return conflict()
}

/** What the CRM trip page gets. Agents never receive the total, what was paid, or the payments. */
export function tripPayload(row: LeadRow, journey: Journey, actor: DeskActor) {
  const finance = isAdmin(actor)
  const visible: Journey = finance
    ? journey
    : { ...journey, payments: [], trip: journey.trip ? { ...journey.trip, total: null, paid: null } : null }
  return { lead: shapeLead(row, { finance }), journey: visible, phase: travelerPhase(journey), next: deskNext(journey) }
}
