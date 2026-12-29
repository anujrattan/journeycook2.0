import type { CrmLead } from '../../shared/crm'
import type { Journey } from '../../shared/journey'
import type { PublicBusiness } from './business'
import { openItinerary, previewTrip } from './itineraryHtml'

/** The desk's copy: the customer's page as saved, plus the quote before it is sent and each traveler's details. */
export function openTripPrintView(lead: CrmLead, journey: Journey, business: PublicBusiness): boolean {
  if (!journey.trip) return false
  const trip = previewTrip(lead.id, journey, null)
  const quote = journey.quote
  return openItinerary(
    {
      ...trip,
      quote: quote
        ? { title: quote.title, summary: quote.summary, amount: quote.amount, status: quote.status, includes: quote.includes, validUntil: quote.validUntil, responseNote: quote.responseNote }
        : null,
      // Agents do not get totals or payments, so their print leaves this out.
      ...(lead.booking?.finance ? {} : { total: null, payments: [] }),
    },
    {
      business,
      party: journey.party.map((member) => ({
        name: member.name,
        role: member.role === 'organizer' ? 'Organizer' : 'Traveler',
        contact: [member.phone, member.email].filter(Boolean).join(', ') || '—',
        meal: member.meal || '—',
        room: member.room || '—',
      })),
    },
  )
}
