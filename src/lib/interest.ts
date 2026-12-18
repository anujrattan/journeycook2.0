import { useLayoutEffect, useSyncExternalStore } from 'react'
import { destinations } from '../data/destinations'

export type InterestKind = 'trip' | 'group' | 'cruise'

export type Interest = {
  place: string
  trip: string
  kind: InterestKind
}

let current: Interest | null = null
const listeners = new Set<() => void>()

function publish(next: Interest | null) {
  current = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The destination or trip a form on this page has selected. Empty on the server. */
export function usePublishedInterest(): Interest | null {
  return useSyncExternalStore(subscribe, () => current, () => null)
}

/** Publish while mounted, and clear when this page goes away. */
export function usePublishInterest(interest: Interest | null) {
  const place = interest?.place ?? ''
  const trip = interest?.trip ?? ''
  const kind = interest?.kind ?? ''
  useLayoutEffect(() => {
    if (!kind && !place && !trip) {
      publish(null)
      return () => publish(null)
    }
    publish({ place, trip, kind: kind === 'group' || kind === 'cruise' ? kind : 'trip' })
    return () => publish(null)
  }, [place, trip, kind])
}

/** A destination a person typed or picked. Short fragments stay blank. */
export function namedPlace(query: string): string {
  const trimmed = query.trim()
  if (trimmed.length < 2) return ''
  const q = trimmed.toLowerCase()
  const exact = destinations.find(
    (place) => place.name.toLowerCase() === q || place.places.some((stop) => stop.name.toLowerCase() === q),
  )
  if (exact) return exact.name
  if (trimmed.length < 3) return ''
  const partial = destinations.find(
    (place) =>
      place.name.toLowerCase().startsWith(q) || place.places.some((stop) => stop.name.toLowerCase().startsWith(q)),
  )
  return partial?.name ?? trimmed
}
