import type { MouseEvent } from 'react'
import { findPackage } from '../data/catalog'
import { findDestination } from '../data/destinations'
import { isGroupPlan } from '../data/itineraries'
import { visitorOrigin } from './attribution'
import { namedPlace, usePublishedInterest, type Interest } from './interest'
import { useLocation } from './navigate'
import { parseLocation } from './route'
import { interestMessage, whatsappHref } from './whatsapp'

function routeInterest(pathname: string, search: string): Interest | null {
  const view = parseLocation(pathname, search)
  if (view.page === 'package') {
    const item = findPackage(view.slug)
    if (!item) return null
    return { place: item.region, trip: item.title, kind: isGroupPlan(item) ? 'group' : 'trip' }
  }
  if (view.page === 'destination') {
    const place = findDestination(view.slug)
    return place ? { place: place.name, trip: '', kind: 'trip' } : null
  }
  if (view.page === 'enquire') {
    const item = findPackage(view.slug)
    const place = namedPlace(view.where ?? '') || item?.region || ''
    return { place, trip: item?.title ?? '', kind: item && isGroupPlan(item) ? 'group' : 'trip' }
  }
  if (view.page === 'groups') return { place: '', trip: '', kind: 'group' }
  if (view.page === 'cruises') return { place: '', trip: '', kind: 'cruise' }
  if (view.page === 'packages') {
    const place = namedPlace(view.region) || namedPlace(view.q)
    return place ? { place, trip: '', kind: 'trip' } : null
  }
  return null
}

function combined(route: Interest | null, live: Interest | null): Interest | null {
  if (!live) return route
  if (!route) return live
  return {
    place: live.place || route.place,
    trip: live.trip || route.trip,
    kind: live.kind || route.kind,
  }
}

/** A WhatsApp link that names what the visitor is looking at, and tells the desk where they came from. */
export function useWhatsApp() {
  const loc = useLocation()
  const url = new URL(loc, 'http://journeycook.local')
  const live = usePublishedInterest()
  const interest = combined(routeInterest(url.pathname, url.search), live)
  const text = interestMessage(interest)
  const href = whatsappHref(text)

  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    const body = JSON.stringify({
      place: interest?.place ?? '',
      trip: interest?.trip ?? '',
      kind: interest?.kind ?? 'trip',
      message: text,
      path: `${url.pathname}${url.search}`,
      origin: visitorOrigin(),
    })
    fetch('/api/interest', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body,
    }).catch(() => undefined)
    window.open(href, '_blank', 'noopener,noreferrer')
  }

  return { href, onClick }
}
