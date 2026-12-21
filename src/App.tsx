import { useEffect } from 'react'
import { Footer } from './components/layout/Footer'
import { Navbar } from './components/layout/Navbar'
import { CrmDesk } from './components/crm/CrmDesk'
import { brand } from './config/brand'
import { DashboardPage } from './components/traveler/DashboardPage'
import { LoginPage } from './components/traveler/LoginPage'
import { DestinationPage } from './components/portal/DestinationPage'
import { DestinationsPage } from './components/portal/DestinationsPage'
import { CruisesPage } from './components/portal/CruisesPage'
import { EnquirePage } from './components/portal/EnquirePage'
import { GroupsPage } from './components/portal/GroupsPage'
import { HomePage } from './components/portal/HomePage'
import { Link, wrap } from './components/portal/Link'
import { OffersPage } from './components/portal/OffersPage'
import { PackagePage } from './components/portal/PackagePage'
import { PackagesPage } from './components/portal/PackagesPage'
import { WhatsAppButton } from './components/portal/WhatsAppButton'
import { findPackage } from './data/catalog'
import { findDestination } from './data/destinations'
import { navigate, useLocation } from './lib/navigate'
import { parseLocation } from './lib/route'

function App() {
  const loc = useLocation()
  const url = new URL(loc, 'http://journeycook.local')
  const view = parseLocation(url.pathname, url.search)
  // Pages that open on a full-bleed photo, with the nav floating over it
  const immersive =
    view.page === 'home' ||
    view.page === 'groups' ||
    (view.page === 'destination' && Boolean(findDestination(view.slug))) ||
    (view.page === 'package' && Boolean(findPackage(view.slug)))

  useEffect(() => {
    const current = parseLocation(url.pathname, url.search)
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    if (description && !description.dataset.site) description.dataset.site = description.content
    const describe = (text?: string) => {
      if (description) description.content = text ?? description.dataset.site ?? ''
    }
    if (current.page === 'package') {
      const item = findPackage(current.slug)
      document.title = item ? `${item.title} — JourneyCook` : 'Trip not listed — JourneyCook'
      describe(item?.summary)
      return
    }
    if (current.page === 'destination') {
      const place = findDestination(current.slug)
      document.title = place ? `${place.name} trips, best time and visa — JourneyCook` : 'Destination not listed — JourneyCook'
      describe(place ? `${place.tagline} Best months, where to land, the visa for an Indian passport, and trips to start from.` : undefined)
      return
    }
    describe()
    const titles = {
      home: 'JourneyCook — Holidays planned by people, priced in the open',
      packages: 'Trips — JourneyCook',
      offers: 'Offers — JourneyCook',
      cruises: 'Cruises — JourneyCook',
      groups: 'Group, incentive and corporate travel — JourneyCook',
      destinations: 'Destinations — JourneyCook',
      enquire: 'Ask the desk — JourneyCook',
      crm: `${brand.productName} — ${brand.name}`,
      login: 'Sign in — JourneyCook',
      dashboard: 'Your dashboard — JourneyCook',
      trips: 'Your dashboard — JourneyCook',
      'not-found': 'Not found — JourneyCook',
    } as const
    document.title = titles[current.page]
  }, [loc, url.pathname, url.search])

  const legacyToken = view.page === 'trips' ? view.token : ''
  // Keep legacy /trips URLs (and emailed ?token=... links) redirecting smoothly to /dashboard.
  useEffect(() => {
    if (view.page !== 'trips') return
    const next = legacyToken ? `/dashboard?token=${encodeURIComponent(legacyToken)}` : '/dashboard'
    navigate(next, { replace: true })
  }, [view.page, legacyToken])

  if (view.page === 'crm') return <CrmDesk />

  return (
    <div className="relative min-h-screen bg-background">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-card focus:px-4 focus:py-3"
      >
        Skip to content
      </a>
      <Navbar immersive={immersive} />
      <main id="content">
        <div className={immersive ? '' : 'pt-[var(--nav-height)]'}>
          {view.page === 'home' && <HomePage />}
          {view.page === 'packages' && (
            <PackagesPage key={`${view.q}-${view.region}`} q={view.q} region={view.region} />
          )}
          {view.page === 'package' && <PackagePage slug={view.slug} />}
          {view.page === 'offers' && <OffersPage />}
          {view.page === 'cruises' && <CruisesPage />}
          {view.page === 'groups' && <GroupsPage />}
          {view.page === 'destinations' && <DestinationsPage key={view.entry} entry={view.entry} />}
          {view.page === 'destination' && <DestinationPage key={view.slug} slug={view.slug} />}
          {view.page === 'login' && <LoginPage verified={view.verified} next={view.next} />}
          {(view.page === 'dashboard' || view.page === 'trips') && (
            <DashboardPage token={view.token} initialTab={view.page === 'dashboard' ? view.tab : 'trips'} />
          )}
          {view.page === 'enquire' && (
            <EnquirePage
              key={`${view.slug ?? ''}-${view.offer ?? ''}-${view.month ?? ''}-${view.where ?? ''}`}
              slug={view.slug}
              offerId={view.offer}
              when={view.month}
              party={view.travelers}
              place={view.where}
            />
          )}
          {view.page === 'not-found' && (
            <div className={`${wrap} py-20`}>
              <h1 className="font-display text-4xl text-primary">That page is not on the desk</h1>
              <p className="mt-4 text-base text-secondary">
                The packages and offers are still listed.
              </p>
              <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-sm text-navy">
                Back home
              </Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  )
}

export default App
