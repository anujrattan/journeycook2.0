/** Travel-desk stages and the shape of a JourneyCook lead. Shared by the Pages function and the desk. */

import { readJourney } from './journey'

export const STAGES = [
  { id: 'New', hint: 'Just arrived. Nobody has written back yet.' },
  { id: 'Contacted', hint: 'Someone on the team has been in touch.' },
  { id: 'Qualifying', hint: 'Dates, party size and budget are still being pinned down.' },
  { id: 'Quoted', hint: 'An itinerary and a price have been sent.' },
  { id: 'Holding', hint: 'Hotels or seats are on option, waiting on a payment.' },
  { id: 'Booked', hint: 'The trip is confirmed.' },
  { id: 'Traveling', hint: 'They are on the journey.' },
  { id: 'Completed', hint: 'They are home.' },
  { id: 'Lost', hint: 'They did not book.' },
  { id: 'Cancelled', hint: 'A booking was cancelled.' },
] as const

export type StageId = (typeof STAGES)[number]['id']

export const PRIORITIES = [
  { id: 'routine', label: 'Routine' },
  { id: 'soon', label: 'Soon' },
  { id: 'urgent', label: 'Urgent' },
] as const

export type PriorityId = (typeof PRIORITIES)[number]['id']

export const CLOSED_STAGES: readonly StageId[] = ['Completed', 'Lost', 'Cancelled']

/** Still an enquiry. Quoted and everything after it is a booking. */
export const ENQUIRY_STAGES: readonly StageId[] = ['New', 'Contacted', 'Qualifying']

export function isEnquiryStage(status: string): boolean {
  return (ENQUIRY_STAGES as readonly string[]).includes(status)
}

export const CLIENT_ID = 'journeycook'

export type Touch = {
  at: string
  status: string
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
  note: string | null
}

export type DeskState = {
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
  /** Set the first time someone opens the enquiry. Until then the queue shows New. */
  openedAt: string | null
  /** Optional reason recorded when moved to Lost or Cancelled. */
  outcomeReason: string | null
  touches: Touch[]
}

export type TripBrief = {
  title: string | null
  destination: string | null
  month: string | null
  party: string | null
  budget: string | null
  offer: string | null
  groupType: string | null
  ask: string | null
}

export type LeadBooking = {
  contactEmail: string
  title: string
  status: string
  destination: string | null
  start: string | null
  end: string | null
  total: number | null
  paid: number | null
  quoteAmount: number | null
  dmcAmount: number | null
  quoteStatus: string | null
}

export type CrmLead = {
  id: string
  firstName: string
  lastName: string
  email: string | null
  phone: string | null
  whatsappSame: boolean
  message: string | null
  company: string | null
  status: string
  notes: string | null
  createdAt: string
  updatedAt: string
  trip: TripBrief
  desk: DeskState
  /** Set once a trip has been opened and assigned to a contact. */
  booking: LeadBooking | null
  /** The trip's message thread with the traveler, summarised for the desk inbox. */
  inbox: LeadInbox | null
}

export type LeadInbox = {
  count: number
  lastAt: string
  lastSender: 'traveler' | 'desk'
  lastName: string
  lastText: string
  /** Traveler messages newer than the desk's last reply and the last time the thread was read. */
  unread: number
  readAt: string | null
}

export type LeadRow = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  message: string | null
  service_need: string | null
  whatsapp_same: boolean | null
  company: string | null
  company_name: string | null
  notes: string | null
  status: string | null
  additional_data: unknown
  created_at: string
  updated_at: string
}

const STAGE_IDS = new Set<string>(STAGES.map((stage) => stage.id))
const PRIORITY_IDS = new Set<string>(PRIORITIES.map((item) => item.id))

export function isStage(value: string): value is StageId {
  return STAGE_IDS.has(value)
}

