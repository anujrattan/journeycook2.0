/**
 * The booked journey that sits beside a lead.
 * Status and desk notes stay on the enquiry. The quote, the people going,
 * the day-by-day, the files, and the balance live here.
 */

import { paidTotal } from './finance'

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

export const DOCUMENT_GROUPS = ['Tickets and bookings', 'Visa and papers', 'Trip information', 'Payments and terms'] as const

/** `booking` marks proof that something is booked. Sharing one is what moves a trip to Booked. */
export const DOCUMENT_KINDS = [
  { id: 'flight', label: 'Flight ticket', group: 'Tickets and bookings', booking: true },
  { id: 'rail', label: 'Train or bus ticket', group: 'Tickets and bookings', booking: true },
  { id: 'cruise', label: 'Cruise or ferry ticket', group: 'Tickets and bookings', booking: true },
  { id: 'hotel', label: 'Hotel voucher', group: 'Tickets and bookings', booking: true },
  { id: 'transfer', label: 'Airport transfer voucher', group: 'Tickets and bookings', booking: true },
  { id: 'car', label: 'Car rental voucher', group: 'Tickets and bookings', booking: true },
  { id: 'activity', label: 'Activity voucher', group: 'Tickets and bookings', booking: true },
  { id: 'ticket', label: 'Other ticket', group: 'Tickets and bookings', booking: true },
  { id: 'voucher', label: 'Other voucher', group: 'Tickets and bookings', booking: true },
  { id: 'visa', label: 'Visa', group: 'Visa and papers', booking: true },
  { id: 'visa_form', label: 'Visa form or checklist', group: 'Visa and papers', booking: false },
  { id: 'letter', label: 'Invitation or cover letter', group: 'Visa and papers', booking: false },
  { id: 'insurance', label: 'Travel insurance', group: 'Visa and papers', booking: true },
  { id: 'forex', label: 'Forex or travel card', group: 'Visa and papers', booking: false },
  { id: 'consent', label: 'Consent letter', group: 'Visa and papers', booking: false },
  { id: 'itinerary', label: 'Itinerary', group: 'Trip information', booking: false },
  { id: 'guide', label: 'Destination guide', group: 'Trip information', booking: false },
  { id: 'contacts', label: 'Emergency contacts', group: 'Trip information', booking: false },
  { id: 'packing', label: 'Packing or tips list', group: 'Trip information', booking: false },
  { id: 'quote', label: 'Quotation', group: 'Payments and terms', booking: false },
  { id: 'invoice', label: 'Invoice', group: 'Payments and terms', booking: true },
  { id: 'receipt', label: 'Payment receipt', group: 'Payments and terms', booking: false },
  { id: 'terms', label: 'Booking terms', group: 'Payments and terms', booking: false },
  { id: 'other', label: 'Other', group: 'Trip information', booking: true },
] as const

const FILE_HINTS: [RegExp, DocumentKind][] = [
  [/insur|policy/, 'insurance'],
  [/visa.*(form|check|list)|(form|check|list).*visa/, 'visa_form'],
  [/visa/, 'visa'],
  [/invoice|bill/, 'invoice'],
  [/receipt|payment/, 'receipt'],
  [/quot|estimate/, 'quote'],
  [/transfer|pick.?up/, 'transfer'],
  [/hotel|resort|stay/, 'hotel'],
  [/train|rail|bus/, 'rail'],
  [/cruise|ferry/, 'cruise'],
  [/car.?(rent|hire)/, 'car'],
  [/flight|air|boarding|pnr/, 'flight'],
  [/itinerary/, 'itinerary'],
  [/terms|condition/, 'terms'],
  [/letter|invit/, 'letter'],
  [/tour|activity|entry/, 'activity'],
  [/voucher/, 'voucher'],
  [/ticket/, 'ticket'],
]

/** A first guess from the file's name, so most files need no choosing. */
export function guessDocumentKind(name: string): DocumentKind {
  const words = name.toLowerCase()
  return FILE_HINTS.find(([pattern]) => pattern.test(words))?.[1] ?? 'other'
}

/** More than any trip needs. Past this an upload is refused, never dropped without a word. */
export const MAX_DOCUMENTS = 100

