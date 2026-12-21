import {
  Bookmark,
  ChevronDown,
  Compass,
  ExternalLink,
  FileText,
  FolderLock,
  Home,
  LogOut,
  MessageCircle,
  PlaneTakeoff,
  Plus,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '../portal/Link'
import { interestMessage, whatsappHref } from '../../lib/whatsapp'

export type DashboardTab = 'overview' | 'trips' | 'enquiries' | 'saved' | 'documents' | 'travelers' | 'profile'

type NavItem = {
  id: DashboardTab
  label: string
  shortLabel: string
  icon: LucideIcon
  badge?: number
  highlight?: boolean
  hideMobile?: boolean
}

function initialsOf(name: string, email: string): string {
  const source = name.trim() || email.split('@')[0] || 'T'
  const parts = source.split(/[\s._-]+/).filter(Boolean)
  if (parts.length > 1) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

export function TravelerShell({
  tab,
  title,
  name,
  email,
  isDemo,
  counts,
  onTab,
  onSignOut,
  children,
}: {
  tab: DashboardTab
  title: string
  name: string
  email: string
  isDemo: boolean
  counts: { actions: number; trips: number; enquiries: number; saved: number; documents: number; travelers: number }
  onTab: (next: DashboardTab) => void
  onSignOut: () => void
  children: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      triggerRef.current?.focus()
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const items: NavItem[] = [
    { id: 'overview', label: 'Overview', shortLabel: 'Home', icon: Home, badge: counts.actions, highlight: counts.actions > 0 },
    { id: 'trips', label: 'My trips', shortLabel: 'Trips', icon: PlaneTakeoff, badge: counts.trips },
    { id: 'enquiries', label: 'Enquiries', shortLabel: 'Enquiries', icon: FileText, badge: counts.enquiries, hideMobile: true },
    { id: 'saved', label: 'Saved & compare', shortLabel: 'Saved', icon: Bookmark, badge: counts.saved },
    { id: 'documents', label: 'Documents', shortLabel: 'Docs', icon: FolderLock, badge: counts.documents },
    { id: 'travelers', label: 'Travelers', shortLabel: 'Travelers', icon: Users, badge: counts.travelers, hideMobile: true },
    { id: 'profile', label: 'Profile', shortLabel: 'Profile', icon: UserRound },
  ]

  const mobileItems = items.filter((item) => !item.hideMobile)
  const supportHref = whatsappHref(interestMessage({ kind: 'trip' }))
  const avatarText = initialsOf(name, email)

  return (
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <a
        href="#content"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-primary/[0.07] bg-white lg:flex">
        <div className="flex h-[4.5rem] items-center justify-center px-5">
          <Link href="/" className="flex items-center justify-center" aria-label="JourneyCook, home">
            <img
              src="/assets/logos/JC - No bg.png"
              alt="JourneyCook"
              width={801}
              height={311}
              className="h-11 w-auto object-contain"
            />
          </Link>
        </div>

        <div className="px-4 pt-1 pb-3">
          <Link
            href="/enquire"
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy"
          >
            <Plus className="size-4" aria-hidden />
            Plan a new trip
          </Link>
        </div>

        <nav className="grid gap-0.5 px-3 pt-2" aria-label="Dashboard">
          {items.map((item) => {
            const active = tab === item.id
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => onTab(item.id)}
                className={`flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 text-sm transition-colors duration-150 ${
                  active
                    ? 'bg-sand/90 font-semibold text-primary'
                    : 'font-medium text-secondary hover:bg-background hover:text-primary'
                }`}
              >
                <Icon className={`size-[18px] shrink-0 ${active ? 'text-accent-dark' : 'text-secondary'}`} aria-hidden />
                <span className="truncate">{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span
                    className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                      item.highlight ? 'bg-accent text-white' : 'bg-background text-secondary'
                    }`}
                  >
                    {item.badge}
                    <span className="sr-only">{item.highlight ? ' need your attention' : ''}</span>
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>

        <div className="mt-auto grid gap-1 border-t border-primary/[0.07] p-3">
          <Link
            href="/packages"
            className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-secondary transition-colors hover:bg-background hover:text-primary"
          >
            <Compass className="size-[18px] shrink-0" aria-hidden />
            Browse holidays
          </Link>
          <a
            href={supportHref}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-10 items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-secondary transition-colors hover:bg-background hover:text-primary"
          >
            <MessageCircle className="size-[18px] shrink-0 text-[#25D366]" aria-hidden />
            Ask an advisor
          </a>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Minimal app header — no marketing nav links */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-primary/[0.07] bg-white/95 px-4 backdrop-blur lg:h-[4.5rem] lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="shrink-0 lg:hidden" aria-label="JourneyCook, home">
              <img
                src="/assets/logos/JC - No bg.png"
                alt=""
                width={801}
                height={311}
                className="h-9 w-auto object-contain"
              />
            </Link>
            <span className="hidden truncate text-sm font-semibold text-primary lg:block">{title}</span>
            {isDemo ? (
              <span className="hidden rounded-full bg-sand px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-accent-dark uppercase sm:inline-flex">
                Demo account
              </span>
            ) : null}
          </div>

          <div className="relative" ref={menuRef}>
            <button
              ref={triggerRef}
              type="button"
              aria-expanded={menuOpen}
              aria-label={`Account menu, ${name}`}
              onClick={() => setMenuOpen((value) => !value)}
              className="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-full py-1 pr-2.5 pl-1 transition-colors hover:bg-background"
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                {avatarText}
              </span>
              <span className="hidden max-w-36 truncate text-sm font-semibold text-primary sm:block">{name}</span>
              <ChevronDown className={`hidden size-4 text-secondary transition-transform sm:block ${menuOpen ? 'rotate-180' : ''}`} aria-hidden />
            </button>

            {menuOpen ? (
              <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-primary/[0.08] bg-white p-1.5 shadow-[0_20px_50px_rgba(11,20,38,0.14)]">
                <div className="border-b border-subtle px-3.5 pt-2.5 pb-3">
                  <p className="truncate text-sm font-semibold text-primary">{name}</p>
                  <p className="truncate text-xs text-secondary">{email}</p>
                </div>
                <div className="grid gap-0.5 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onTab('enquiries')
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-primary hover:bg-background lg:hidden"
                  >
                    <FileText className="size-4 text-secondary" aria-hidden />
                    Enquiries
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onTab('documents')
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-primary hover:bg-background"
                  >
                    <FolderLock className="size-4 text-secondary" aria-hidden />
                    Document vault
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onTab('travelers')
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-primary hover:bg-background"
                  >
                    <Users className="size-4 text-secondary" aria-hidden />
                    Saved travelers
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onTab('profile')
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-primary hover:bg-background"
                  >
                    <UserRound className="size-4 text-secondary" aria-hidden />
                    Profile & preferences
                  </button>
                  <Link
                    href="/enquire"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium text-primary hover:bg-background lg:hidden"
                  >
                    <Plus className="size-4 text-secondary" aria-hidden />
                    Plan a new trip
                  </Link>
                  <Link
                    href="/"
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-10 items-center gap-2.5 rounded-xl px-3.5 text-sm font-medium text-primary hover:bg-background"
                  >
                    <ExternalLink className="size-4 text-secondary" aria-hidden />
                    Explore website
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onSignOut()
                    }}
                    className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3.5 text-left text-sm font-medium text-accent-dark hover:bg-background"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </header>

        {/* Page body */}
        <main id="content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-10 outline-none sm:px-6 lg:px-8 lg:pt-8">
          {children}
        </main>

        {/* Minimal app-style footer (distinct from marketing footer) */}
        <footer className="mt-auto border-t border-primary/[0.07] bg-white/60 px-4 py-5 pb-24 text-xs text-secondary sm:px-6 lg:px-8 lg:pb-5">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-secondary">
              © {new Date().getFullYear()} JourneyCook · Traveler Portal
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={supportHref} target="_blank" rel="noreferrer" className="font-medium text-primary hover:text-navy">
                WhatsApp desk
              </a>
              <Link href="/packages" className="hover:text-primary">
                Browse packages
              </Link>
              <Link href="/destinations" className="hover:text-primary">
                Destinations
              </Link>
              <Link href="/enquire" className="hover:text-primary">
                Contact desk
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Dashboard"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-primary/[0.08] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {mobileItems.map((item) => {
          const active = tab === item.id
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onTab(item.id)}
              className={`relative flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] transition-colors ${
                active ? 'font-semibold text-primary' : 'font-medium text-secondary'
              }`}
            >
              {active ? <span aria-hidden className="absolute top-0 h-0.5 w-8 rounded-full bg-accent-dark" /> : null}
              <span className="relative">
                <Icon className={`size-5 ${active ? 'text-accent-dark' : 'text-secondary'}`} aria-hidden />
                {item.highlight ? (
                  <span className="absolute -top-1 -right-2 inline-flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-white ring-2 ring-white">
                    {item.badge}
                    <span className="sr-only"> need your attention</span>
                  </span>
                ) : null}
              </span>
              {item.shortLabel}
            </button>
          )
        })}
      </nav>
    </div>
  )
}

/** Shown while the session is checked, so the page never flashes blank. */
export function TravelerShellSkeleton() {
  return (
    <div aria-busy="true" aria-label="Opening your dashboard" className="min-h-dvh bg-background lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden h-dvh flex-col border-r border-primary/[0.07] bg-white p-4 lg:flex">
        <div className="flex h-[3.5rem] items-center justify-center">
          <img src="/assets/logos/JC - No bg.png" alt="" width={801} height={311} className="h-11 w-auto object-contain" />
        </div>
        <div className="mt-3 h-11 animate-pulse rounded-full bg-primary/[0.06] motion-reduce:animate-none" />
        <div className="mt-6 grid gap-2">
          {[0, 1, 2, 3, 4, 5].map((key) => (
            <div key={key} className="h-10 animate-pulse rounded-xl bg-primary/[0.04] motion-reduce:animate-none" />
          ))}
        </div>
      </aside>
      <div className="min-w-0">
        <div className="flex h-16 items-center justify-between border-b border-primary/[0.07] bg-white px-4 lg:h-[4.5rem] lg:px-8">
          <img src="/assets/logos/JC - No bg.png" alt="" width={801} height={311} className="h-9 w-auto object-contain lg:hidden" />
          <span className="ml-auto size-9 animate-pulse rounded-full bg-primary/[0.06] motion-reduce:animate-none" />
        </div>
        <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="h-3 w-40 animate-pulse rounded bg-primary/[0.06] motion-reduce:animate-none" />
          <div className="mt-3 h-12 w-72 max-w-full animate-pulse rounded-xl bg-primary/[0.06] motion-reduce:animate-none" />
          <div className="mt-8 h-72 animate-pulse rounded-[1.75rem] bg-primary/[0.06] motion-reduce:animate-none" />
          <p className="sr-only">Opening your dashboard…</p>
        </div>
      </div>
    </div>
  )
}
