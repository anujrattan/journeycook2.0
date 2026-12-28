import type { MouseEvent } from 'react'
import { findPackage } from '../../data/catalog'
import { findDestination } from '../../data/destinations'
import { isGroupPlan } from '../../data/itineraries'
import { visitorOrigin } from '../../lib/attribution'
import { namedPlace, usePublishedInterest, type Interest } from '../../lib/interest'
import { useLocation } from '../../lib/navigate'
import { parseLocation } from '../../lib/route'
import { interestMessage, whatsappHref } from '../../lib/whatsapp'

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

export function WhatsAppButton() {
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

  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={onClick}
      aria-label="WhatsApp JourneyCook"
      className="fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 inline-flex size-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_16px_40px_rgba(11,20,38,0.28)] ring-1 ring-black/5 transition-transform hover:scale-[1.03] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
    >
      <WhatsAppMark />
    </a>
  )
}

function WhatsAppMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7">
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.74.46 3.44 1.32 4.94L2 22l5.39-1.41a10.1 10.1 0 0 0 4.65 1.12h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2zm5.76 14.04c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.12.1-1.81-.11-.41-.13-.95-.31-1.63-.61-2.87-1.24-4.74-4.13-4.88-4.32-.14-.19-1.16-1.54-1.16-2.94s.73-2.08 1-2.37c.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.57.8 1.97.87 2.11.07.15.12.32.02.51-.09.19-.14.31-.28.48-.14.16-.29.36-.42.49-.14.13-.28.27-.12.53.16.26.71 1.17 1.52 1.9 1.05.93 1.93 1.22 2.2 1.36.28.14.44.12.6-.07.16-.19.69-.8.87-1.08.19-.27.37-.23.62-.14.26.09 1.62.76 1.9.9.28.14.46.2.53.32.07.12.07.68-.17 1.36z"
      />
    </svg>
  )
}
