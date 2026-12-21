import { ArrowRight, ChevronDown, Menu, UserRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { destinationGroups, destinations } from '../../data/destinations'
import { useTravelerAuth } from '../../lib/travelerClient'
import { Link } from '../portal/Link'

const links = [
  { label: 'Trips', href: '/packages' },
  { label: 'Cruises', href: '/cruises' },
  { label: 'Groups & B2B', href: '/groups' },
  { label: 'Offers', href: '/offers' },
]

/**
 * The bar is always a light pill so the full-colour logo reads on any page.
 * On `immersive` pages (full-bleed photo heroes) it sits lighter until scroll.
 */
export function Navbar({ immersive = false }: { immersive?: boolean }) {
  const auth = useTravelerAuth()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const closeTimer = useRef<number | undefined>(undefined)
  const hoverOpenedAt = useRef(0)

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
              onClick={() => {
                // A mouse click lands right after hover has opened the menu; keep it open.
                if (Date.now() - hoverOpenedAt.current < 600) return
                setMenuOpen((open) => !open)
              }}
              className="inline-flex min-h-11 items-center gap-1 rounded-full px-4 text-sm font-medium text-primary/80 transition-colors duration-200 hover:text-primary"
            >
              Destinations
              <ChevronDown className={`size-4 transition-transform duration-200 ${menuOpen ? 'rotate-180' : ''}`} aria-hidden />
            </button>
          </div>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={close}
              className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium text-primary/80 transition-colors duration-200 hover:text-primary"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href={auth.email ? '/dashboard' : '/login'}
            onClick={close}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-primary/80 transition-colors duration-200 hover:text-primary"
          >
            <UserRound className="size-4" aria-hidden />
            {auth.email ? 'Dashboard' : 'Sign in'}
          </Link>
          <Link
            href="/enquire"
            onClick={close}
            className="ml-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy"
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
            className="absolute top-full left-1/2 hidden w-[min(64rem,calc(100vw-3rem))] -translate-x-1/2 pt-3 md:block"
          >
            <div className="grid grid-cols-[1fr_1fr_1fr_15rem] gap-8 rounded-[1.75rem] bg-white p-8 text-primary shadow-[0_30px_80px_rgba(11,20,38,0.18)]">
              {destinationGroups.map((group) => (
                <div key={group.id}>
                  <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{group.title}</p>
                  <ul className="mt-4 grid gap-1">
                    {destinations
                      .filter((place) => place.group === group.id)
                      .map((place) => (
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
                      ))}
                  </ul>
                </div>
              ))}
              <Link
                href="/destinations?entry=easy"
                onClick={close}
                className="group relative flex flex-col justify-end overflow-hidden rounded-2xl bg-ink p-5 text-white"
              >
                <img
                  src={destinations.find((place) => place.slug === 'thailand')?.image.replace('w=1800', 'w=600')}
                  alt=""
                  className="photo-zoom absolute inset-0 h-full w-full object-cover opacity-60"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" aria-hidden />
                <span className="relative font-display text-2xl leading-tight">No visa to apply for</span>
                <span className="relative mt-1 text-xs text-white/80">Visa-free or on arrival for Indian passports</span>
                <span className="relative mt-3 inline-flex items-center gap-1 text-sm font-semibold">
                  See them <ArrowRight className="size-3.5" aria-hidden />
                </span>
              </Link>
              <div className="col-span-4 -mt-2 flex items-center justify-between border-t border-subtle pt-4">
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
          {destinationGroups.map((group) => (
            <div key={group.id} className="mb-5">
              <p className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{group.title}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {destinations
                  .filter((place) => place.group === group.id)
                  .map((place) => (
                    <Link
                      key={place.slug}
                      href={`/destinations/${place.slug}`}
                      onClick={close}
                      className="inline-flex min-h-10 items-center rounded-full border border-primary/10 px-3.5 text-sm text-primary"
                    >
                      {place.name}
                    </Link>
                  ))}
              </div>
            </div>
          ))}
          <div className="flex flex-col border-t border-subtle pt-3">
            {[{ label: 'All destinations', href: '/destinations' }, ...links, { label: auth.email ? 'My dashboard' : 'Sign in', href: auth.email ? '/dashboard' : '/login' }].map((link) => (
              <Link key={link.href} href={link.href} onClick={close} className="flex min-h-12 items-center text-base font-medium text-primary">
                {link.label}
              </Link>
            ))}
            <Link
              href="/enquire"
              onClick={close}
              className="mt-3 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white"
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
