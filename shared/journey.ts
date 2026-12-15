/**
 * The booked journey that sits beside a lead.
 * Status and desk notes stay on the enquiry. The quote, the people going,
 * the day-by-day, the files, and the balance live here.
 */

export const TRIP_STATUSES = [
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'traveling', label: 'Traveling' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
] as const

export const QUOTE_STATUSES = [
  { id: 'draft', label: 'Draft' },
  { id: 'sent', label: 'Sent' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'declined', label: 'Declined' },
] as const

export const DOCUMENT_KINDS = [
  { id: 'ticket', label: 'Ticket' },
  { id: 'voucher', label: 'Voucher' },
  { id: 'visa', label: 'Visa letter' },
  { id: 'insurance', label: 'Insurance' },
  { id: 'invoice', label: 'Invoice' },
  { id: 'other', label: 'Other' },
] as const

export type TripStatus = (typeof TRIP_STATUSES)[number]['id']
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]['id']
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]['id']
export type PartyRole = 'organizer' | 'traveler'

export type JourneyQuote = {
  title: string
  summary: string
  amount: number | null
  status: QuoteStatus
}

export type JourneyTrip = {
  status: TripStatus
  title: string
  destination: string | null
  start: string | null
  end: string | null
  openedAt: string
  /** The contact this trip is booked under. Required once a trip exists. */
  contactEmail: string
  total: number | null
  paid: number | null
}

export type PartyMember = {
  id: string
  name: string
  email: string | null
  phone: string | null
  role: PartyRole
  meal: string | null
  room: string | null
}

export type JourneyDay = {
  id: string
  title: string
  date: string | null
  detail: string
}

export type JourneyDocument = {
  id: string
  name: string
  kind: DocumentKind
  shared: boolean
  path: string
  uploadedAt: string
}

export type Journey = {
  quote: JourneyQuote | null
  trip: JourneyTrip | null
  party: PartyMember[]
  days: JourneyDay[]
  documents: JourneyDocument[]
}

export type JourneyWrite = {
  quote: JourneyQuote | null
  trip: {
    status: TripStatus
    title: string
    destination: string | null
    start: string | null
    end: string | null
    total: number | null
    paid: number | null
  } | null
  party: PartyMember[]
  days: JourneyDay[]
  shares: { id: string; shared: boolean }[]
}

