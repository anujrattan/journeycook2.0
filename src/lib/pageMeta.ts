import { allTrips, findPackage } from '../data/catalog'
import { destinations, findDestination } from '../data/destinations'
import { POLICIES } from '../data/policies'
import type { PortalView } from './route'

/** The title, description and picture of each public page. Used in the browser and for the pages search engines and WhatsApp read. */

export const SITE = 'https://journeycook.com'
export const SHARE_IMAGE = `${SITE}/assets/share/journeycook.jpg`

export type PageMeta = { title: string; description: string; image: string; imageAlt: string; path: string; listed: boolean }

const HOME = 'JourneyCook plans holidays across India, Asia, and Europe: named hotels, the route night by night, and a per-person price, usually within six hours.'
const page = (path: string, title: string, description = HOME, listed = true): PageMeta => ({
  title,
  description,
  image: SHARE_IMAGE,
  imageAlt: 'JourneyCook. Holidays planned by people, priced in the open.',
  path,
  listed,
})

/** 1200 by 630 is the size WhatsApp, Facebook and LinkedIn show whole. */
const photo = (image: string) => (image.includes('images.unsplash.com') ? `${image.split('?')[0]}?auto=format&fm=jpg&fit=crop&w=1200&h=630&q=70` : new URL(image, SITE).toString())

export function pageMeta(view: PortalView): PageMeta {
  switch (view.page) {
    case 'home':
      return page('/', 'JourneyCook — Holidays planned by people, priced in the open')
    case 'packages':
      return page('/packages', 'Trips — JourneyCook', 'Ready-made holidays with the hotels named, the route night by night and a starting price per person. Change anything you like.')
    case 'package': {
      const item = findPackage(view.slug)
      if (!item) return page(`/packages/${view.slug}`, 'Trip not listed — JourneyCook', HOME, false)
      return { ...page(`/packages/${item.slug}`, `${item.title} — JourneyCook`, item.summary), image: photo(item.image), imageAlt: item.imageAlt }
    }
    case 'offers':
      return page('/offers', 'Offers — JourneyCook', 'Current JourneyCook offers and the trips they apply to.')
    case 'cruises':
      return page('/cruises', 'Cruises — JourneyCook', 'Sailings where the cruise fare is part of the price, planned with the nights on land.')
    case 'groups':
      return page('/groups', 'Group, incentive and corporate travel — JourneyCook', 'Offsites, incentive trips, conferences and family groups, planned by the same desk from the first call to the flight home.')
    case 'destinations':
      return page('/destinations', 'Destinations — JourneyCook', 'Where to go and when, with the visa an Indian passport needs, the best months and trips to start from.')
    case 'destination': {
      const place = findDestination(view.slug)
      if (!place) return page(`/destinations/${view.slug}`, 'Destination not listed — JourneyCook', HOME, false)
      return {
        ...page(`/destinations/${place.slug}`, `${place.name} trips, best time and visa — JourneyCook`, `${place.tagline} Best months, where to land, the visa for an Indian passport, and trips to start from.`),
        image: photo(place.image),
        imageAlt: place.imageAlt,
      }
    }
    case 'enquire':
      return page('/enquire', 'Plan my trip — JourneyCook', 'Tell the desk where and when. A person writes back, usually within six hours, with the route, the hotels and a price per person.')
    case 'contact':
      return page('/contact', 'Contact us — JourneyCook', 'Call, WhatsApp or email the JourneyCook desk, or tell us about your trip and a person writes back.')
    case 'policy': {
      const policy = POLICIES.find((item) => item.id === view.id)!
      return page(policy.path, `${policy.title} — JourneyCook`, policy.summary)
    }
    case 'login':
      return page('/login', 'Sign in — JourneyCook', HOME, false)
    case 'reset-password':
      return page('/reset-password', 'Choose a new password — JourneyCook', HOME, false)
    case 'dashboard':
    case 'trips':
      return page('/dashboard', 'Your dashboard — JourneyCook', HOME, false)
    case 'crm':
      return page('/crm', 'Staff sign-in', HOME, false)
    case 'not-found':
      return page('/', 'Not found — JourneyCook', HOME, false)
  }
}

/** Every public page, for the sitemap and the pre-written pages. */
export function publicPages(): PageMeta[] {
  const views: PortalView[] = [
    { page: 'home' },
    { page: 'packages', q: '', region: '' },
    { page: 'destinations', entry: '' },
    { page: 'offers' },
    { page: 'cruises' },
    { page: 'groups' },
    { page: 'enquire', slug: null, offer: null, month: null, travelers: null, where: null },
    { page: 'contact' },
    ...POLICIES.map((policy): PortalView => ({ page: 'policy', id: policy.id })),
    ...allTrips().map((item): PortalView => ({ page: 'package', slug: item.slug })),
    ...destinations.map((place): PortalView => ({ page: 'destination', slug: place.slug })),
  ]
  return views.map(pageMeta)
}

/** Pages people open directly that must stay out of search results. */
export function privatePages(): PageMeta[] {
  return [
    pageMeta({ page: 'login', verified: false, forgot: false, next: '' }),
    pageMeta({ page: 'reset-password', token: '' }),
    pageMeta({ page: 'dashboard', token: '', tab: '' }),
    pageMeta({ page: 'crm', stage: '', q: '', id: '', due: false }),
  ]
}