export const PLAN_STATUSES = [
  { id: 'draft', label: 'Draft' },
  { id: 'proposed', label: 'With the traveler' },
  { id: 'changes_requested', label: 'Changes requested' },
  { id: 'approved', label: 'Approved' },
  { id: 'dated', label: 'Dated' },
] as const

export const PAYMENT_MODES = [
  { id: 'upi', label: 'UPI' },
  { id: 'bank_transfer', label: 'Bank transfer' },
  { id: 'card', label: 'Card' },
  { id: 'cash', label: 'Cash' },
  { id: 'other', label: 'Other' },
] as const

export type TripStatus = (typeof TRIP_STATUSES)[number]['id']
export type QuoteStatus = (typeof QUOTE_STATUSES)[number]['id']
export type DocumentKind = (typeof DOCUMENT_KINDS)[number]['id']
export type PlanStatus = (typeof PLAN_STATUSES)[number]['id']
export type PaymentMode = (typeof PAYMENT_MODES)[number]['id']
export type PartyRole = 'organizer' | 'traveler'

export type JourneyPayment = {
  id: string
  date: string
  amount: number
  mode: PaymentMode
  note: string | null
  /** Money given back to the customer. The amount stays positive. */
  refund: boolean
  /** The invoice this was paid against, when there is one. */
  invoiceId: string | null
  /** The payment link it came in on. Older payments and refunds have none. */
  linkId: string | null
}

export type TripBilling = {
  invoices: { id: string; number: string; total: number; paid: number; issueDate: string | null; dueDate: string | null; state: 'paid' | 'part' | 'overdue' | 'due' | 'cancelled' }[]
  /** Payments the customer reported that the team has not confirmed yet. */
  waiting: { id: string; amount: number; reference: string | null; at: string }[]
  /** Reported payments the team could not find, with the reason. */
  declined: { id: string; amount: number; reference: string | null; note: string | null }[]
  /** Payment links that are open now. */
  links: { url: string; code: string; purpose: string; amount: number; dueDate: string | null; invoiceId: string | null }[]
  online: boolean
  upi: { id: string; name: string } | null
  bank: { bankName: string; accountName: string; accountNumber: string; ifsc: string } | null
}

export type JourneyQuote = {
  title: string
  summary: string
  amount: number | null
  status: QuoteStatus
  includes: string
  validUntil: string | null
  dmcName: string | null
  dmcAmount: number | null
  dmcNote: string | null
  responseNote: string | null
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
  /** How the itinerary document looks and what it says around the days. */
  brochure: TripBrochure
}

export type TripHotel = {
  place: string
  name: string
  stars: number | null
  nights: number | null
  room: string
  meals: string
  photo: string | null
}

export type TripBrochure = {
  /** The photo on the front page. Null picks one from the destination. */
  cover: string | null
  style: 'light' | 'dark'
  /** The dates being offered, until the trip is booked and dated. */
  startsOn: string | null
  /** The customer's own logo. Corporate bookings only. */
  clientLogo: string | null
  /** Show the joint logo with the sister company in place of the agency's own. */
  joint: boolean
  /** The small line above the title. */
  kicker: string
  subtitle: string
  highlights: string
  /** The opening words on the page after the cover. */
  welcome: string
  contactName: string
  contactPhone: string
  hotels: TripHotel[]
  /** One per line. */
  included: string
  excluded: string
}

export type PartyMember = {
  id: string
  name: string
  email: string | null
  phone: string | null
  role: PartyRole
  meal: string | null
  room: string | null
  /** Which saved traveler on the customer's account this is: 'self' or a saved companion id. */
  ref: string | null
}

export type JourneyActivity = {
  id: string
  time: string | null
  title: string
  note: string
}

export type JourneyPlan = {
  status: PlanStatus
  changeNote: string | null
  proposedAt: string | null
  approvedAt: string | null
}

export type JourneyDay = {
  id: string
  title: string
  date: string | null
  detail: string
  activities: JourneyActivity[]
  /** A photo id, 'none', or null to pick one from the places named that day. */
  photo: string | null
  /** A few lines on the day, above its programme. */
  intro: string
  /** Where the night is spent. */
  stay: string
  meals: string
  /** Something the customer should know before the day. */
  tip: string
}

