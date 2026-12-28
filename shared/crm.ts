/** Travel-desk stages and the shape of a JourneyCook lead. Shared by the Pages function and the desk. */

import { paidTotal } from './finance'
import { readJourney } from './journey'
import type { DeskRules } from './settings'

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

/** The columns every lead query asks for. */
export const LEAD_SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,source,company,company_name,notes,status,additional_data,created_at,updated_at,deleted_at,deleted_by,archived_at,archived_by'

/** Where a website visitor came from before they sent an enquiry. */
export type LeadOrigin = {
  source: string | null
  medium: string | null
  campaign: string | null
  term: string | null
  content: string | null
  referrer: string | null
  landing: string | null
}

export type Touch = {
  at: string
  status: string
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
  note: string | null
  /** Who on the team did it. Null for customers and for history written before this was kept. */
  by: string | null
  byEmail: string | null
}

export type DeskState = {
  followUpOn: string | null
  priority: PriorityId
  /** The assignee's name as the CRM shows it. */
  owner: string | null
  /** The assignee's login. This decides who may open the record, because a name can change. */
  ownerEmail: string | null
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
  /** Only when the form or the team said it. Read it with leadType(). */
  type: LeadType | null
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
  /** False for team members. Then the total and what was paid are left out. */
  finance: boolean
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
  /** True when the customer sent it from the website, rather than the team typing it in. */
  fromWebsite: boolean
  origin: LeadOrigin | null
  archivedAt: string | null
  deletedAt: string | null
  deletedBy: string | null
  /** Something is still owed, so the record is not put away on its own. */
  unsettled: boolean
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
  source?: string | null
  company: string | null
  company_name: string | null
  notes: string | null
  status: string | null
  additional_data: unknown
  created_at: string
  updated_at: string
  deleted_at?: string | null
  deleted_by?: string | null
  archived_at?: string | null
  archived_by?: string | null
}

/** What a group enquiry is for. The website form and the CRM offer the same list. */
export const GROUP_KINDS = ['Incentive or reward trip', 'Company offsite or conference', 'Wedding or celebration', 'Club, association or family group'] as const

/** How a customer the team typed in first heard of the agency. */
export const FOUND_VIA = ['Phone call', 'WhatsApp', 'Walk-in', 'Referral', 'Repeat customer', 'Google', 'Instagram', 'Facebook', 'Travel agent', 'Other'] as const

export const LEAD_TYPES = [
  { id: 'individual', label: 'Individual', hint: 'One person, a couple or a family' },
  { id: 'group', label: 'Group', hint: 'Their own group, ten people or more' },
  { id: 'tour', label: 'Group tour', hint: 'Wants to join one of our group departures' },
] as const
export type LeadType = (typeof LEAD_TYPES)[number]['id']

export function isLeadType(value: unknown): value is LeadType {
  return LEAD_TYPES.some((type) => type.id === value)
}

const GROUP_FROM = 10

/** What the form or the team said. Older records are read from what was asked and how many are going. */
const CODE_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/** A short number for a record, so two people with the same name are told apart. It is made from the record's id and never changes. */
export function leadCode({ id }: Pick<CrmLead, 'id'>): string {
  let value = parseInt(id.replace(/-/g, '').slice(0, 12), 16)
  let code = ''
  for (let at = 0; at < 6; at++) {
    code += CODE_LETTERS[value % CODE_LETTERS.length]
    value = Math.floor(value / CODE_LETTERS.length)
  }
  return `ENQ-${code}`
}

export function leadType({ trip }: Pick<CrmLead, 'trip'>): LeadType {
  if (trip.type) return trip.type
  if (trip.groupType || trip.ask === 'Group travel enquiry') return 'group'
  return Number(trip.party?.match(/\d+/)?.[0] ?? 0) >= GROUP_FROM ? 'group' : 'individual'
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
  return { followUpOn: null, priority: 'routine', owner: null, ownerEmail: null, openedAt: null, outcomeReason: null, touches: [] }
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
    ownerEmail: text(desk.owner) ? text(desk.ownerEmail) : null,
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
      by: text(touch.by),
      byEmail: text(touch.byEmail),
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
    ownerEmail: desk.owner ? desk.ownerEmail : null,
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
  type?: LeadType
  /** How a customer the team typed in heard of us. */
  foundVia?: string | null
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
  if (patch.type !== undefined) base.lead_type = patch.type
  if (patch.foundVia !== undefined) base.origin = text(patch.foundVia) ? { source: text(patch.foundVia) } : null
  return base
}

