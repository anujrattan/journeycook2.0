import {
  cleanDay,
  type DocumentKind,
  type Journey,
  type JourneyActivity,
  type JourneyDay,
  type JourneyDocument,
  type JourneyQuote,
  sharedByDefault,
} from './journey'

export type DayDraft = {
  id?: string
  title: string
  activities: ActivityDraft[]
}

export type ActivityDraft = {
  id?: string
  time: string | null
  title: string
  note: string
}

export type QuoteDraft = {
  title: string
  summary: string
  includes: string
  amount: number | null
  validUntil: string | null
  dmcName: string | null
  dmcAmount: number | null
  dmcNote: string | null
}

const DAY_MIN = 1
const DAY_MAX = 21

export function deskNext(journey: Journey): string {
  if (!journey.trip) return 'Open a trip before writing the itinerary.'
  if (journey.plan.status === 'draft') return 'Write the days, then send the itinerary.'
  if (journey.plan.status === 'proposed') return 'Waiting for the traveler to approve the itinerary.'
  if (journey.plan.status === 'changes_requested') return 'Revise the days, then send the itinerary again.'
  if (!journey.quote || journey.quote.status === 'draft') return 'Record the DMC figure, then publish the traveler quote.'
  if (journey.quote.status === 'sent') return 'Waiting for the traveler to approve the quote.'
  if (journey.quote.status === 'declined') return 'Revise the quote, then publish it again.'
  if (journey.plan.status !== 'dated') return 'Ask for the start date, then date the itinerary.'
  if (!journey.documents.some((document) => document.shared)) return 'Upload vouchers as the bookings come in.'
  return 'The traveler can read the itinerary and the vouchers.'
}

export function resizeDays(journey: Journey, count: number): { journey: Journey } | { error: string } {
  const locked = daysLocked(journey)
  if (locked) return { error: locked }
  if (!Number.isInteger(count) || count < DAY_MIN || count > DAY_MAX) {
    return { error: `A trip is between ${DAY_MIN} and ${DAY_MAX} days.` }
  }
  const days = journey.days.slice(0, count)
  while (days.length < count) days.push(blankDay(days.length + 1))
  return { journey: { ...journey, days } }
}

export function saveDays(journey: Journey, drafts: DayDraft[]): { journey: Journey } | { error: string } {
  const locked = daysLocked(journey)
  if (locked) return { error: locked }
  if (!Array.isArray(drafts) || drafts.length < DAY_MIN || drafts.length > DAY_MAX) {
    return { error: `A trip is between ${DAY_MIN} and ${DAY_MAX} days.` }
  }
  const days = drafts.map((draft, index) => dayFromDraft(draft, journey.days[index], index))
  return { journey: { ...journey, days } }
}

export function proposeItinerary(journey: Journey, now: string): { journey: Journey } | { error: string } {
  if (!journey.trip) return { error: 'Open a trip before sending an itinerary.' }
  if (journey.plan.status !== 'draft' && journey.plan.status !== 'changes_requested') {
    return { error: 'This itinerary has already been sent.' }
  }
  const days = journey.days.filter((day) => day.title.trim() || day.activities.some((activity) => activity.title.trim()))
  if (!days.length) return { error: 'Add at least one day before sending the itinerary.' }
  return {
    journey: {
      ...journey,
      plan: {
        status: 'proposed',
        changeNote: null,
        proposedAt: now,
        approvedAt: journey.plan.approvedAt,
      },
    },
  }
}

export function approveItinerary(journey: Journey, now: string): { journey: Journey } | { error: string } {
  if (journey.plan.status !== 'proposed') return { error: 'There is no itinerary waiting for approval.' }
  return {
    journey: {
      ...journey,
      plan: { ...journey.plan, status: 'approved', changeNote: null, approvedAt: now },
    },
  }
}

export function requestItineraryChanges(journey: Journey, note: string): { journey: Journey } | { error: string } {
  if (journey.plan.status !== 'proposed') return { error: 'There is no itinerary waiting for approval.' }
  const changeNote = note.trim()
  if (changeNote.length < 3) return { error: 'Tell the desk what should change.' }
  return {
    journey: {
      ...journey,
      plan: { ...journey.plan, status: 'changes_requested', changeNote: changeNote.slice(0, 2000) },
    },
  }
}

export function saveQuote(journey: Journey, draft: QuoteDraft): { journey: Journey } | { error: string } {
  const locked = quoteLocked(journey)
  if (locked) return { error: locked }
  const current = journey.quote
  const quote: JourneyQuote = {
    title: draft.title,
    summary: draft.summary,
    includes: draft.includes,
    amount: draft.amount,
    validUntil: draft.validUntil,
    dmcName: draft.dmcName,
    dmcAmount: draft.dmcAmount,
    dmcNote: draft.dmcNote,
    status: current?.status === 'declined' || current?.status === 'sent' ? current.status : 'draft',
    responseNote: current?.responseNote ?? null,
  }
  return { journey: { ...journey, quote } }
}

export function publishQuote(journey: Journey): { journey: Journey } | { error: string } {
  if (journey.plan.status !== 'approved' && journey.plan.status !== 'dated') {
    return { error: 'The traveler approves the itinerary before a quote is published.' }
  }
  if (!journey.quote) return { error: 'Write the quote before publishing it.' }
  if (journey.quote.status === 'accepted') return { error: 'This quote is already approved.' }
  if (journey.quote.amount === null || journey.quote.amount <= 0) return { error: 'Add the price the traveler will see.' }
  if (!journey.quote.title.trim()) return { error: 'Name the quote before publishing it.' }
  return { journey: { ...journey, quote: { ...journey.quote, status: 'sent', responseNote: null } } }
}