export type JourneyDocument = {
  id: string
  name: string
  kind: DocumentKind
  shared: boolean
  path: string
  uploadedAt: string
  /** When the customer could first see it. Null while it is kept back. */
  sharedAt: string | null
  /** Why it is kept back. Never sent to the customer. */
  note: string | null
}

export type JourneyMessage = {
  id: string
  sender: 'traveler' | 'desk'
  senderName: string
  text: string
  at: string
}

export type Journey = {
  quote: JourneyQuote | null
  trip: JourneyTrip | null
  plan: JourneyPlan
  party: PartyMember[]
  days: JourneyDay[]
  documents: JourneyDocument[]
  payments: JourneyPayment[]
  messages: JourneyMessage[]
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
    brochure?: TripBrochure
  } | null
  party: PartyMember[]
  days: JourneyDay[]
  plan: JourneyPlan
  shares: { id: string; shared: boolean }[]
}

export type TravelerPhase =
  | 'preparing'
  | 'awaiting_approval'
  | 'changes_requested'
  | 'quoting'
  | 'quote_ready'
  | 'quote_declined'
  | 'dating'
  | 'final'

export type TravelerTrip = {
  id: string
  title: string
  destination: string | null
  start: string | null
  end: string | null
  phase: TravelerPhase
  statusLabel: string
  quote: {
    title: string
    summary: string
    amount: number | null
    status: QuoteStatus
    includes: string
    validUntil: string | null
    responseNote: string | null
  } | null
  party: { name: string; role: PartyRole; ref: string | null }[]
  days: {
    title: string
    date: string | null
    photo: string | null
    intro: string
    stay: string
    meals: string
    tip: string
    activities: { time: string | null; title: string; note: string }[]
  }[]
  brochure: TripBrochure
  documents: { id: string; name: string; kind: DocumentKind }[]
  total: number | null
  paid: number | null
  balance: number | null
  payments: { id: string; date: string; amount: number; mode: PaymentMode; note: string | null; refund: boolean }[]
  /** Bills and ways to pay. Only for the person the trip is booked under. */
  billing: TripBilling | null
  messages: JourneyMessage[]
  myProfile: { name: string; phone: string | null; meal: string | null } | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PIPELINE = ['New', 'Contacted', 'Qualifying', 'Quoted', 'Holding', 'Booked', 'Traveling', 'Completed']

export function isUuid(value: string): boolean {
  return UUID.test(value)
}

export function emptyPlan(): JourneyPlan {
  return { status: 'draft', changeNote: null, proposedAt: null, approvedAt: null }
}

export function emptyJourney(): Journey {
  return { quote: null, trip: null, plan: emptyPlan(), party: [], days: [], documents: [], payments: [], messages: [] }
}

/** The customer has at least one ticket, voucher or visa for a trip that is agreed and dated. */
export function bookingsShared(journey: Journey): boolean {
  const agreed = journey.quote?.status === 'accepted' && journey.plan.status === 'dated'
  return agreed && journey.documents.some((document) => document.shared && DOCUMENT_KINDS.some((kind) => kind.id === document.kind && kind.booking))
}

export function sharedByDefault(kind: DocumentKind): boolean {
  return kind === 'flight' || kind === 'hotel' || kind === 'activity' || kind === 'visa' || kind === 'ticket' || kind === 'voucher' || kind === 'invoice'
}

export function readJourney(additional: unknown): Journey {
  const raw = record(record(additional)?.journey)
  if (!raw) return emptyJourney()
  return {
    quote: readQuote(raw.quote),
    trip: readTrip(raw.trip),
    plan: readPlan(raw.plan),
    party: list(raw.party, readMember).slice(0, 30),
    days: list(raw.days, readDay).slice(0, 40),
    documents: list(raw.documents, readDocument).slice(0, MAX_DOCUMENTS),
    payments: list(raw.payments, readPayment).slice(0, 200),
    messages: list(raw.messages, readMessage).slice(-80),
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
    plan: cleanPlan(write.plan),
    party: write.party.map(cleanMember).filter((member) => member.name).slice(0, 30),
    days: write.days.map(cleanDay).filter((day) => day.title || day.detail || day.activities.length).slice(0, 40),
    documents: current.documents.map((document) => {
      const share = write.shares.find((item) => item.id === document.id)
      return share ? { ...document, shared: share.shared } : document
    }),
    payments: current.payments,
    messages: current.messages,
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
        .map((day) => cleanDay({ id: crypto.randomUUID(), title: day.title, date: null, detail: day.detail, activities: [], photo: null, intro: '', stay: '', meals: '', tip: '' }))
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
          // The contact the trip is opened for is the account holder.
          ref: 'self',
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
      brochure: emptyBrochure(),
    },
    plan: current.plan?.status ? current.plan : emptyPlan(),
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
  if (bookingsShared(journey)) return advance(current, 'Booked')
  if (journey.quote?.status === 'accepted') return advance(current, 'Holding')
  if (journey.quote?.status === 'sent') return advance(current, 'Quoted')
  if (journey.plan.status === 'approved' || journey.plan.status === 'dated') return advance(current, 'Qualifying')
  if (journey.plan.status === 'proposed' || journey.plan.status === 'changes_requested') return advance(current, 'Contacted')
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

export function travelerPhase(journey: Journey): TravelerPhase {
  if (!journey.trip || journey.plan.status === 'draft') return 'preparing'
  if (journey.plan.status === 'proposed') return 'awaiting_approval'
  if (journey.plan.status === 'changes_requested') return 'changes_requested'
  if (journey.quote?.status === 'sent') return 'quote_ready'
  if (journey.quote?.status === 'declined') return 'quote_declined'
  if (journey.quote?.status !== 'accepted') return 'quoting'
  if (journey.plan.status !== 'dated') return 'dating'
  return 'final'
}

export function toTravelerTrip(id: string, journey: Journey, viewerEmail?: string): TravelerTrip {
  const visibleQuote = journey.quote && (journey.quote.status === 'sent' || journey.quote.status === 'accepted' || journey.quote.status === 'declined')
  const quote = visibleQuote && journey.quote
    ? {
        title: journey.quote.title,
        summary: journey.quote.summary,
        amount: journey.quote.amount,
        status: journey.quote.status,
        includes: journey.quote.includes,
        validUntil: journey.quote.validUntil,
        responseNote: journey.quote.responseNote,
      }
    : null
  const phase = travelerPhase(journey)
  const showDays = phase !== 'preparing'
  const showDates = journey.plan.status === 'dated'
  const total = journey.trip?.total ?? (quote?.status === 'accepted' ? quote.amount : null)
  const paid = journey.payments.length > 0
    ? paidTotal(journey.payments)
    : journey.trip?.paid ?? null
  const balance = total !== null ? Math.max(0, total - (paid ?? 0)) : null
  const needle = normalizeEmail(viewerEmail)
  const me = needle ? journey.party.find((member) => normalizeEmail(member.email) === needle) : undefined
  return {
    id,
    title: journey.trip?.title || quote?.title || 'Your trip',
    destination: journey.trip?.destination ?? null,
    start: showDates ? journey.trip?.start ?? null : null,
    end: showDates ? journey.trip?.end ?? null : null,
    phase,
    statusLabel: phaseLabel(phase),
    quote,
    party: journey.party.map((member) => ({ name: member.name, role: member.role, ref: member.ref })),
    days: showDays
      ? journey.days.map((day) => ({
          title: day.title,
          date: showDates ? day.date : null,
          photo: day.photo,
          intro: day.intro,
          stay: day.stay,
          meals: day.meals,
          tip: day.tip,
          activities: day.activities.map((activity) => ({ time: activity.time, title: activity.title, note: activity.note })),
        }))
      : [],
    // Hotels and the lists wait for the days, so nothing half written shows early.
    brochure: showDays && journey.trip ? journey.trip.brochure : { ...emptyBrochure(), cover: journey.trip?.brochure.cover ?? null },
    documents: journey.documents
      .filter((document) => document.shared)
      .map((document) => ({ id: document.id, name: document.name, kind: document.kind })),
    total,
    paid,
    balance,
    payments: journey.payments.map((item) => ({
      id: item.id,
      date: item.date,
      amount: item.amount,
      mode: item.mode,
      note: item.note,
      refund: item.refund,
    })),
    billing: null,
    // Someone on the team with no name set shows as their login email. Customers never see that.
    messages: journey.messages.map((item) => (item.sender === 'desk' && item.senderName.includes('@') ? { ...item, senderName: 'Your advisor' } : item)),
    myProfile: me ? { name: me.name, phone: me.phone, meal: me.meal } : null,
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

function phaseLabel(phase: TravelerPhase): string {
  if (phase === 'preparing') return 'Your itinerary is being written'
  if (phase === 'awaiting_approval') return 'Your itinerary is ready for approval'
  if (phase === 'changes_requested') return 'The desk is revising your itinerary'
  if (phase === 'quoting') return 'Your itinerary is approved. The quote is being prepared'
  if (phase === 'quote_ready') return 'Your quote is ready for approval'
  if (phase === 'quote_declined') return 'The desk is revising the quote'
  if (phase === 'dating') return 'Your quote is approved. The dates are being added'
  return 'Your itinerary is confirmed'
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
  const includes = clip(value.includes, 2000) ?? ''
  const amount = money(value.amount)
  const status = isQuoteStatus(value.status) ? value.status : 'draft'
  const dmcName = clip(value.dmcName, 160)
  const dmcAmount = money(value.dmcAmount)
  const dmcNote = clip(value.dmcNote, 2000)
  const responseNote = clip(value.responseNote, 2000)
  if (!title && !summary && !includes && amount === null && status === 'draft' && !dmcName && dmcAmount === null && !dmcNote && !responseNote) return null
  return {
    title: title || 'Quote',
    summary,
    amount,
    status,
    includes,
    validUntil: dateOrNull(value.validUntil),
    dmcName,
    dmcAmount,
    dmcNote,
    responseNote,
  }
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
    brochure: value.brochure === undefined ? current.brochure : cleanBrochure(value.brochure),
  }
}

export function cleanMember(value: PartyMember): PartyMember {
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    name: clip(value.name, 120) ?? '',
    email: emailOrNull(value.email),
    phone: clip(value.phone, 40),
    role: value.role === 'organizer' ? 'organizer' : 'traveler',
    meal: clip(value.meal, 80),
    room: clip(value.room, 80),
    ref: clip(value.ref, 60),
  }
}

export function cleanPayment(value: JourneyPayment): JourneyPayment | null {
  const amount = money(value.amount)
  const date = dateOrNull(value.date)
  if (amount === null || amount <= 0 || !date) return null
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    date,
    amount,
    mode: isPaymentMode(value.mode) ? value.mode : 'other',
    note: clip(value.note, 200),
    refund: value.refund === true,
    invoiceId: value.invoiceId && isUuid(value.invoiceId) ? value.invoiceId : null,
    linkId: value.linkId && isUuid(value.linkId) ? value.linkId : null,
  }
}

function cleanActivity(value: JourneyActivity): JourneyActivity {
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    time: cleanTime(value.time),
    title: clip(value.title, 160) ?? '',
    note: clip(value.note, 800) ?? '',
  }
}

