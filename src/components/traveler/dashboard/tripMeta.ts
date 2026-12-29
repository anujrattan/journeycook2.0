import { shiftDate } from '../../../../shared/itinerary'
import type { TravelerTrip } from '../../../../shared/journey'
import { destinations, type Destination } from '../../../data/destinations'
import type { TravelerEnquiry } from '../../../lib/travelerClient'

const DAY = 86_400_000

function todayUtc(): number {
  const now = new Date()
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
}

/** Whole days from today to a YYYY-MM-DD date. Negative once the date has passed. */
export function daysUntil(ymd: string): number {
  return Math.round((Date.parse(`${ymd}T00:00:00Z`) - todayUtc()) / DAY)
}

export function nightsBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) return null
  const nights = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY)
  return Number.isFinite(nights) && nights > 0 ? nights : null
}

const shortFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const fullFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

function parse(ymd: string): Date {
  return new Date(`${ymd}T00:00:00Z`)
}

/** "12 – 18 Jan 2027", "28 Dec 2026 – 3 Jan 2027" or a single date. */
function dateRange(start: string | null, end: string | null): string | null {
  if (!start) return null
  const a = parse(start)
  if (Number.isNaN(a.getTime())) return null
  if (!end) return fullFmt.format(a)
  const b = parse(end)
  if (Number.isNaN(b.getTime())) return fullFmt.format(a)
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${fullFmt.format(a)} – ${fullFmt.format(b)}`
  if (a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()} – ${fullFmt.format(b)}`
  return `${shortFmt.format(a)} – ${fullFmt.format(b)}`
}

/** The booked dates, or the ones on offer while the trip is still being planned. */
export function tripDates(trip: TravelerTrip): string {
  const booked = dateRange(trip.start, trip.end)
  const offered = trip.brochure.startsOn
  if (booked) return booked
  return offered && trip.days.length ? `${dateRange(offered, shiftDate(offered, trip.days.length - 1))} (planned)` : 'Dates to be confirmed'
}

export function shortDate(iso: string): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(date.getTime())) return iso
  return fullFmt.format(date)
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const minutes = Math.round((Date.now() - then) / 60_000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.round(hours / 24)
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return shortDate(iso.slice(0, 10))
}

export type TripBucket = 'travelling' | 'upcoming' | 'planning' | 'past'

export const BUCKET_LABELS: Record<TripBucket, string> = {
  travelling: 'On the trip',
  upcoming: 'Upcoming',
  planning: 'Planning',
  past: 'Past',
}

export function tripBucket(trip: TravelerTrip): TripBucket {
  if (trip.start) {
    const toStart = daysUntil(trip.start)
    const toEnd = trip.end ? daysUntil(trip.end) : toStart
    if (toEnd < 0) return 'past'
    if (toStart <= 0) return 'travelling'
    if (trip.phase === 'final') return 'upcoming'
  }
  return 'planning'
}

/** Sort: travelling first, then soonest departure, then planning, then most recent past trip. */
export function sortTrips(trips: TravelerTrip[]): TravelerTrip[] {
  const rank: Record<TripBucket, number> = { travelling: 0, upcoming: 1, planning: 2, past: 3 }
  return [...trips].sort((a, b) => {
    const ra = rank[tripBucket(a)]
    const rb = rank[tripBucket(b)]
    if (ra !== rb) return ra - rb
    if (ra === 3) return (b.start ?? '').localeCompare(a.start ?? '')
    return (a.start ?? '9999').localeCompare(b.start ?? '9999')
  })
}

export function findTripDestination(trip: Pick<TravelerTrip, 'destination' | 'title'>): Destination | undefined {
  const haystack = `${trip.destination ?? ''} ${trip.title}`.toLowerCase()
  if (!haystack.trim()) return undefined
  return destinations.find((place) => haystack.includes(place.name.toLowerCase()))
}

export function sizedImage(url: string, width: number): string {
  return url.replace(/w=\d+/, `w=${width}`)
}

export type StepState = 'done' | 'current' | 'attention' | 'todo'

export type JourneyStep = { key: string; label: string; detail: string; state: StepState }