export type TravelerTrip = {
  id: string
  title: string
  destination: string | null
  start: string | null
  end: string | null
  status: TripStatus | null
  statusLabel: string
  quote: { title: string; summary: string; amount: number | null; status: QuoteStatus } | null
  party: { name: string; role: PartyRole }[]
  days: { title: string; date: string | null; detail: string }[]
  documents: { id: string; name: string; kind: DocumentKind }[]
  total: number | null
  paid: number | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PIPELINE = ['New', 'Contacted', 'Qualifying', 'Quoted', 'Holding', 'Booked', 'Traveling', 'Completed']

export function isUuid(value: string): boolean {
  return UUID.test(value)
}

export function emptyJourney(): Journey {
  return { quote: null, trip: null, party: [], days: [], documents: [] }
}

export function sharedByDefault(kind: DocumentKind): boolean {
  return kind === 'ticket' || kind === 'voucher' || kind === 'invoice'
}

export function readJourney(additional: unknown): Journey {
  const raw = record(record(additional)?.journey)
  if (!raw) return emptyJourney()
  return {
    quote: readQuote(raw.quote),
    trip: readTrip(raw.trip),
    party: list(raw.party, readMember).slice(0, 30),
    days: list(raw.days, readDay).slice(0, 40),
    documents: list(raw.documents, readDocument).slice(0, 40),
  }
}

export function withJourney(additional: unknown, journey: Journey): Record<string, unknown> {
  const base = record(additional) ? { ...record(additional)! } : {}
  base.journey = journey
  return base
}

export function mergeJourney(current: Journey, write: JourneyWrite, now: string): Journey {
  const quote = cleanQuote(write.quote)
  const trip = cleanTrip(write.trip, current.trip, now)
  return {
    quote,
    trip,
    party: write.party.map(cleanMember).filter((member) => member.name).slice(0, 30),
    days: write.days.map(cleanDay).filter((day) => day.title || day.detail).slice(0, 40),
    documents: current.documents.map((document) => {
      const share = write.shares.find((item) => item.id === document.id)
      return share ? { ...document, shared: share.shared } : document
    }),
  }
}

export function openJourney(
  current: Journey,
  seed: {
    contactEmail: string
    title: string
    destination: string | null
    name: string
    phone: string | null
    days: { title: string; detail: string }[]
  },
  now: string,
): Journey | null {
  const contactEmail = normalizeEmail(seed.contactEmail)
  if (!contactEmail.includes('@')) return null
  if (current.trip) return current.trip.contactEmail === contactEmail ? current : null
  const days = current.days.length
    ? current.days
    : seed.days
        .map((day) => cleanDay({ id: crypto.randomUUID(), title: day.title, date: null, detail: day.detail }))
        .filter((day) => day.title || day.detail)
        .slice(0, 40)
  const party = current.party.length
    ? current.party
    : [
        cleanMember({
          id: crypto.randomUUID(),
          name: seed.name,
          email: contactEmail,
          phone: seed.phone,
          role: 'organizer',
          meal: null,
          room: null,
        }),
      ].filter((member) => member.name)
  return {
    ...current,
    trip: {
      status: 'preparing',
      title: clip(seed.title, 160) || 'Trip',
      destination: clip(seed.destination, 120),
      start: null,
      end: null,
      openedAt: now,
      contactEmail,
      total: null,
      paid: null,
    },
    party,
    days,
  }
}

/** Move the lead along the pipeline. Do not pull a lost or completed enquiry backwards. */
export function leadStatusForJourney(current: string, journey: Journey): string {
  if (!journey.trip && !journey.quote) return current
  if (journey.trip?.status === 'cancelled') return current === 'Completed' ? current : 'Cancelled'
  if (journey.trip?.status === 'completed') return 'Completed'
  if (journey.trip?.status === 'traveling') return advance(current, 'Traveling')
  if (journey.trip || journey.quote?.status === 'accepted') return advance(current, 'Booked')
  if (journey.quote?.status === 'sent') return advance(current, 'Quoted')
  return current
}

export function travelerCanSee(email: string, leadEmail: string | null, journey: Journey): boolean {
  const needle = normalizeEmail(email)
  if (!needle) return false
  const named =
    normalizeEmail(leadEmail) === needle || journey.party.some((member) => normalizeEmail(member.email) === needle)
  if (!named) return false
  if (journey.trip) return true
  return journey.quote?.status === 'sent' || journey.quote?.status === 'accepted'
}

export function toTravelerTrip(id: string, journey: Journey): TravelerTrip {
  const quote =
    journey.quote && (journey.quote.status === 'sent' || journey.quote.status === 'accepted')
      ? {
          title: journey.quote.title,
          summary: journey.quote.summary,
          amount: journey.quote.amount,
          status: journey.quote.status,
        }
      : null
  const status = journey.trip?.status ?? null
  return {
    id,
    title: journey.trip?.title || quote?.title || 'Your trip',
    destination: journey.trip?.destination ?? null,
    start: journey.trip?.start ?? null,
    end: journey.trip?.end ?? null,
    status,
    statusLabel: statusLabel(status, quote?.status ?? null),
    quote,
    party: journey.party.map((member) => ({ name: member.name, role: member.role })),
    days: journey.days.map((day) => ({ title: day.title, date: day.date, detail: day.detail })),
    documents: journey.documents
      .filter((document) => document.shared)
      .map((document) => ({ id: document.id, name: document.name, kind: document.kind })),
    total: journey.trip?.total ?? null,
    paid: journey.trip?.paid ?? null,
  }
}

export function applyProfile(journey: Journey, email: string, phone: string | null, meal: string | null): Journey {
  const needle = normalizeEmail(email)
  return {
    ...journey,
    party: journey.party.map((member) =>
      normalizeEmail(member.email) === needle ? { ...member, phone: phone ?? member.phone, meal: meal ?? member.meal } : member,
    ),
  }
}

export function normalizeEmail(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase()
}

function statusLabel(status: TripStatus | null, quote: QuoteStatus | null): string {
  if (status === 'preparing') return 'The desk is preparing this trip'
  if (status === 'ready') return 'Your documents are ready'
  if (status === 'traveling') return 'You are away'
  if (status === 'completed') return 'You are home'
  if (status === 'cancelled') return 'This trip was cancelled'
  if (quote === 'sent') return 'A plan is waiting for you'
  if (quote === 'accepted') return 'The plan is confirmed'
  return 'Your trip'
}

function advance(current: string, target: string): string {
  if (current === 'Lost' || current === 'Cancelled' || current === 'Completed') return current
  const from = PIPELINE.indexOf(current)
  const to = PIPELINE.indexOf(target)
  if (from === -1 || to === -1) return target
  return to >= from ? target : current
}

function cleanQuote(value: JourneyQuote | null): JourneyQuote | null {
  if (!value) return null
  const title = clip(value.title, 160) ?? ''
  const summary = clip(value.summary, 4000) ?? ''
  const amount = money(value.amount)
  const status = isQuoteStatus(value.status) ? value.status : 'draft'
  if (!title && !summary && amount === null && status === 'draft') return null
  return { title: title || 'Quote', summary, amount, status }
}

function cleanTrip(value: JourneyWrite['trip'], current: JourneyTrip | null, now: string): JourneyTrip | null {
  if (!current) return null
  if (!value) return current
  return {
    status: isTripStatus(value.status) ? value.status : current.status,
    title: clip(value.title, 160) || current.title,
    destination: clip(value.destination, 120),
    start: dateOrNull(value.start),
    end: dateOrNull(value.end),
    openedAt: current.openedAt || now,
    contactEmail: current.contactEmail,
    total: money(value.total),
    paid: money(value.paid),
  }
}

function cleanMember(value: PartyMember): PartyMember {
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    name: clip(value.name, 120) ?? '',
    email: emailOrNull(value.email),
    phone: clip(value.phone, 40),
    role: value.role === 'organizer' ? 'organizer' : 'traveler',
    meal: clip(value.meal, 80),
    room: clip(value.room, 80),
  }
}