function cleanPlan(value: JourneyPlan | null | undefined): JourneyPlan {
  const status = value && isPlanStatus(value.status) ? value.status : 'draft'
  return {
    status,
    changeNote: clip(value?.changeNote, 2000),
    proposedAt: instantOrNull(value?.proposedAt ?? null),
    approvedAt: instantOrNull(value?.approvedAt ?? null),
  }
}

/** Photos are kept by id, never as a web address, so a trip can only show pictures from the library's host. */
export function photoId(value: unknown): string | null {
  return typeof value === 'string' && (/^photo-[\w-]{6,60}$/.test(value) || OWN_PHOTO.test(value)) ? value : null
}

/** A picture the desk uploaded itself. */
export const OWN_PHOTO = /^own-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function emptyBrochure(): TripBrochure {
  return { cover: null, style: 'light', startsOn: null, clientLogo: null, joint: false, kicker: '', subtitle: '', highlights: '', welcome: '', contactName: '', contactPhone: '', hotels: [], included: '', excluded: '' }
}

export function cleanBrochure(value: unknown): TripBrochure {
  const raw = record(value)
  if (!raw) return emptyBrochure()
  const words = (item: unknown, limit: number) => clip(text(item), limit) ?? ''
  const whole = (item: unknown, most: number) => (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= most ? item : null)
  const logo = photoId(raw.clientLogo)
  return {
    cover: photoId(raw.cover),
    style: raw.style === 'dark' ? 'dark' : 'light',
    startsOn: typeof raw.startsOn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.startsOn) && !Number.isNaN(Date.parse(`${raw.startsOn}T00:00:00Z`)) ? raw.startsOn : null,
    clientLogo: logo && OWN_PHOTO.test(logo) ? logo : null,
    joint: raw.joint === true,
    kicker: words(raw.kicker, 80),
    subtitle: words(raw.subtitle, 80),
    highlights: words(raw.highlights, 200),
    welcome: words(raw.welcome, 900),
    contactName: words(raw.contactName, 80),
    contactPhone: words(raw.contactPhone, 40),
    hotels: (Array.isArray(raw.hotels) ? raw.hotels : [])
      .slice(0, 12)
      .map((item) => {
        const hotel = record(item)
        return {
          place: words(hotel?.place, 80),
          name: words(hotel?.name, 120),
          stars: whole(hotel?.stars, 7),
          nights: whole(hotel?.nights, 60),
          room: words(hotel?.room, 120),
          meals: words(hotel?.meals, 120),
          photo: photoId(hotel?.photo),
        }
      })
      .filter((hotel) => hotel.name || hotel.place),
    included: words(raw.included, 4000),
    excluded: words(raw.excluded, 4000),
  }
}

