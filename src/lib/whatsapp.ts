import type { Interest, InterestKind } from './interest'

/** The number on the JourneyCook contact page. Digits only, with the country code. */
export const WHATSAPP_NUMBER = '919814240503'

export function whatsappHref(text: string): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`
}

export function interestMessage(interest: Partial<Interest> | null): string {
  const place = interest?.place?.trim() ?? ''
  const trip = interest?.trip?.trim() ?? ''
  const kind: InterestKind = interest?.kind === 'group' || interest?.kind === 'cruise' ? interest.kind : 'trip'

  if (kind === 'group') {
    if (place && trip) {
      return `Hi JourneyCook, I am interested in your group trip to ${place}: ${trip}. Please tell me what you can arrange.`
    }
    if (place) {
      return `Hi JourneyCook, I am interested in a group trip to ${place}. Please tell me what you can arrange.`
    }
    return 'Hi JourneyCook, I want to plan a group or corporate trip. Please tell me what you can arrange.'
  }

  if (kind === 'cruise') {
    if (trip) return `Hi JourneyCook, I am interested in the ${trip} cruise. Please share the fare and the dates.`
    return 'Hi JourneyCook, I am interested in a cruise. Please share the sailings and the fare.'
  }

  if (place && trip) {
    return `Hi JourneyCook, I am interested in your ${place} trip: ${trip}. Please share the details and a price.`
  }
  if (trip) return `Hi JourneyCook, I am interested in ${trip}. Please share the details and a price.`
  if (place) return `Hi JourneyCook, I am interested in a trip to ${place}. Please share a plan and a price.`
  return 'Hi JourneyCook, I want to plan a holiday. Please tell me what you can arrange.'
}
