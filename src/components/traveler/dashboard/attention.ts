import type { TravelerTrip } from '../../../../shared/journey'
import { passportExpiryStatus } from '../../../lib/passport'
import type { CustomerDocument, SavedCompanion } from '../../../lib/travelerClient'
import { rupees } from '../../../lib/tripFormat'
import type { DashboardTab } from '../TravelerShell'
import { daysUntil, tripBucket } from './tripMeta'

export type AttentionKind = 'approve' | 'quote' | 'balance' | 'message' | 'passport' | 'document'

export type AttentionItem = {
  id: string
  kind: AttentionKind
  targetTab: DashboardTab
  tripId?: string
  title: string
  detail: string
  cta: string
  urgent: boolean
}

const PASSPORT_KINDS = new Set(['passport_front', 'passport_back'])

/** Everything that needs the traveler, most urgent first. */
export function buildAttention(trips: TravelerTrip[], companions: SavedCompanion[], documents: CustomerDocument[]): AttentionItem[] {
  const items: AttentionItem[] = []

  for (const trip of trips) {
    if (tripBucket(trip) === 'past') continue
    if (trip.phase === 'awaiting_approval') {
      items.push({
        id: `${trip.id}-approve`,
        kind: 'approve',
        targetTab: 'trips',
        tripId: trip.id,
        title: `Approve the itinerary for ${trip.title}`,
        detail: 'Read the day-by-day plan, then approve it or ask for changes.',
        cta: 'Review plan',
        urgent: true,
      })
    } else if (trip.phase === 'quote_ready') {
      const valid = trip.quote?.validUntil ? daysUntil(trip.quote.validUntil) : null
      items.push({
        id: `${trip.id}-quote`,
        kind: 'quote',
        targetTab: 'trips',
        tripId: trip.id,
        title: `Review the quote for ${trip.title}`,
        detail: [
          trip.quote?.amount ? `Quoted at ${rupees(trip.quote.amount)}` : 'Your quote is ready.',
          valid !== null && valid >= 0 ? `Valid for ${valid === 0 ? 'today only' : `${valid} more ${valid === 1 ? 'day' : 'days'}`}.` : '',
        ]
          .filter(Boolean)
          .join(' · '),
        cta: 'Review quote',
        urgent: true,
      })
    }
    if (trip.balance !== null && trip.balance > 0) {
      const soon = trip.start ? daysUntil(trip.start) : null
      items.push({
        id: `${trip.id}-balance`,
        kind: 'balance',
        targetTab: 'trips',
        tripId: trip.id,
        title: `${rupees(trip.balance)} balance due on ${trip.title}`,
        detail: soon !== null && soon >= 0 ? `You depart in ${soon} ${soon === 1 ? 'day' : 'days'}.` : 'Ask your advisor for a payment link.',
        cta: 'View payments',
        urgent: soon !== null && soon <= 30,
      })
    }
    const last = trip.messages[trip.messages.length - 1]
    if (last && last.sender === 'desk') {
      items.push({
        id: `${trip.id}-message-${last.id}`,
        kind: 'message',
        targetTab: 'trips',
        tripId: trip.id,
        title: `New reply from your advisor on ${trip.title}`,
        detail: last.text.length > 120 ? `${last.text.slice(0, 117)}…` : last.text,
        cta: 'Read reply',
        urgent: false,
      })
    }
  }

  for (const person of companions) {
    const status = passportExpiryStatus(person.passportExpiry)
    if (status.state === 'expired' || status.state === 'soon') {
      items.push({
        id: `companion-${person.id}`,
        kind: 'passport',
        targetTab: 'travelers',
        title: `${person.name || 'A saved traveler'}: ${status.label.toLowerCase()}`,
        detail: 'Most countries need at least 6 months of passport validity on arrival.',
        cta: 'Update',
        urgent: status.state === 'expired',
      })
    }
  }

  const flaggedHolders = new Set<string>()
  for (const doc of documents) {
    if (!doc.expiresOn) continue
    const holder = doc.holderName || 'You'
    if (PASSPORT_KINDS.has(doc.kind)) {
      if (flaggedHolders.has(doc.holderId)) continue
      const status = passportExpiryStatus(doc.expiresOn)
      if (status.state === 'expired' || status.state === 'soon') {
        flaggedHolders.add(doc.holderId)
        items.push({
          id: `doc-${doc.id}`,
          kind: 'passport',
          targetTab: 'documents',
          title: `${holder}: ${status.label.toLowerCase()}`,
          detail: 'Renew early. Most countries need 6 months of validity on arrival.',
          cta: 'Open vault',
          urgent: status.state === 'expired',
        })
      }
      continue
    }
    const left = daysUntil(doc.expiresOn)
    if (left <= 30) {
      items.push({
        id: `doc-${doc.id}`,
        kind: 'document',
        targetTab: 'documents',
        title: `${doc.name || 'A document'} ${left < 0 ? 'has expired' : `expires in ${left} ${left === 1 ? 'day' : 'days'}`}`,
        detail: `Saved for ${holder}. Upload a new copy when you have it.`,
        cta: 'Open vault',
        urgent: left < 0,
      })
    }
  }

  return items.sort((a, b) => Number(b.urgent) - Number(a.urgent))
}