export function isPriority(value: string): value is PriorityId {
  return PRIORITY_IDS.has(value)
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function emptyDesk(): DeskState {
  return { followUpOn: null, priority: 'routine', owner: null, openedAt: null, outcomeReason: null, touches: [] }
}

export function readDesk(additional: unknown): DeskState {
  const desk = record(record(additional)?.desk)
  if (!desk) return emptyDesk()

  const priority = text(desk.priority)
  const touches = Array.isArray(desk.touches) ? desk.touches.flatMap(readTouch) : []

  return {
    followUpOn: dateOrNull(text(desk.followUpOn)),
    priority: priority && isPriority(priority) ? priority : 'routine',
    owner: text(desk.owner),
    openedAt: instantOrNull(text(desk.openedAt)),
    outcomeReason: text(desk.outcomeReason),
    touches,
  }
}

function readTouch(value: unknown): Touch[] {
  const touch = record(value)
  if (!touch) return []
  const at = text(touch.at)
  const status = text(touch.status)
  if (!at || !status) return []
  const priority = text(touch.priority)
  return [
    {
      at,
      status,
      followUpOn: dateOrNull(text(touch.followUpOn)),
      priority: priority && isPriority(priority) ? priority : 'routine',
      owner: text(touch.owner),
      note: text(touch.note),
    },
  ]
}

export function dateOrNull(value: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  return value
}

function instantOrNull(value: string | null): string | null {
  if (!value || Number.isNaN(Date.parse(value))) return null
  return value
}

export function withDesk(additional: unknown, desk: DeskState): Record<string, unknown> {
  const base = record(additional) ? { ...record(additional)! } : {}
  base.desk = {
    followUpOn: desk.followUpOn,
    priority: desk.priority,
    owner: desk.owner,
    openedAt: desk.openedAt,
    outcomeReason: desk.outcomeReason,
    touches: desk.touches.slice(-30),
  }
  return base
}

export type TripBriefPatch = {
  title?: string | null
  destination?: string | null
  month?: string | null
  party?: string | null
  budget?: string | null
  offer?: string | null
  groupType?: string | null
}

/** Merge editable trip brief fields into additional_data without disturbing desk/journey keys. */
export function withTripBrief(additional: unknown, patch: TripBriefPatch): Record<string, unknown> {
  const base = record(additional) ? { ...record(additional)! } : {}
  if (patch.title !== undefined) base.package_title = text(patch.title)
  if (patch.destination !== undefined) base.destination = text(patch.destination)
  if (patch.month !== undefined) base.preferred_month = text(patch.month)
  if (patch.party !== undefined) {
    base.travelers = text(patch.party)
    if ('group_size' in base) base.group_size = text(patch.party)
  }
  if (patch.budget !== undefined) base.budget_per_head = text(patch.budget)
  if (patch.offer !== undefined) base.offer_title = text(patch.offer)
  if (patch.groupType !== undefined) base.group_type = text(patch.groupType)
  return base
}

export function shapeLead(row: LeadRow): CrmLead {
  const extra = record(row.additional_data)
  const company = text(row.company) ?? text(row.company_name)
  const party = text(extra?.travelers) ?? text(extra?.group_size)

  return {
    id: row.id,
    firstName: text(row.first_name) ?? '',
    lastName: text(row.last_name) ?? '',
    email: text(row.email),
    phone: text(row.phone),
    whatsappSame: row.whatsapp_same === true,
    message: text(row.message),
    company,
    status: text(row.status) ?? 'New',
    notes: text(row.notes),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    trip: {
      title: text(extra?.package_title) ?? text(extra?.destination),
      destination: text(extra?.destination),
      month: text(extra?.preferred_month),
      party,
      budget: text(extra?.budget_per_head),
      offer: text(extra?.offer_title),
      groupType: text(extra?.group_type),
      ask: text(row.service_need),
    },
    desk: readDesk(row.additional_data),
    booking: readBooking(row.additional_data),
    inbox: readInbox(row.additional_data),
  }
}

/** When the desk last read the trip's messages. Kept apart from the desk state so a read is never an edit. */
export function inboxReadAt(additional: unknown): string | null {
  return instantOrNull(text(record(record(additional)?.inbox)?.readAt))
}

export function withInboxRead(additional: unknown, readAt: string): Record<string, unknown> {
  const base = record(additional) ? { ...record(additional)! } : {}
  base.inbox = { readAt }
  return base
}

export function readInbox(additional: unknown): LeadInbox | null {
  const messages = readJourney(additional).messages
  const last = messages.at(-1)
  if (!last) return null
  const readAt = inboxReadAt(additional)
  const lastDesk = messages.findLast((message) => message.sender === 'desk')?.at ?? null
  const since = [readAt, lastDesk].filter((value): value is string => value !== null).sort().at(-1) ?? null
  const unread = messages.filter((message) => message.sender === 'traveler' && (since === null || message.at > since)).length
  return {
    count: messages.length,
    lastAt: last.at,
    lastSender: last.sender,
    lastName: last.senderName,
    lastText: last.text.length > 180 ? `${last.text.slice(0, 177)}…` : last.text,
    unread,
    readAt,
  }
}

function readBooking(additional: unknown): LeadBooking | null {
  const journey = readJourney(additional)
  const trip = journey.trip
  if (!trip) return null
  const quote = journey.quote
  return {
    contactEmail: trip.contactEmail,
    title: trip.title,
    status: trip.status,
    destination: trip.destination,
    start: trip.start,
    end: trip.end,
    total: trip.total,
    paid: trip.paid,
    quoteAmount: quote?.amount ?? null,
    dmcAmount: quote?.dmcAmount ?? null,
    quoteStatus: quote?.status ?? null,
  }
}

export function stageHint(status: string): string | null {
  return STAGES.find((stage) => stage.id === status)?.hint ?? null
}
