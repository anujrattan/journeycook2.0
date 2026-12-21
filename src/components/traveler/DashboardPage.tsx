import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock3,
  Download,
  FileText,
  FolderLock,
  MessageCircle,
  PlaneTakeoff,
  Printer,
  Scale,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { DOCUMENT_KINDS, PAYMENT_MODES, type TravelerTrip } from '../../../shared/journey'
import { findPackage, formatInr, routeLine, type TravelPackage } from '../../data/catalog'
import { findDestination } from '../../data/destinations'
import { navigate } from '../../lib/navigate'
import {
  actOnTrip,
  loadDashboardData,
  openTripLink,
  saveTravelerProfile,
  toggleSavedItem,
  travelerSignOut,
  TravelerSignedOut,
  updateTripSelfProfile,
  useTravelerAuth,
  type TravelerEnquiry,
} from '../../lib/travelerClient'
import { longDate, rupees } from '../../lib/tripFormat'
import { passportExpiryStatus } from '../../lib/passport'
import { openTravelerPrintView } from '../../lib/travelerPrint'
import { interestMessage, whatsappHref } from '../../lib/whatsapp'
import { Link } from '../portal/Link'
import { TravelersRosterTab, TripChecklistPanel, TripMessagesPanel } from './DashboardV2Panels'
import { DayPlan } from './DayPlan'
import { DocumentsVaultTab } from './DocumentsVault'
import { TravelerShell, type DashboardTab } from './TravelerShell'

type Tab = DashboardTab

const TAB_LABELS: Record<Tab, string> = {
  overview: 'Overview',
  trips: 'My trips',
  enquiries: 'Enquiries',
  saved: 'Saved & compare',
  documents: 'Documents',
  travelers: 'Travelers',
  profile: 'Profile',
}

const VALID_TABS: readonly Tab[] = ['overview', 'trips', 'enquiries', 'saved', 'documents', 'travelers', 'profile']

const panel = 'rounded-[1.75rem] bg-white shadow-[0_16px_40px_rgba(11,20,38,0.06)] ring-1 ring-primary/[0.05]'
const field =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/12 bg-background px-4 text-base text-primary transition-colors focus:border-navy focus:outline-none'
const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-45'
const quiet =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary/12 bg-white px-4 text-sm font-semibold text-primary transition-colors hover:border-primary/35 disabled:opacity-45'

function daysUntil(ymd: string): number {
  const today = new Date()
  const startToday = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())
  const target = Date.parse(`${ymd}T00:00:00Z`)
  return Math.round((target - startToday) / 86_400_000)
}