/**
 * The time beside an activity, tidied. "7", "7am" and "0700" become 07:00, "2-4 pm" becomes 14:00–16:00,
 * and words such as "After lunch" stay as they are.
 */
export function cleanTime(value: string | null | undefined): string | null {
  const typed = (value ?? '').replace(/\s+/g, ' ').trim().slice(0, 28)
  if (!typed) return null
  const parts = typed.split(/\s*(?:-|–|—|\bto\b)\s*/i)
  if (parts.length > 2) return typed
  const half = /([ap])\.?m\.?$/i.exec(parts.at(-1)!)?.[1]
  const times = parts.map((part) => clock(part, half))
  if (times.some((time) => time === null)) return typed
  // "11-1 pm" starts in the morning.
  if (times.length === 2 && half && !/[ap]\.?m/i.test(parts[0]!) && times[0]! > times[1]!) times[0] = clock(parts[0]!, 'a')
  return times.join('–')
}

function clock(part: string, half: string | undefined): string | null {
  const match = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i.exec(part.trim())
  if (!match) return null
  const suffix = (match[3] ?? half)?.toLowerCase()
  let hour = Number(match[1])
  const minute = Number(match[2] ?? 0)
  if (suffix && hour >= 1 && hour <= 12) hour = (hour % 12) + (suffix === 'p' ? 12 : 0)
  if (hour > 23 || minute > 59) return null
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function cleanDay(value: JourneyDay): JourneyDay {
  const activities = (value.activities ?? []).map(cleanActivity).filter((activity) => activity.title || activity.note).slice(0, 16)
  const detail = clip(value.detail, 2000) ?? activities.map((activity) => activity.title).filter(Boolean).join('. ')
  return {
    id: isUuid(value.id) ? value.id : crypto.randomUUID(),
    title: clip(value.title, 160) ?? '',
    date: dateOrNull(value.date),
    detail: detail ?? '',
    activities,
    photo: value.photo === 'none' ? 'none' : photoId(value.photo),
    intro: clip(value.intro, 800) ?? '',
    stay: clip(value.stay, 120) ?? '',
    meals: clip(value.meals, 120) ?? '',
    tip: clip(value.tip, 600) ?? '',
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
    includes: text(raw.includes) ?? '',
    validUntil: text(raw.validUntil),
    dmcName: text(raw.dmcName),
    dmcAmount: money(raw.dmcAmount),
    dmcNote: text(raw.dmcNote),
    responseNote: text(raw.responseNote),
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
      brochure: cleanBrochure(raw.brochure),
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
      brochure: emptyBrochure(),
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
    ref: text(raw.ref),
  })
  return member.name ? [member] : []
}