function cleanDay(value: JourneyDay): JourneyDay {
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    title: clip(value.title, 160) ?? '',
    date: dateOrNull(value.date),
    detail: clip(value.detail, 2000) ?? '',
  }
}

function readQuote(value: unknown): JourneyQuote | null {
  const raw = record(value)
  if (!raw) return null
  return cleanQuote({
    title: text(raw.title) ?? '',
    summary: text(raw.summary) ?? '',
    amount: money(raw.amount),
    status: isQuoteStatus(text(raw.status) ?? '') ? (text(raw.status) as QuoteStatus) : 'draft',
  })
}

function readTrip(value: unknown): JourneyTrip | null {
  const raw = record(value)
  if (!raw) return null
  const contactEmail = emailOrNull(text(raw.contactEmail))
  if (!contactEmail) return null
  const opened = text(raw.openedAt) ?? new Date(0).toISOString()
  return cleanTrip(
    {
      status: isTripStatus(text(raw.status) ?? '') ? (text(raw.status) as TripStatus) : 'preparing',
      title: text(raw.title) ?? '',
      destination: text(raw.destination),
      start: text(raw.start),
      end: text(raw.end),
      total: money(raw.total),
      paid: money(raw.paid),
    },
    {
      status: 'preparing',
      title: 'Trip',
      destination: null,
      start: null,
      end: null,
      openedAt: opened,
      contactEmail,
      total: null,
      paid: null,
    },
    opened,
  )
}

function readMember(value: unknown): PartyMember[] {
  const raw = record(value)
  if (!raw) return []
  const member = cleanMember({
    id: text(raw.id) ?? '',
    name: text(raw.name) ?? '',
    email: text(raw.email),
    phone: text(raw.phone),
    role: text(raw.role) === 'organizer' ? 'organizer' : 'traveler',
    meal: text(raw.meal),
    room: text(raw.room),
  })
  return member.name ? [member] : []
}

function readDay(value: unknown): JourneyDay[] {
  const day = cleanDay({
    id: text(record(value)?.id) ?? '',
    title: text(record(value)?.title) ?? '',
    date: text(record(value)?.date),
    detail: text(record(value)?.detail) ?? '',
  })
  return day.title || day.detail ? [day] : []
}

function readDocument(value: unknown): JourneyDocument[] {
  const raw = record(value)
  if (!raw) return []
  const id = text(raw.id)
  const path = text(raw.path)
  const name = text(raw.name)
  const kind = text(raw.kind)
  if (!id || !isUuid(id) || !path || path.includes('..') || !name || !isDocumentKind(kind ?? '')) return []
  return [
    {
      id,
      name: clip(name, 180) ?? 'Document',
      kind: kind as DocumentKind,
      shared: raw.shared === true,
      path,
      uploadedAt: text(raw.uploadedAt) ?? new Date(0).toISOString(),
    },
  ]
}

function isTripStatus(value: string): value is TripStatus {
  return TRIP_STATUSES.some((item) => item.id === value)
}

function isQuoteStatus(value: string): value is QuoteStatus {
  return QUOTE_STATUSES.some((item) => item.id === value)
}

function isDocumentKind(value: string): value is DocumentKind {
  return DOCUMENT_KINDS.some((item) => item.id === value)
}

export function isDocumentKindId(value: string): value is DocumentKind {
  return isDocumentKind(value)
}

function list<T>(value: unknown, read: (item: unknown) => T[]): T[] {
  if (!Array.isArray(value)) return []
  return value.flatMap(read)
}

function record(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

function text(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function clip(value: string | null | undefined, max: number): string | null {
  const trimmed = text(value)
  if (!trimmed) return null
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

function dateOrNull(value: string | null | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  return value
}

function money(value: unknown): number | null {
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value)
    return money(parsed)
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  const rounded = Math.round(value)
  if (rounded < 0 || rounded > 100_000_000) return null
  return rounded
}

function emailOrNull(value: string | null): string | null {
  const email = clip(value, 180)
  if (!email || !email.includes('@')) return null
  return email.toLowerCase()
}