export function acceptQuote(journey: Journey): { journey: Journey } | { error: string } {
  if (journey.quote?.status !== 'sent') return { error: 'There is no quote waiting for approval.' }
  return { journey: { ...journey, quote: { ...journey.quote, status: 'accepted', responseNote: null } } }
}

export function declineQuote(journey: Journey, note: string): { journey: Journey } | { error: string } {
  if (journey.quote?.status !== 'sent') return { error: 'There is no quote waiting for approval.' }
  const responseNote = note.trim()
  if (responseNote.length < 3) return { error: 'Tell the desk what should change.' }
  return {
    journey: {
      ...journey,
      quote: { ...journey.quote, status: 'declined', responseNote: responseNote.slice(0, 2000) },
    },
  }
}

export function applyStartDate(journey: Journey, start: string): { journey: Journey } | { error: string } {
  if (!journey.trip) return { error: 'Open a trip before adding dates.' }
  if (journey.quote?.status !== 'accepted') return { error: 'Dates are added after the quote is approved.' }
  if (journey.plan.status !== 'approved' && journey.plan.status !== 'dated') {
    return { error: 'The itinerary is approved before it is dated.' }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || Number.isNaN(Date.parse(`${start}T00:00:00Z`))) {
    return { error: 'Choose a start date.' }
  }
  if (!journey.days.length) return { error: 'Add the days before dating them.' }
  const days = journey.days.map((day, index) => ({ ...day, date: shiftDate(start, index) }))
  const end = days[days.length - 1]?.date ?? start
  return {
    journey: {
      ...journey,
      plan: { ...journey.plan, status: 'dated' },
      trip: { ...journey.trip, start, end },
      days,
    },
  }
}

export function applyTravelerAction(
  journey: Journey,
  action: string,
  note: string,
  now: string,
): { journey: Journey; note: string } | { error: string } {
  if (action === 'approve') {
    const approved = approveItinerary(journey, now)
    if ('error' in approved) return approved
    return { journey: approved.journey, note: 'Traveler approved the itinerary' }
  }
  if (action === 'request_changes') {
    const changed = requestItineraryChanges(journey, note)
    if ('error' in changed) return changed
    return { journey: changed.journey, note: 'Traveler asked for itinerary changes' }
  }
  if (action === 'accept_quote') {
    const accepted = acceptQuote(journey)
    if ('error' in accepted) return accepted
    return { journey: accepted.journey, note: 'Traveler approved the quote' }
  }
  if (action === 'decline_quote') {
    const declined = declineQuote(journey, note)
    if ('error' in declined) return declined
    return { journey: declined.journey, note: 'Traveler declined the quote' }
  }
  return { error: 'That action is not available.' }
}

export function addVoucher(
  journey: Journey,
  document: { leadId: string; name: string; kind: DocumentKind; now: string },
): { journey: Journey; document: JourneyDocument } | { error: string } {
  if (!journey.trip) return { error: 'Open a trip before adding a voucher.' }
  if (journey.quote?.status !== 'accepted' || journey.plan.status !== 'dated') {
    return { error: 'Vouchers are added after the itinerary is dated.' }
  }
  const allowed: DocumentKind[] = ['flight', 'hotel', 'activity', 'visa']
  if (!allowed.includes(document.kind)) return { error: 'Choose flight, hotel, activity, or visa.' }
  const name = document.name.trim().slice(0, 180)
  if (!name) return { error: 'Name the file.' }
  const id = crypto.randomUUID()
  const created: JourneyDocument = {
    id,
    name,
    kind: document.kind,
    shared: sharedByDefault(document.kind),
    path: `trips/${document.leadId}/${id}`,
    uploadedAt: document.now,
  }
  return { journey: { ...journey, documents: [...journey.documents, created].slice(0, 40) }, document: created }
}

function daysLocked(journey: Journey): string | null {
  if (!journey.trip) return 'Open a trip before writing the itinerary.'
  if (journey.plan.status === 'draft' || journey.plan.status === 'changes_requested') return null
  return 'This itinerary is with the traveler. The wording stays as they approved it.'
}

function quoteLocked(journey: Journey): string | null {
  if (journey.plan.status !== 'approved' && journey.plan.status !== 'dated') {
    return 'The traveler approves the itinerary before a quote is written.'
  }
  if (journey.quote?.status === 'accepted') return 'This quote is already approved.'
  return null
}

function blankDay(number: number): JourneyDay {
  return cleanDay({ id: crypto.randomUUID(), title: `Day ${number}`, date: null, detail: '', activities: [] })
}

function dayFromDraft(draft: DayDraft, previous: JourneyDay | undefined, index: number): JourneyDay {
  const activities: JourneyActivity[] = (draft.activities ?? []).slice(0, 16).map((activity) => ({
    id: activity.id && /^[0-9a-f-]{36}$/i.test(activity.id) ? activity.id : crypto.randomUUID(),
    time: activity.time,
    title: activity.title ?? '',
    note: activity.note ?? '',
  }))
  return cleanDay({
    id: draft.id && /^[0-9a-f-]{36}$/i.test(draft.id) ? draft.id : previous?.id ?? crypto.randomUUID(),
    title: draft.title || `Day ${index + 1}`,
    date: previous?.date ?? null,
    detail: '',
    activities,
  })
}

function shiftDate(start: string, days: number): string {
  const [year, month, day] = start.split('-').map(Number)
  const date = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