function readActivity(value: unknown): JourneyActivity[] {
  const raw = record(value)
  if (!raw) return []
  const activity = cleanActivity({
    id: text(raw.id) ?? '',
    time: text(raw.time),
    title: text(raw.title) ?? '',
    note: text(raw.note) ?? '',
  })
  return activity.title || activity.note ? [activity] : []
}

function readPlan(value: unknown): JourneyPlan {
  const raw = record(value)
  return cleanPlan(
    raw
      ? {
          status: isPlanStatus(text(raw.status) ?? '') ? (text(raw.status) as PlanStatus) : 'draft',
          changeNote: text(raw.changeNote),
          proposedAt: text(raw.proposedAt),
          approvedAt: text(raw.approvedAt),
        }
      : emptyPlan(),
  )
}

function readDay(value: unknown): JourneyDay[] {
  const raw = record(value)
  const detail = text(raw?.detail) ?? ''
  const activities = list(raw?.activities, readActivity)
  const day = cleanDay({
    id: text(raw?.id) ?? '',
    title: text(raw?.title) ?? '',
    date: text(raw?.date),
    detail,
    photo: text(raw?.photo),
    intro: text(raw?.intro) ?? '',
    stay: text(raw?.stay) ?? '',
    meals: text(raw?.meals) ?? '',
    tip: text(raw?.tip) ?? '',
    activities:
      activities.length || !detail
        ? activities
        : [{ id: text(raw?.id) ?? crypto.randomUUID(), time: null, title: detail, note: '' }],
  })
  return day.title || day.detail || day.activities.length ? [day] : []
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
      sharedAt: raw.shared === true ? text(raw.sharedAt) : null,
      note: clip(text(raw.note), 200),
    },
  ]
}

