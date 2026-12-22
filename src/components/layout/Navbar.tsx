import {
  ArrowRight,
  ChevronDown,
  Compass,
  Luggage,
  MapPinned,
  Menu,
  Ship,
  Tag,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { destinations } from '../../data/destinations'
import { useLocation } from '../../lib/navigate'
import { useTravelerAuth } from '../../lib/travelerClient'
import { Link } from '../portal/Link'

const links = [
  { label: 'Trips', href: '/packages', icon: Luggage },
  { label: 'Cruises', href: '/cruises', icon: Ship },
  { label: 'Groups & B2B', href: '/groups', icon: Users },
  { label: 'Offers', href: '/offers', icon: Tag },
]

const menuColumns = [
  { title: 'Islands', slugs: ['maldives', 'sri-lanka', 'bali', 'mauritius'] },
  { title: 'Nearby', slugs: ['bhutan', 'thailand', 'vietnam', 'dubai', 'singapore'] },
  { title: 'Further out', slugs: ['japan', 'italy', 'switzerland', 'turkey', 'greece'] },
]

function pathOf(loc: string) {
  return loc.split('?')[0].replace(/\/+$/, '') || '/'
}

function routeMatches(href: string, path: string) {
  if (href === '/packages') return path === '/packages' || path.startsWith('/packages/')
  if (href === '/groups') return path === '/groups' || path === '/corporate' || path === '/b2b'
  if (href === '/destinations') return path === '/destinations' || path.startsWith('/destinations/')
  return path === href
}

function navItemClass(active: boolean) {
  return `inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm transition-colors duration-200 ${
    active ? 'bg-navy/10 font-semibold text-navy' : 'font-medium text-primary/80 hover:bg-navy/5 hover:text-navy'
  }`
}

/**
 * The bar is always a light pill so the full-colour logo reads on any page.
 * On `immersive` pages (full-bleed photo heroes) it sits lighter until scroll.
 */
export function Navbar({ immersive = false }: { immersive?: boolean }) {
  const auth = useTravelerAuth()
  const path = pathOf(useLocation())
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const hoverOpenedAt = useRef(0)
  const destinationsActive = routeMatches('/destinations', path)
  const accountHref = auth.email ? '/dashboard' : '/login'
  const accountActive = routeMatches(accountHref, path) || routeMatches('/trips', path)
  const enquireActive = routeMatches('/enquire', path)

  useEffect(() => {
    const onRoute = () => {
      setMobileOpen(false)
      setMenuOpen(false)
    }
    window.addEventListener('popstate', onRoute)
    return () => window.removeEventListener('popstate', onRoute)
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  useEffect(() => {
    if (!mobileOpen && !menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen, menuOpen])

  const close = () => {
    setMobileOpen(false)
    setMenuOpen(false)
  }
  const openMenu = () => {
    window.clearTimeout(closeTimer.current)
    if (!menuOpen) hoverOpenedAt.current = Date.now()
    setMenuOpen(true)
  }
  const scheduleClose = () => {
    window.clearTimeout(closeTimer.current)
    closeTimer.current = window.setTimeout(() => setMenuOpen(false), 140)
  }

  const resting = immersive && !scrolled && !mobileOpen && !menuOpen

  return (
    <header className="fixed inset-x-0 top-0 z-40 px-3 pt-3 font-nav sm:px-4 lg:px-6">
      <nav
        className={`relative mx-auto flex h-[calc(var(--nav-height)-1.35rem)] w-full max-w-7xl items-center justify-between rounded-full px-4 transition-[background-color,box-shadow,color] duration-300 lg:px-6 ${
          resting
            ? 'bg-white/85 text-primary shadow-[0_10px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl'
            : 'bg-white/95 text-primary shadow-[0_10px_40px_rgba(11,20,38,0.1)] backdrop-blur-xl'
        }`}
        aria-label="Main"
      >
        <Link href="/" onClick={close} className="flex h-full items-center" aria-label="JourneyCook, home">
          <img
            src="/assets/logos/JC - No bg.png"
            alt=""
            width={801}
            height={311}
            className="h-11 w-auto object-contain sm:h-12"
          />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          <div onMouseEnter={openMenu} onMouseLeave={scheduleClose}>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="destinations-menu"
              aria-current={destinationsActive ? 'page' : undefined}
              onClick={() => {
                // A mouse click lands right after hover has opened the menu; keep it open.
                if (Date.now() - hoverOpenedAt.current < 600) return
                setMenuOpen((open) => !open)
              }}
              className={`${navItemClass(destinationsActive || menuOpen)} whitespace-nowrap`}
            >
              <MapPinned className="size-4" aria-hidden />
              Destinations
              <ChevronDown className={`size-4 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} aria-hidden />
            </button>
          </div>
          {links.map((link) => {
            const active = routeMatches(link.href, path)
            const Icon = link.icon
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={close}
                aria-current={active ? 'page' : undefined}
                className={`${navItemClass(active)} whitespace-nowrap`}
              >
                <Icon className="size-4" aria-hidden />
                {link.label}
              </Link>
            )
          })}
          <Link
            href={accountHref}
            onClick={close}
            aria-current={accountActive ? 'page' : undefined}
            className={`${navItemClass(accountActive)} whitespace-nowrap`}
          >
            <UserRound className="size-4" aria-hidden />
            {auth.email ? 'Dashboard' : 'Sign in'}
          </Link>
          <Link
            href="/enquire"
            onClick={close}
            aria-current={enquireActive ? 'page' : undefined}
            className={`ml-2 inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-semibold text-white transition-colors duration-200 ${
              enquireActive ? 'bg-navy' : 'bg-ink hover:bg-navy'
            }`}
          >
            Plan my trip
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex size-11 cursor-pointer items-center justify-center md:hidden"
          onClick={() => setMobileOpen((open) => !open)}
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>

        {menuOpen && (
          <div
            id="destinations-menu"
            onMouseEnter={openMenu}
            onMouseLeave={scheduleClose}
            className="absolute top-full left-1/2 hidden w-[min(76rem,calc(100vw-2rem))] -translate-x-1/2 pt-3 md:block"
          >
            <div className="grid grid-cols-[repeat(3,minmax(0,1fr))_minmax(10.5rem,13rem)_minmax(10.5rem,13rem)] gap-6 rounded-[1.75rem] bg-white p-7 text-primary shadow-[0_30px_80px_rgba(11,20,38,0.18)]">
              {menuColumns.map((column) => (
                <div key={column.title}>
                  <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{column.title}</p>
                  <ul className="mt-4 grid gap-1">
                    {column.slugs.map((slug) => {
                      const place = destinations.find((item) => item.slug === slug)
                      if (!place) return null
                      return (
                        <li key={place.slug}>
                          <Link
                            href={`/destinations/${place.slug}`}
                            onClick={close}
                            className="group flex items-center gap-3 rounded-xl px-2 py-1.5 transition-colors hover:bg-background"
                          >
                            <img src={place.image.replace('w=1800', 'w=96')} alt="" className="size-8 rounded-lg object-cover" />
                            <span className="text-sm font-medium">{place.name}</span>
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
              <MenuTile
                href="/destinations?entry=easy"
                image={destinations.find((place) => place.slug === 'thailand')?.image}
                title="No visa to apply for"
                detail="Visa-free or on arrival for Indian passports"
                action="See them"
                onClick={close}
              />
              <MenuTile
                href="/offers"
                image={destinations.find((place) => place.slug === 'maldives')?.image}
                title="Offers with a date"
                detail="Open departures the desk is taking now"
                action="See offers"
                onClick={close}
              />
              <div className="col-span-5 -mt-1 flex items-center justify-between border-t border-subtle pt-4">
                <p className="text-sm text-secondary">Somewhere not listed? The desk plans it too.</p>
                <Link href="/destinations" onClick={close} className="text-sm font-semibold text-navy">
                  All destinations
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      {mobileOpen && (
        <div className="mx-auto mt-2 max-h-[calc(100dvh-var(--nav-height)-1rem)] max-w-7xl overflow-y-auto rounded-[1.75rem] bg-white px-5 py-5 shadow-[0_30px_80px_rgba(11,20,38,0.18)] md:hidden">
          {menuColumns.map((column) => (
            <div key={column.title} className="mb-5">
              <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{column.title}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {column.slugs.map((slug) => {
                  const place = destinations.find((item) => item.slug === slug)
                  if (!place) return null
                  return (
                    <Link
                      key={place.slug}
                      href={`/destinations/${place.slug}`}
                      onClick={close}
                      className="inline-flex min-h-10 items-center rounded-full border border-primary/10 px-3.5 text-sm text-primary"
                    >
                      {place.name}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="flex flex-col border-t border-subtle pt-3">
            {[
              { label: 'All destinations', href: '/destinations', icon: Compass },
              ...links,
              { label: auth.email ? 'My dashboard' : 'Sign in', href: accountHref, icon: UserRound },
            ].map((link) => {
              const active = routeMatches(link.href, path)
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={close}
                  aria-current={active ? 'page' : undefined}
                  className={`flex min-h-12 items-center gap-2 text-base transition-colors ${
                    active ? 'font-semibold text-navy' : 'font-medium text-primary hover:text-navy'
                  }`}
                >
                  <Icon className="size-4" aria-hidden />
                  {link.label}
                </Link>
              )
            })}
            <Link
              href="/enquire"
              onClick={close}
              aria-current={enquireActive ? 'page' : undefined}
              className={`mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-full text-sm font-semibold text-white ${
                enquireActive ? 'bg-navy' : 'bg-ink'
              }`}
            >
              Plan my trip
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}

function MenuTile({
  href,
  image,
  title,
  detail,
  action,
  onClick,
}: {
  href: string
  image?: string
  title: string
  detail: string
  action: string
  onClick: () => void
}) {
  return (
    <Link href={href} onClick={onClick} className="group relative flex min-h-72 flex-col justify-end overflow-hidden rounded-2xl bg-ink p-5 text-white">
      <img src={image?.replace('w=1800', 'w=600')} alt="" className="photo-zoom absolute inset-0 h-full w-full object-cover opacity-60" />
      <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" aria-hidden />
      <span className="relative font-display text-2xl leading-tight">{title}</span>
      <span className="relative mt-1 text-xs text-white/80">{detail}</span>
      <span className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold">
        {action} <ArrowRight className="size-3.5" aria-hidden />
      </span>
    </Link>
  )
}