export function DashboardPage({ token, initialTab }: { token: string; initialTab: string }) {
  const auth = useTravelerAuth()
  const validTab = VALID_TABS.includes(initialTab as Tab) ? (initialTab as Tab) : 'overview'
  const [tab, setTab] = useState<Tab>(validTab)
  const [tokenHandled, setTokenHandled] = useState(!token)
  const [trips, setTrips] = useState<TravelerTrip[] | null>(null)
  const [enquiries, setEnquiries] = useState<TravelerEnquiry[]>([])
  const [selectedTripId, setSelectedTripId] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [compareSlugs, setCompareSlugs] = useState<string[]>([])

  // Exchange emailed magic-link tokens transparently on arrival.
  useEffect(() => {
    if (!token) return
    let cancelled = false
    openTripLink(token)
      .then(() => {
        if (cancelled) return
        setTokenHandled(true)
        navigate('/dashboard?tab=trips', { replace: true })
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setError(reason instanceof Error ? reason.message : 'That link has expired. Please sign in.')
        setTokenHandled(true)
        navigate('/login', { replace: true })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  // Redirect signed-out visitors to /login once session check resolves.
  useEffect(() => {
    if (!tokenHandled || !auth.ready) return
    if (!auth.email) {
      navigate('/login?next=%2Fdashboard', { replace: true })
    }
  }, [tokenHandled, auth.ready, auth.email])

  // Fetch trips & enquiries for the verified traveler email.
  useEffect(() => {
    if (!tokenHandled || !auth.email) return
    let cancelled = false
    loadDashboardData()
      .then((data) => {
        if (cancelled) return
        setTrips(data.trips)
        setEnquiries(data.enquiries)
        setSelectedTripId((current) => current || data.trips[0]?.id || '')
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof TravelerSignedOut) {
          navigate('/login?next=%2Fdashboard', { replace: true })
          return
        }
        setError(reason instanceof Error ? reason.message : 'Could not load your dashboard.')
      })
    return () => {
      cancelled = true
    }
  }, [tokenHandled, auth.email])

  const allTrips = useMemo(() => trips ?? [], [trips])
  const selectedTrip = allTrips.find((item) => item.id === selectedTripId) ?? allTrips[0] ?? null

  const actionsNeeded = useMemo(() => {
    const items: { targetTab: Tab; tripId?: string; title: string; detail: string }[] = []
    for (const trip of allTrips) {
      if (trip.phase === 'awaiting_approval') {
        items.push({ targetTab: 'trips', tripId: trip.id, title: `Approve itinerary for ${trip.title}`, detail: 'Review the day-by-day plan and confirm or ask for edits.' })
      } else if (trip.phase === 'quote_ready') {
        items.push({ targetTab: 'trips', tripId: trip.id, title: `Review quote for ${trip.title}`, detail: trip.quote?.amount ? `Total quoted: ${rupees(trip.quote.amount)}` : 'Quote is waiting for approval.' })
      }
      if (trip.balance !== null && trip.balance > 0) {
        items.push({ targetTab: 'trips', tripId: trip.id, title: `Balance due on ${trip.title}`, detail: `${rupees(trip.balance)} remaining.` })
      }
      const lastMessage = trip.messages[trip.messages.length - 1]
      if (lastMessage && lastMessage.sender === 'desk') {
        items.push({ targetTab: 'trips', tripId: trip.id, title: `New reply from advisor on ${trip.title}`, detail: lastMessage.text.slice(0, 120) })
      }
    }
    for (const person of auth.companions) {
      const status = passportExpiryStatus(person.passportExpiry)
      if (status.state === 'expired' || status.state === 'soon') {
        items.push({
          targetTab: 'travelers',
          title: `${person.name}: ${status.label}`,
          detail: 'Most international destinations require 6+ months passport validity.',
        })
      }
    }
    return items
  }, [allTrips, auth.companions])

  const upcomingTrip = useMemo(() => {
    return allTrips
      .filter((trip) => trip.start && daysUntil(trip.start) >= 0)
      .sort((a, b) => (a.start ?? '').localeCompare(b.start ?? ''))[0] ?? allTrips[0] ?? null
  }, [allTrips])

  const savedPackages = useMemo(
    () => auth.saved.filter((item) => item.kind === 'package').map((item) => findPackage(item.slug)).filter((item): item is TravelPackage => Boolean(item)),
    [auth.saved],
  )
  const savedDestinations = useMemo(
    () => auth.saved.filter((item) => item.kind === 'destination').map((item) => findDestination(item.slug)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [auth.saved],
  )
  const recentPackages = useMemo(
    () => auth.recent.filter((item) => item.kind === 'package').map((item) => findPackage(item.slug)).filter((item): item is TravelPackage => Boolean(item)),
    [auth.recent],
  )
  const compared = useMemo(
    () => compareSlugs.map((slug) => findPackage(slug)).filter((item): item is TravelPackage => Boolean(item)),
    [compareSlugs],
  )

  const totalDocs = useMemo(
    () => allTrips.reduce((sum, item) => sum + item.documents.length, 0) + auth.documents.length,
    [allTrips, auth.documents],
  )
  const selfDocs = useMemo(
    () => auth.documents.filter((doc) => (doc.holderId || 'self') === 'self'),
    [auth.documents],
  )
  const setupChecklist = useMemo(() => {
    const hasPhone = Boolean(auth.profile?.phone)
    const hasEmergency = Boolean(auth.profile?.emergencyName && auth.profile?.emergencyPhone)
    const hasPassportFront = selfDocs.some((d) => d.kind === 'passport_front')
    const hasPassportBack = selfDocs.some((d) => d.kind === 'passport_back')
    const hasGovId = selfDocs.some((d) => d.kind === 'national_id')
    return [
      { key: 'phone', label: 'Add your phone & departure city', done: hasPhone, target: 'profile' as Tab },
      { key: 'emergency', label: 'Save an emergency contact', done: hasEmergency, target: 'profile' as Tab },
      { key: 'id', label: 'Upload Government ID (Aadhaar / licence)', done: hasGovId, target: 'documents' as Tab },
      { key: 'passport', label: 'Upload Passport (front & back)', done: hasPassportFront && hasPassportBack, target: 'documents' as Tab },
    ]
  }, [auth.profile, selfDocs])
  const setupDone = setupChecklist.filter((item) => item.done).length
  const openEnquiries = useMemo(
    () => enquiries.filter((item) => !['Completed', 'Lost', 'Cancelled'].includes(item.status)).length,
    [enquiries],
  )

  function switchTab(next: Tab) {
    setTab(next)
    setError(null)
    setNotice(null)
    navigate(next === 'overview' ? '/dashboard' : `/dashboard?tab=${next}`, { replace: true, keepScroll: true })
  }

  function toggleCompare(slug: string) {
    setCompareSlugs((current) => {
      if (current.includes(slug)) return current.filter((item) => item !== slug)
      if (current.length >= 3) return [...current.slice(1), slug]
      return [...current, slug]
    })
  }

  if (!tokenHandled || !auth.ready || !auth.email) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-5">
        <p className="text-sm text-secondary">Opening your dashboard…</p>
      </div>
    )
  }

  const displayName = auth.profile?.firstName || auth.profile?.name || auth.email.split('@')[0]
  const fullDisplayName = auth.profile?.name || displayName

  return (
    <TravelerShell
      tab={tab}
      title={TAB_LABELS[tab]}
      name={fullDisplayName}
      email={auth.email}
      isDemo={Boolean(auth.profile?.isDemo)}
      counts={{
        actions: actionsNeeded.length,
        trips: allTrips.length,
        enquiries: openEnquiries,
        saved: auth.saved.length,
        documents: auth.documents.length,
        travelers: auth.companions.length,
      }}
      onTab={switchTab}
      onSignOut={() => {
        void travelerSignOut().finally(() => navigate('/', { replace: true }))
      }}
    >
      {tab === 'overview' ? (
        <header className="mb-6">
          <h1 className="font-display text-4xl leading-tight text-primary sm:text-5xl">
            Hello, {displayName}.
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {actionsNeeded.length > 0
              ? `You have ${actionsNeeded.length} ${actionsNeeded.length === 1 ? 'item' : 'items'} needing attention.`
              : 'Everything is up to date.'}
          </p>
        </header>
      ) : null}

      {error ? (
        <p role="alert" className="mb-5 rounded-2xl bg-accent/10 px-4 py-3 text-sm text-accent-dark">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mb-5 flex items-center gap-2 rounded-2xl bg-sand/80 px-4 py-3 text-sm text-primary">
          <CheckCircle2 className="size-4 shrink-0 text-navy" aria-hidden />
          {notice}
        </p>
      ) : null}

      <div>
        {tab === 'overview' ? (
          <div className="grid gap-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <StatCard icon={PlaneTakeoff} label="Active trips" value={allTrips.length} onClick={() => switchTab('trips')} />
              <StatCard icon={FileText} label="Open enquiries" value={openEnquiries} onClick={() => switchTab('enquiries')} />
              <StatCard icon={Bookmark} label="Saved holidays" value={auth.saved.length} onClick={() => switchTab('saved')} />
              <StatCard icon={FolderLock} label="Documents saved" value={totalDocs} onClick={() => switchTab('documents')} />
            </div>

            {setupDone < setupChecklist.length ? (
              <section className={`${panel} p-6 sm:p-7`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">
                      Complete your profile · {setupDone} / {setupChecklist.length}
                    </p>
                    <h2 className="mt-1 font-display text-3xl text-primary">Get ready for faster bookings</h2>
                    <p className="mt-1 max-w-prose text-sm text-secondary">
                      Save your contact preferences and required ID images once — they stay attached to your account for every trip.
                    </p>
                  </div>
                  <button type="button" onClick={() => switchTab('documents')} className={cta}>
                    <FolderLock className="size-4" aria-hidden />
                    Upload documents
                  </button>
                </div>
                <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {setupChecklist.map((item) => (
                    <li key={item.key}>
                      <button
                        type="button"
                        onClick={() => switchTab(item.target)}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-primary/[0.08] bg-background/60 px-4 py-3 text-left text-sm transition-colors hover:border-primary/25"
                      >
                        <span className="flex items-center gap-2.5">
                          {item.done ? (
                            <CheckCircle2 className="size-4 shrink-0 text-navy" aria-hidden />
                          ) : (
                            <Circle className="size-4 shrink-0 text-muted" aria-hidden />
                          )}
                          <span className={item.done ? 'text-primary line-through decoration-muted/60' : 'font-medium text-primary'}>
                            {item.label}
                          </span>
                        </span>
                        {!item.done ? <ArrowRight className="size-4 shrink-0 text-secondary" aria-hidden /> : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {upcomingTrip ? (
              <section className="relative overflow-hidden rounded-[2rem] bg-ink p-7 text-white sm:p-10">
                <div className="flex flex-wrap items-end justify-between gap-6">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.18em] text-[#F3D3B8] uppercase">
                      {upcomingTrip.start && daysUntil(upcomingTrip.start) >= 0
                        ? `Departing in ${daysUntil(upcomingTrip.start)} days`
                        : 'Your trip'}
                    </p>
                    <h2 className="mt-3 font-display text-4xl leading-tight sm:text-5xl">{upcomingTrip.title}</h2>
                    <p className="mt-2 text-sm text-white/80">
                      {[upcomingTrip.destination, upcomingTrip.statusLabel].filter(Boolean).join(' · ')}
                    </p>
                    {upcomingTrip.start ? (
                      <p className="mt-2 inline-flex items-center gap-2 text-sm text-white/90">
                        <CalendarDays className="size-4 text-[#F3D3B8]" aria-hidden />
                        {longDate(upcomingTrip.start)}
                        {upcomingTrip.end ? ` – ${longDate(upcomingTrip.end)}` : ''}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTripId(upcomingTrip.id)
                      switchTab('trips')
                    }}
                    className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-ink transition-colors hover:bg-sand"
                  >
                    Open trip details
                    <ArrowRight className="size-4" aria-hidden />
                  </button>
                </div>
              </section>
            ) : (
              <section className={`${panel} p-8 sm:p-10`}>
                <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Start planning</p>
                <h2 className="mt-3 font-display text-4xl text-primary">No booked trips yet.</h2>
                <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">
                  Browse holidays, save your favourites to compare, or ask our desk for a custom route written within six hours.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/packages" className={cta}>
                    Explore trips
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                  <Link href="/destinations" className={quiet}>
                    Browse destinations
                  </Link>
                </div>
              </section>
            )}

            {actionsNeeded.length > 0 ? (
              <section className={`${panel} p-7`}>
                <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Action needed</p>
                <ul className="mt-4 divide-y divide-subtle">
                  {actionsNeeded.map((item) => (
                    <li key={`${item.tripId}-${item.title}`} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0">
                      <div>
                        <p className="text-sm font-semibold text-primary">{item.title}</p>
                        <p className="mt-0.5 text-sm text-secondary">{item.detail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.tripId) setSelectedTripId(item.tripId)
                          switchTab(item.targetTab)
                        }}
                        className={quiet}
                      >
                        View
                        <ArrowRight className="size-4" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {recentPackages.length > 0 ? (
              <section>
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-3xl text-primary">Recently viewed</h2>
                  <button type="button" onClick={() => switchTab('saved')} className="cursor-pointer text-sm font-semibold text-navy hover:underline">
                    Saved & compare
                  </button>
                </div>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentPackages.slice(0, 3).map((item) => (
                    <Link
                      key={item.slug}
                      href={`/packages/${item.slug}`}
                      className={`${panel} flex items-center gap-4 p-4 transition-shadow hover:shadow-[0_20px_50px_rgba(11,20,38,0.1)]`}
                    >
                      <img src={item.image.replace('w=1800', 'w=320')} alt={item.imageAlt} className="size-16 shrink-0 rounded-2xl object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{item.region}</p>
                        <p className="truncate font-display text-xl text-primary">{item.title}</p>
                        <p className="text-xs text-secondary">{item.nights} nights · from {formatInr(item.fromPrice)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {tab === 'trips' ? (
          trips === null ? (
            <p className="text-sm text-secondary">Loading your trips…</p>
          ) : allTrips.length === 0 ? (
            <section className={`${panel} p-10 text-center`}>
              <h2 className="font-display text-4xl text-primary">No trips on this email yet.</h2>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-secondary">
                When the JourneyCook desk opens an itinerary for {auth.email}, it will appear here automatically.
              </p>
              <Link href="/enquire" className={`${cta} mt-6`}>
                Plan a trip
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </section>
          ) : (
            <TripDetailView
              key={selectedTrip!.id}
              trips={allTrips}
              selected={selectedTrip!}
              onSelect={setSelectedTripId}
              onUpdated={(updated) => {
                setTrips((current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)))
                setNotice('Saved.')
              }}
              onError={setError}
            />
          )
        ) : null}

        {tab === 'enquiries' ? (
          <section className={`${panel} overflow-hidden`}>
            <div className="border-b border-subtle px-6 py-5 sm:px-7">
              <h2 className="font-display text-3xl text-primary">Your enquiries</h2>
              <p className="mt-1 text-sm text-secondary">Live status of requests sent from {auth.email}.</p>
            </div>
            {enquiries.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-secondary">No enquiries found for this email yet.</p>
                <Link href="/enquire" className={`${cta} mt-5`}>
                  Ask the desk
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-subtle">
                {enquiries.map((item) => (
                  <li key={item.id} className="grid gap-3 px-6 py-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-7">
                    <div className="min-w-0">
                      <p className="font-display text-2xl text-primary">{item.title}</p>
                      <p className="mt-1 text-sm text-secondary">
                        {[item.destination, item.month, item.party, item.budget].filter(Boolean).join(' · ') || 'Details being confirmed'}
                      </p>
                      {item.message ? <p className="mt-2 line-clamp-2 text-sm text-secondary">{item.message}</p> : null}
                      <p className="mt-2 text-xs text-muted">Submitted {longDate(item.createdAt.slice(0, 10))}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex rounded-full bg-sand px-3.5 py-1.5 text-xs font-semibold text-accent-dark">
                        {item.stageLabel}
                      </span>
                      {item.hasTrip ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTripId(item.id)
                            switchTab('trips')
                          }}
                          className={quiet}
                        >
                          Open trip
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === 'saved' ? (
          <div className="grid gap-8">
            <section>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 className="font-display text-4xl text-primary">Saved trips</h2>
                  <p className="mt-1 text-sm text-secondary">Select up to 3 packages to compare side by side.</p>
                </div>
                {compared.length >= 2 ? (
                  <a href="#compare-table" className={quiet}>
                    <Scale className="size-4" aria-hidden />
                    Compare ({compared.length})
                  </a>
                ) : null}
              </div>
              {savedPackages.length === 0 ? (
                <div className={`${panel} mt-5 p-8 text-center`}>
                  <p className="text-sm text-secondary">Tap the heart icon on any holiday to save it here.</p>
                  <Link href="/packages" className={`${cta} mt-5`}>
                    Browse trips
                  </Link>
                </div>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {savedPackages.map((item) => {
                    const selected = compareSlugs.includes(item.slug)
                    return (
                      <article key={item.slug} className={`${panel} flex flex-col overflow-hidden`}>
                        <img src={item.image.replace('w=1800', 'w=900')} alt={item.imageAlt} className="aspect-[16/10] w-full object-cover" />
                        <div className="flex flex-1 flex-col p-5">
                          <p className="text-[11px] font-semibold tracking-[0.16em] text-accent-dark uppercase">{item.region}</p>
                          <h3 className="mt-1 font-display text-2xl leading-tight text-primary">{item.title}</h3>
                          <p className="mt-1 text-sm text-secondary">
                            {item.nights} nights · from {formatInr(item.fromPrice)}
                          </p>
                          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-sm text-primary">
                            <input
                              type="checkbox"
                              className="size-4 accent-navy"
                              checked={selected}
                              onChange={() => toggleCompare(item.slug)}
                            />
                            Compare
                          </label>
                          <div className="mt-4 flex flex-wrap gap-2 pt-2">
                            <Link href={`/enquire?journey=${item.slug}`} className={`${cta} flex-1`}>
                              Enquire
                            </Link>
                            <button
                              type="button"
                              aria-label={`Remove ${item.title}`}
                              onClick={() => void toggleSavedItem('package', item.slug)}
                              className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-primary/12 text-secondary hover:border-accent hover:text-accent-dark"
                            >
                              <Trash2 className="size-4" aria-hidden />
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>

            {compared.length >= 2 ? (
              <section id="compare-table" className={`${panel} overflow-x-auto p-6 sm:p-7`}>
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-3xl text-primary">Trip comparison</h2>
                  <button type="button" onClick={() => setCompareSlugs([])} className="cursor-pointer text-sm font-semibold text-navy hover:underline">
                    Clear
                  </button>
                </div>
                <table className="mt-5 w-full min-w-[36rem] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-subtle">
                      <th className="w-36 py-3 pr-4 text-xs font-semibold tracking-[0.14em] text-secondary uppercase">Feature</th>
                      {compared.map((item) => (
                        <th key={item.slug} className="py-3 pr-4 font-display text-2xl font-normal text-primary">
                          <Link href={`/packages/${item.slug}`} className="hover:text-navy">
                            {item.title}
                          </Link>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-subtle">
                    <CompareRow label="Destination" values={compared.map((item) => item.region)} />
                    <CompareRow label="Duration" values={compared.map((item) => `${item.nights} nights`)} />
                    <CompareRow label="Starting price" values={compared.map((item) => `${formatInr(item.fromPrice)} / person`)} />
                    <CompareRow label="Style" values={compared.map((item) => item.style)} />
                    <CompareRow label="Stay" values={compared.map((item) => item.stayLevel)} />
                    <CompareRow label="Best time" values={compared.map((item) => item.bestTime)} />
                    <CompareRow label="Route" values={compared.map((item) => routeLine(item))} />
                    <CompareRow label="Highlights" values={compared.map((item) => item.includes.slice(0, 3).join(' · '))} />
                  </tbody>
                </table>
              </section>
            ) : null}

            {savedDestinations.length > 0 ? (
              <section>
                <h2 className="font-display text-3xl text-primary">Saved destinations</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {savedDestinations.map((place) => (
                    <div key={place.slug} className={`${panel} overflow-hidden`}>
                      <Link href={`/destinations/${place.slug}`}>
                        <img src={place.image.replace('w=1800', 'w=600')} alt={place.imageAlt} className="aspect-[4/3] w-full object-cover" />
                      </Link>
                      <div className="flex items-center justify-between gap-2 p-4">
                        <Link href={`/destinations/${place.slug}`} className="font-display text-2xl text-primary hover:text-navy">
                          {place.name}
                        </Link>
                        <button
                          type="button"
                          aria-label={`Remove ${place.name}`}
                          onClick={() => void toggleSavedItem('destination', place.slug)}
                          className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background hover:text-accent-dark"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {recentPackages.length > 0 ? (
              <section>
                <h2 className="font-display text-3xl text-primary">Recently viewed</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {recentPackages.map((item) => (
                    <Link key={item.slug} href={`/packages/${item.slug}`} className={`${panel} flex items-center gap-4 p-4 hover:shadow-[0_20px_50px_rgba(11,20,38,0.1)]`}>
                      <img src={item.image.replace('w=1800', 'w=320')} alt={item.imageAlt} className="size-16 shrink-0 rounded-2xl object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">{item.region}</p>
                        <p className="truncate font-display text-xl text-primary">{item.title}</p>
                        <p className="text-xs text-secondary">{item.nights} nights · from {formatInr(item.fromPrice)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {tab === 'documents' ? (
          <DocumentsVaultTab
            documents={auth.documents}
            profile={auth.profile}
            companions={auth.companions}
            onNotice={(msg) => {
              setNotice(msg)
              setError(null)
            }}
            onError={setError}
          />
        ) : null}

        {tab === 'travelers' ? (
          <TravelersRosterTab
            key={auth.companions.map((c) => c.id).join(',')}
            initialCompanions={auth.companions}
            onSaved={(msg) => {
              setNotice(msg)
              setError(null)
            }}
            onError={setError}
          />
        ) : null}

        {tab === 'profile' ? (
          <ProfileTab
            key={auth.profile?.email ?? 'profile'}
            onSaved={() => {
              setNotice('Your profile and travel preferences are saved.')
              setError(null)
            }}
            onError={setError}
          />
        ) : null}
      </div>
    </TravelerShell>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Clock3
  label: string
  value: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${panel} cursor-pointer p-5 text-left transition-shadow hover:shadow-[0_20px_50px_rgba(11,20,38,0.1)]`}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-secondary">
        <span>{label}</span>
        <Icon className="size-4 text-accent" aria-hidden />
      </div>
      <p className="mt-2 font-display text-4xl text-primary tabular-nums">{value}</p>
    </button>
  )
}

function CompareRow({ label, values }: { label: string; values: string[] }) {
  return (
    <tr>
      <th className="py-3.5 pr-4 align-top font-semibold text-secondary">{label}</th>
      {values.map((value, idx) => (
        <td key={`${label}-${idx}`} className="py-3.5 pr-4 align-top text-primary">
          {value}
        </td>
      ))}
    </tr>
  )
}

function TripDetailView({
  trips,
  selected,
  onSelect,
  onUpdated,
  onError,
}: {
  trips: TravelerTrip[]
  selected: TravelerTrip
  onSelect: (id: string) => void
  onUpdated: (trip: TravelerTrip) => void
  onError: (msg: string | null) => void
}) {
  const auth = useTravelerAuth()
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState<'itinerary' | 'quote' | null>(null)
  const [pending, setPending] = useState(false)
  const [myPhone, setMyPhone] = useState(selected.myProfile?.phone ?? '')
  const [myMeal, setMyMeal] = useState(selected.myProfile?.meal ?? '')

  async function act(action: string, detail?: string) {
    setPending(true)
    onError(null)
    try {
      const updated = await actOnTrip(selected.id, action, detail)
      onUpdated(updated)
      setAsking(null)
      setNote('')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'That did not save.')
    } finally {
      setPending(false)
    }
  }

  async function saveSelf(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    onError(null)
    try {
      onUpdated(await updateTripSelfProfile(selected.id, myPhone, myMeal))
    } catch (reason: unknown) {
      onError(reason instanceof Error ? reason.message : 'Could not update your details.')
    } finally {
      setPending(false)
    }
  }

  const price = rupees(selected.quote?.amount ?? null)
  const waHref = whatsappHref(interestMessage({ place: selected.destination ?? '', trip: selected.title, kind: 'trip' }))

  return (
    <div className="grid gap-6">
      {trips.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {trips.map((trip) => (
            <button
              key={trip.id}
              type="button"
              onClick={() => onSelect(trip.id)}
              className={`min-h-10 cursor-pointer rounded-full px-4 text-sm font-semibold transition-colors ${
                trip.id === selected.id ? 'bg-navy text-white' : 'bg-white text-primary ring-1 ring-primary/10 hover:ring-primary/30'
              }`}
            >
              {trip.title}
            </button>
          ))}
        </div>
      ) : null}

      <section className={`${panel} p-7`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">{selected.statusLabel}</p>
            <h2 className="mt-2 font-display text-4xl text-primary sm:text-5xl">{selected.title}</h2>
            <p className="mt-2 text-sm text-secondary">
              {[
                selected.destination,
                selected.start ? `${longDate(selected.start)}${selected.end ? ` to ${longDate(selected.end)}` : ''}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (!openTravelerPrintView(selected)) {
                  onError('Allow pop-ups to open the printable PDF view.')
                }
              }}
              className={quiet}
            >
              <Printer className="size-4" aria-hidden />
              Print / PDF
            </button>
            <a href={waHref} target="_blank" rel="noreferrer" className={quiet}>
              <MessageCircle className="size-4 text-[#25D366]" aria-hidden />
              Ask my advisor
            </a>
          </div>
        </div>
      </section>

      {selected.phase === 'preparing' ? (
        <section className={`${panel} p-7`}>
          <h3 className="font-display text-3xl text-primary">The desk is writing your days.</h3>
          <p className="mt-2 text-sm text-secondary">You will get an email when there is an itinerary ready to approve.</p>
        </section>
      ) : (
        <section className={`${panel} p-7`}>
          <h3 className="font-display text-3xl text-primary">{selected.phase === 'final' ? 'The itinerary' : 'Proposed itinerary'}</h3>
          <div className="mt-6">
            <DayPlan days={selected.days} />
          </div>
          {selected.phase === 'awaiting_approval' ? (
            <div className="mt-8 border-t border-subtle pt-6">
              {asking === 'itinerary' ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void act('request_changes', note)
                  }}
                >
                  <label className="text-sm font-semibold text-primary" htmlFor="dash-change-note">
                    What should change
                  </label>
                  <textarea id="dash-change-note" required rows={3} value={note} onChange={(event) => setNote(event.target.value)} className={field} />
                  <div className="mt-3 flex gap-3">
                    <button type="submit" disabled={pending} className={cta}>Send the note</button>
                    <button type="button" className={quiet} onClick={() => setAsking(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button type="button" disabled={pending} className={cta} onClick={() => void act('approve')}>
                    Approve itinerary
                  </button>
                  <button type="button" className={quiet} onClick={() => setAsking('itinerary')}>
                    Ask for a change
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {selected.quote && selected.phase !== 'preparing' && selected.phase !== 'awaiting_approval' && selected.phase !== 'changes_requested' ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Quote</p>
          <h3 className="mt-2 font-display text-4xl text-primary">{price ?? selected.quote.title}</h3>
          {selected.quote.summary ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">{selected.quote.summary}</p> : null}
          {selected.quote.includes ? <p className="mt-3 max-w-prose whitespace-pre-wrap text-sm leading-relaxed text-secondary">{selected.quote.includes}</p> : null}
          {selected.quote.validUntil ? <p className="mt-3 text-xs text-muted">Valid until {longDate(selected.quote.validUntil)}.</p> : null}
          {selected.phase === 'quote_ready' ? (
            <div className="mt-6">
              {asking === 'quote' ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    void act('decline_quote', note)
                  }}
                >
                  <label className="text-sm font-semibold text-primary" htmlFor="dash-quote-note">What should change</label>
                  <textarea id="dash-quote-note" required rows={3} value={note} onChange={(event) => setNote(event.target.value)} className={field} />
                  <div className="mt-3 flex gap-3">
                    <button type="submit" disabled={pending} className={cta}>Send the note</button>
                    <button type="button" className={quiet} onClick={() => setAsking(null)}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap gap-3">
                  <button type="button" disabled={pending} className={cta} onClick={() => void act('accept_quote')}>
                    Approve quote
                  </button>
                  <button type="button" className={quiet} onClick={() => setAsking('quote')}>
                    Send it back
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      {selected.total !== null || selected.payments.length > 0 ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Payments</p>
          <div className="mt-4 grid grid-cols-3 gap-4 rounded-2xl bg-sand/60 p-5">
            <div>
              <p className="text-xs text-secondary">Total</p>
              <p className="mt-1 font-display text-2xl text-primary tabular-nums">{rupees(selected.total) ?? '—'}</p>
            </div>
            <div>
              <p className="text-xs text-secondary">Paid</p>
              <p className="mt-1 font-display text-2xl text-primary tabular-nums">{rupees(selected.paid ?? 0)}</p>
            </div>
            <div>
              <p className="text-xs text-secondary">Balance</p>
              <p className="mt-1 font-display text-2xl text-accent-dark tabular-nums">
                {selected.balance === null ? '—' : selected.balance <= 0 ? 'Settled' : rupees(selected.balance)}
              </p>
            </div>
          </div>
          {selected.payments.length > 0 ? (
            <ul className="mt-5 divide-y divide-subtle text-sm">
              {selected.payments.map((payment) => (
                <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span className="text-primary">
                    {longDate(payment.date)} · {PAYMENT_MODES.find((m) => m.id === payment.mode)?.label ?? payment.mode}
                    {payment.note ? <span className="text-secondary"> — {payment.note}</span> : null}
                  </span>
                  <span className="font-semibold text-primary tabular-nums">{rupees(payment.amount)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {selected.documents.length > 0 ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Documents</p>
          <ul className="mt-4 divide-y divide-subtle">
            {selected.documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <a href={`/api/traveler/file?lead=${selected.id}&doc=${doc.id}`} className="text-sm font-semibold text-navy hover:underline">
                    {doc.name}
                  </a>
                  <p className="text-xs text-secondary">{DOCUMENT_KINDS.find((item) => item.id === doc.kind)?.label ?? doc.kind}</p>
                </div>
                <a href={`/api/traveler/file?lead=${selected.id}&doc=${doc.id}`} className={quiet}>
                  <Download className="size-4" aria-hidden />
                  Download
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <TripChecklistPanel trip={selected} profile={auth.profile} companions={auth.companions} vaultDocs={auth.documents} />

      <TripMessagesPanel
        tripId={selected.id}
        messages={selected.messages}
        onUpdated={onUpdated}
        onError={onError}
      />

      {selected.myProfile ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Your traveler details</p>
          <form onSubmit={(event) => void saveSelf(event)} className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="self-phone" className="text-sm font-semibold text-primary">Phone</label>
              <input id="self-phone" type="tel" maxLength={40} value={myPhone} onChange={(event) => setMyPhone(event.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="self-meal" className="text-sm font-semibold text-primary">Meal preference</label>
              <input id="self-meal" placeholder="e.g. Vegetarian, Jain, No nuts" maxLength={80} value={myMeal} onChange={(event) => setMyMeal(event.target.value)} className={field} />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={pending} className={cta}>Update my details</button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  )
}

function ProfileTab({
  onSaved,
  onError,
}: {
  onSaved: () => void
  onError: (msg: string | null) => void
}) {
  const auth = useTravelerAuth()
  const profile = auth.profile
  const [name, setName] = useState(profile?.name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [departureCity, setDepartureCity] = useState(profile?.departureCity ?? '')
  const [meal, setMeal] = useState(profile?.meal ?? '')
  const [room, setRoom] = useState(profile?.room ?? '')
  const [emergencyName, setEmergencyName] = useState(profile?.emergencyName ?? '')
  const [emergencyPhone, setEmergencyPhone] = useState(profile?.emergencyPhone ?? '')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    onError(null)
    try {
      await saveTravelerProfile({ name, phone, departureCity, meal, room, emergencyName, emergencyPhone })
      onSaved()
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Your profile did not save.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className={`${panel} max-w-2xl p-7 sm:p-8`}>
      <div className="flex items-center gap-3">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-sand text-accent-dark">
          <UserRound className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-display text-3xl text-primary">Profile & travel preferences</h2>
          <p className="text-sm text-secondary">Used to pre-fill enquiry forms and share preferences with your advisor.</p>
        </div>
      </div>

      <form onSubmit={(event) => void onSubmit(event)} className="mt-7 grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="pref-name" className="text-sm font-semibold text-primary">Full name</label>
          <input id="pref-name" maxLength={80} value={name} onChange={(event) => setName(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-phone" className="text-sm font-semibold text-primary">Phone</label>
          <input id="pref-phone" type="tel" maxLength={40} value={phone} onChange={(event) => setPhone(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-city" className="text-sm font-semibold text-primary">Departure city</label>
          <input id="pref-city" maxLength={80} placeholder="e.g. Delhi, Mumbai, Chandigarh" value={departureCity} onChange={(event) => setDepartureCity(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-meal" className="text-sm font-semibold text-primary">Meal preference</label>
          <input id="pref-meal" maxLength={80} placeholder="e.g. Vegetarian, Jain, Non-veg" value={meal} onChange={(event) => setMeal(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-room" className="text-sm font-semibold text-primary">Room preference</label>
          <input id="pref-room" maxLength={80} placeholder="e.g. King, Twin, Connecting" value={room} onChange={(event) => setRoom(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-em-name" className="text-sm font-semibold text-primary">Emergency contact name</label>
          <input id="pref-em-name" maxLength={80} value={emergencyName} onChange={(event) => setEmergencyName(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pref-em-phone" className="text-sm font-semibold text-primary">Emergency contact phone</label>
          <input id="pref-em-phone" type="tel" maxLength={40} value={emergencyPhone} onChange={(event) => setEmergencyPhone(event.target.value)} className={field} />
        </div>
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className={cta}>
            {pending ? 'Saving…' : 'Save preferences'}
          </button>
        </div>
      </form>
    </section>
  )
}