export function appendMessage(
  journey: Journey,
  input: { sender: 'traveler' | 'desk'; senderName: string; text: string; now: string },
): { journey: Journey; message: JourneyMessage } | { error: string } {
  const body = clip(input.text, 2000)
  if (!body) return { error: 'Write a message before sending.' }
  const message: JourneyMessage = {
    id: crypto.randomUUID(),
    sender: input.sender,
    senderName: clip(input.senderName, 80) ?? (input.sender === 'desk' ? 'JourneyCook Desk' : 'Traveler'),
    text: body,
    at: input.now,
  }
  return {
    journey: { ...journey, messages: [...journey.messages, message].slice(-80) },
    message,
  }
}

function readMessage(value: unknown): JourneyMessage[] {
  const raw = record(value)
  if (!raw) return []
  const sender = text(raw.sender)
  const body = clip(text(raw.text), 2000)
  if ((sender !== 'traveler' && sender !== 'desk') || !body) return []
  return [
    {
      id: isUuid(text(raw.id) ?? '') ? text(raw.id)! : crypto.randomUUID(),
      sender,
      senderName: clip(text(raw.senderName), 80) ?? (sender === 'desk' ? 'JourneyCook Desk' : 'Traveler'),
      text: body,
      at: instantOrNull(text(raw.at)) ?? new Date(0).toISOString(),
    },
  ]
}

function readPayment(value: unknown): JourneyPayment[] {
  const raw = record(value)
  if (!raw) return []
  const cleaned = cleanPayment({
    id: text(raw.id) ?? '',
    date: text(raw.date) ?? '',
    amount: money(raw.amount) ?? 0,
    mode: isPaymentMode(text(raw.mode) ?? '') ? (text(raw.mode) as PaymentMode) : 'other',
    note: text(raw.note),
    refund: raw.refund === true,
    invoiceId: text(raw.invoiceId),
    linkId: text(raw.linkId),
  })
  return cleaned ? [cleaned] : []
}

function isPaymentMode(value: string): value is PaymentMode {
  return PAYMENT_MODES.some((item) => item.id === value)
}

function isTripStatus(value: string): value is TripStatus {
  return TRIP_STATUSES.some((item) => item.id === value)
}

function isQuoteStatus(value: string): value is QuoteStatus {
  return QUOTE_STATUSES.some((item) => item.id === value)
}

function isPlanStatus(value: string): value is PlanStatus {
  return PLAN_STATUSES.some((item) => item.id === value)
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

function instantOrNull(value: string | null | undefined): string | null {
  if (!value || Number.isNaN(Date.parse(value))) return null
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