/** The five customer-facing stages of a trip, derived from what the desk has shared. */
export function journeySteps(trip: TravelerTrip): JourneyStep[] {
  const { phase } = trip
  const itineraryDone = !['preparing', 'awaiting_approval', 'changes_requested'].includes(phase)
  const quoteDone = phase === 'dating' || phase === 'final'
  const datesDone = phase === 'final'
  const paidDone = trip.total !== null && trip.total > 0 && trip.balance !== null && trip.balance <= 0
  const bucket = tripBucket(trip)

  const steps: Omit<JourneyStep, 'state'>[] = [
    {
      key: 'itinerary',
      label: 'Itinerary',
      detail: phase === 'preparing' ? 'Being written' : phase === 'awaiting_approval' ? 'Needs your approval' : phase === 'changes_requested' ? 'Being revised' : 'Approved',
    },
    {
      key: 'quote',
      label: 'Quote',
      detail: quoteDone ? 'Approved' : phase === 'quote_ready' ? 'Needs your approval' : phase === 'quote_declined' ? 'Being revised' : itineraryDone ? 'Being prepared' : 'After itinerary',
    },
    { key: 'dates', label: 'Dates', detail: datesDone ? 'Confirmed' : quoteDone ? 'Being added' : 'After quote' },
    {
      key: 'payment',
      label: 'Payment',
      detail: paidDone ? 'Fully paid' : trip.paid && trip.paid > 0 ? 'Part paid' : trip.total ? 'Due' : 'After quote',
    },
    { key: 'travel', label: 'Travel', detail: bucket === 'past' ? 'Completed' : bucket === 'travelling' ? 'Happening now' : trip.start ? `${Math.max(0, daysUntil(trip.start))} days to go` : 'Dates pending' },
  ]
  const done = [itineraryDone, quoteDone, datesDone, paidDone, bucket === 'past']
  const firstOpen = done.findIndex((value) => !value)
  const attention = phase === 'awaiting_approval' ? 0 : phase === 'quote_ready' ? 1 : -1
  return steps.map((step, index) => ({
    ...step,
    state: done[index] ? 'done' : index === attention ? 'attention' : index === firstOpen ? 'current' : 'todo',
  }))
}

export function tripProgress(trip: TravelerTrip): number {
  const steps = journeySteps(trip)
  return Math.round((steps.filter((step) => step.state === 'done').length / steps.length) * 100)
}

/** Download an all-day calendar event (.ics) for the trip dates. */
export function downloadTripCalendar(trip: TravelerTrip): boolean {
  if (!trip.start) return false
  const compact = (ymd: string) => ymd.replaceAll('-', '')
  const endExclusive = new Date(`${trip.end ?? trip.start}T00:00:00Z`)
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1)
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const escape = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//JourneyCook//Traveler Portal//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${trip.id}@journeycook.com`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(trip.start)}`,
    `DTEND;VALUE=DATE:${endExclusive.toISOString().slice(0, 10).replaceAll('-', '')}`,
    `SUMMARY:${escape(trip.title)}`,
    trip.destination ? `LOCATION:${escape(trip.destination)}` : '',
    `DESCRIPTION:${escape('Your JourneyCook trip. Itinerary and documents: https://journeycook.com/dashboard?tab=trips')}`,
    'BEGIN:VALARM',
    'TRIGGER:-P2D',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(`${trip.title} starts in 2 days`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean)
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${trip.title.replace(/[^\w-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'trip'}.ics`
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

export const CLOSED_ENQUIRY = ['Completed', 'Lost', 'Cancelled']

/** Four customer-facing stages for an enquiry, from the CRM pipeline status. */
export function enquirySteps(item: TravelerEnquiry): { label: string; state: StepState }[] {
  const order = ['New', 'Contacted', 'Qualifying', 'Quoted', 'Holding', 'Booked', 'Traveling', 'Completed']
  const index = order.indexOf(item.status)
  const reached = (n: number) => index >= n
  const labels = ['Received', 'In touch', 'Quoted', 'Booked']
  const thresholds = [0, 1, 3, 5]
  if (item.status === 'Lost' || item.status === 'Cancelled') {
    return labels.map((label, n) => ({ label, state: n === 0 ? 'done' : 'todo' }))
  }
  const firstOpen = thresholds.findIndex((t) => !reached(t))
  return labels.map((label, n) => ({
    label,
    state: reached(thresholds[n]!) ? 'done' : n === firstOpen ? 'current' : 'todo',
  }))
}