/** The history lines the Finance page writes. They name amounts, so only admins see them. */
const MONEY_NOTE = /^(Payment|Refund) of .+ recorded by /

/** Team members never get totals or payments. Pass `finance: true` only for an admin. */
export function shapeLead(row: LeadRow, access: { finance: boolean }): CrmLead {
  const extra = record(row.additional_data)
  const desk = readDesk(row.additional_data)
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
      type: isLeadType(extra?.lead_type) ? extra.lead_type : null,
    },
    desk: access.finance ? desk : { ...desk, touches: desk.touches.filter((touch) => !MONEY_NOTE.test(touch.note ?? '')) },
    booking: readBooking(row.additional_data, access.finance),
    inbox: readInbox(row.additional_data),
    fromWebsite: !(row.source ?? '').startsWith('crm_'),
    origin: readOrigin(extra?.origin),
    archivedAt: row.archived_at ?? null,
    deletedAt: row.deleted_at ?? null,
    deletedBy: row.deleted_by ?? null,
    unsettled: isUnsettled(row.additional_data),
  }
}

export function readOrigin(value: unknown): LeadOrigin | null {
  const from = record(value)
  if (!from) return null
  const field = (key: string, max: number) => text(from[key])?.slice(0, max) ?? null
  const origin: LeadOrigin = {
    source: field('source', 80),
    medium: field('medium', 80),
    campaign: field('campaign', 120),
    term: field('term', 120),
    content: field('content', 120),
    referrer: field('referrer', 120),
    landing: field('landing', 200),
  }
  return Object.values(origin).some(Boolean) ? origin : null
}

function isUnsettled(additional: unknown): boolean {
  const journey = readJourney(additional)
  if (!journey.trip) return false
  const total = journey.trip.total ?? (journey.quote?.status === 'accepted' ? journey.quote.amount : null)
  const paid = journey.payments.length > 0 ? paidTotal(journey.payments) : (journey.trip.paid ?? 0)
  return total !== null && paid < total
}

const DAY = 86_400_000

/** Why a record is out of the everyday lists: put away by someone, or quiet for long enough. */
export function archiveReason(lead: CrmLead, rules: DeskRules, now = Date.now()): 'hand' | 'rule' | null {
  if (lead.archivedAt) return 'hand'
  if (!rules.archiveOn) return null
  const quiet = (now - Date.parse(lead.updatedAt)) / DAY
  if (lead.status === 'Lost' || lead.status === 'Cancelled') return quiet >= rules.archiveLostDays ? 'rule' : null
  if (lead.status === 'Completed') {
    const home = lead.booking?.end ? (now - Date.parse(lead.booking.end)) / DAY : quiet
    return !lead.unsettled && Math.min(quiet, home) >= rules.archiveCompletedDays ? 'rule' : null
  }
  if (!isEnquiryStage(lead.status) || quiet < rules.archiveQuietDays) return null
  const planned = lead.desk.followUpOn && Date.parse(lead.desk.followUpOn) >= now - DAY
  return planned ? null : 'rule'
}

/** How a new website enquiry stands against the promised reply time. */
export function replyClock(lead: CrmLead, rules: DeskRules, now = Date.now()): { state: 'soon' | 'late'; dueAt: string } | null {
  if (lead.status !== 'New' || !lead.fromWebsite || lead.archivedAt) return null
  const arrived = Date.parse(lead.createdAt)
  const due = arrived + rules.replyHours * 3_600_000
  const dueAt = new Date(due).toISOString()
  if (now >= due) return { state: 'late', dueAt }
  return now >= arrived + rules.warnHours * 3_600_000 ? { state: 'soon', dueAt } : null
}

type Person = { name: string; email: string }

/** Records assigned before logins were kept have only a name, so those are matched by it. */
export function ownedBy(desk: Pick<DeskState, 'owner' | 'ownerEmail'>, person: Person): boolean {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  if (!desk.owner) return false
  if (desk.ownerEmail) return same(desk.ownerEmail, person.email)
  return same(desk.owner, person.name) || same(desk.owner, person.email)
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

function readBooking(additional: unknown, finance: boolean): LeadBooking | null {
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
    total: finance ? trip.total : null,
    paid: finance ? trip.paid : null,
    quoteAmount: quote?.amount ?? null,
    dmcAmount: quote?.dmcAmount ?? null,
    quoteStatus: quote?.status ?? null,
    finance,
  }
}

export function stageHint(status: string): string | null {
  return STAGES.find((stage) => stage.id === status)?.hint ?? null
}
