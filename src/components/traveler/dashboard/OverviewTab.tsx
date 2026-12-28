import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  CalendarPlus,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  FileCheck2,
  FolderLock,
  MessageCircle,
  PlaneTakeoff,
  ReceiptText,
  Sparkles,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import type { TravelerTrip } from '../../../../shared/journey'
import { formatInr, packages, type TravelPackage } from '../../../data/catalog'
import type { TravelerEnquiry } from '../../../lib/travelerClient'
import { rupees } from '../../../lib/tripFormat'
import { interestMessage, whatsappHref } from '../../../lib/whatsapp'
import { Link } from '../../portal/Link'
import type { DashboardTab } from '../TravelerShell'
import type { AttentionItem, AttentionKind } from './attention'
import {
  dateRange,
  daysUntil,
  downloadTripCalendar,
  findTripDestination,
  journeySteps,
  nightsBetween,
  relativeTime,
  sizedImage,
  tripBucket,
} from './tripMeta'
import { cta, eyebrow, panel, panelHover, ProgressBar, quiet, SectionTitle, Skeleton, StatusPill, StepTrack, textLink } from './ui'

const ATTENTION_ICON: Record<AttentionKind, LucideIcon> = {
  approve: ClipboardCheck,
  quote: ReceiptText,
  balance: Wallet,
  message: MessageCircle,
  passport: AlertTriangle,
  document: FileCheck2,
}

export type SetupItem = { key: string; label: string; done: boolean; target: DashboardTab }

function greetingFor(date: Date): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function OverviewTab({
  name,
  trips,
  tripsLoading,
  enquiries,
  attention,
  setup,
  savedCount,
  documentCount,
  travelerCount,
  recentPackages,
  savedSlugs,
  onOpenTrip,
  onTab,
  onAttention,
  onNotice,
}: {
  name: string
  trips: TravelerTrip[]
  tripsLoading: boolean
  enquiries: TravelerEnquiry[]
  attention: AttentionItem[]
  setup: SetupItem[]
  savedCount: number
  documentCount: number
  travelerCount: number
  recentPackages: TravelPackage[]
  savedSlugs: string[]
  onOpenTrip: (id: string) => void
  onTab: (tab: DashboardTab) => void
  onAttention: (item: AttentionItem) => void
  onNotice: (text: string) => void
}) {
  const now = new Date()
  const activeTrips = trips.filter((trip) => tripBucket(trip) !== 'past')
  const nextTrip = activeTrips[0] ?? null
  const otherTrips = activeTrips.slice(1, 4)
  const openEnquiries = enquiries.filter((item) => !['Completed', 'Lost', 'Cancelled'].includes(item.status)).length
  const setupDone = setup.filter((item) => item.done).length
  const outstanding = activeTrips.filter((trip) => trip.balance !== null && trip.balance > 0)
  const totalDue = outstanding.reduce((sum, trip) => sum + (trip.balance ?? 0), 0)

  const activity = useMemo(() => {
    const rows: { id: string; at: string; icon: LucideIcon; text: string; tripId?: string; tab: DashboardTab }[] = []
    for (const trip of trips) {
      for (const msg of trip.messages.slice(-3)) {
        rows.push({
          id: `m-${msg.id}`,
          at: msg.at,
          icon: MessageCircle,
          text: msg.sender === 'desk' ? `${msg.senderName || 'Your advisor'} replied on ${trip.title}` : `You wrote to the desk about ${trip.title}`,
          tripId: trip.id,
          tab: 'trips',
        })
      }
      for (const pay of trip.payments) {
        rows.push({
          id: `p-${pay.id}`,
          at: `${pay.date}T12:00:00Z`,
          icon: Wallet,
          text: `${pay.refund ? 'Refund' : 'Payment'} of ${rupees(pay.amount) ?? '₹0'} recorded for ${trip.title}`,
          tripId: trip.id,
          tab: 'trips',
        })
      }
    }
    for (const item of enquiries) {
      rows.push({ id: `e-${item.id}`, at: item.createdAt, icon: Sparkles, text: `Enquiry sent: ${item.title}`, tab: 'enquiries' })
      if (item.updatedAt && item.updatedAt !== item.createdAt) {
        rows.push({ id: `u-${item.id}`, at: item.updatedAt, icon: CheckCircle2, text: `${item.title} is now “${item.stageLabel}”`, tab: 'enquiries' })
      }
    }
    return rows
      .filter((row) => !Number.isNaN(new Date(row.at).getTime()))
      .sort((a, b) => b.at.localeCompare(a.at))
      .slice(0, 6)
  }, [trips, enquiries])

  const inspiration = useMemo(
    () => packages.filter((item) => item.featured && !savedSlugs.includes(item.slug)).slice(0, 3),
    [savedSlugs],
  )

  const status =
    attention.length > 0
      ? `${attention.length} ${attention.length === 1 ? 'thing needs' : 'things need'} your attention.`
      : nextTrip?.start && daysUntil(nextTrip.start) >= 0
        ? `${daysUntil(nextTrip.start)} days until ${nextTrip.title}.`
        : null

  return (
    <div className="grid gap-6 lg:gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className={eyebrow}>
            {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}
          </p>
          <h1 className="mt-1 font-display text-[2.5rem] leading-[1.05] text-primary sm:text-5xl">
            {greetingFor(now)}, {name}.
          </h1>
          {status ? <p className="mt-2 text-sm text-secondary sm:text-[15px]">{status}</p> : null}
        </div>
        <Link href="/enquire" className={`${cta} shrink-0 whitespace-nowrap`}>
          <Sparkles className="size-4" aria-hidden />
          Plan a trip
        </Link>
      </header>

      <section aria-labelledby="glance-title">
        <h2 id="glance-title" className="sr-only">
          At a glance
        </h2>
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat icon={PlaneTakeoff} label="Trips" value={trips.length} hint={activeTrips.length ? `${activeTrips.length} active` : 'None yet'} tone="navy" onClick={() => onTab('trips')} />
          <Stat icon={Sparkles} label="Enquiries" value={enquiries.length} hint={openEnquiries ? `${openEnquiries} open` : 'All closed'} tone="lagoon" onClick={() => onTab('enquiries')} />
          <Stat icon={Bookmark} label="Saved" value={savedCount} hint="Holidays & places" tone="cyan" onClick={() => onTab('saved')} />
          <Stat icon={FolderLock} label="Documents" value={documentCount} hint="Vault & vouchers" tone="indigo" onClick={() => onTab('documents')} />
        </ul>
      </section>

      {attention.length > 0 ? (
        <section aria-labelledby="attention-title" className={`${panel} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-primary/[0.06] px-5 py-4 sm:px-6">
            <h2 id="attention-title" className="flex items-center gap-2 text-sm font-semibold text-primary">
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-danger text-[11px] font-bold text-white tabular-nums">
                {attention.length}
              </span>
              Needs your attention
            </h2>
          </div>
          <ul className="divide-y divide-primary/[0.06]">
            {attention.slice(0, 5).map((item) => {
              const Icon = ATTENTION_ICON[item.kind]
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onAttention(item)}
                    className="group flex w-full cursor-pointer items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-background/60 focus-visible:bg-background/60 focus-visible:outline-none sm:px-6"
                  >
                    <span
                      className={`inline-flex size-10 shrink-0 items-center justify-center rounded-xl ${
                        item.urgent ? 'bg-accent/12 text-accent-dark' : 'bg-navy/[0.07] text-navy'
                      }`}
                    >
                      <Icon className="size-[18px]" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-primary">{item.title}</span>
                      <span className="mt-0.5 line-clamp-2 block text-sm text-secondary">{item.detail}</span>
                    </span>
                    <span className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-navy sm:inline-flex">
                      {item.cta}
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-secondary sm:hidden" aria-hidden />
                  </button>
                </li>
              )
            })}
          </ul>
          {attention.length > 5 ? (
            <p className="border-t border-primary/[0.06] px-6 py-3 text-xs text-secondary">
              And {attention.length - 5} more in your trips and documents.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
        <div className="grid min-w-0 content-start gap-6 lg:gap-8">
          {tripsLoading ? (
            <div className={`${panel} p-6`} aria-busy="true" aria-label="Loading your trips">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="mt-4 h-10 w-2/3" />
              <Skeleton className="mt-3 h-4 w-1/2" />
              <Skeleton className="mt-8 h-16 w-full" />
            </div>
          ) : nextTrip ? (
            <NextTripHero trip={nextTrip} onOpen={() => onOpenTrip(nextTrip.id)} onNotice={onNotice} />
          ) : (
            <StartPlanning inspiration={inspiration} />
          )}

          {otherTrips.length > 0 ? (
            <section>
              <SectionTitle
                kicker="Also in the works"
                title="Your other trips"
                action={
                  <button type="button" onClick={() => onTab('trips')} className={textLink}>
                    All trips
                  </button>
                }
              />
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {otherTrips.map((trip) => (
                  <li key={trip.id}>
                    <MiniTripCard trip={trip} onOpen={() => onOpenTrip(trip.id)} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {activity.length > 0 ? (
            <section className={`${panel} p-5 sm:p-6`}>
              <SectionTitle kicker="Latest" title="Recent activity" />
              <ol className="mt-5 grid gap-1">
                {activity.map((row) => {
                  const Icon = row.icon
                  return (
                    <li key={row.id}>
                      <button
                        type="button"
                        onClick={() => (row.tripId ? onOpenTrip(row.tripId) : onTab(row.tab))}
                        className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-background/70"
                      >
                        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-background text-secondary">
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1 text-sm text-primary">{row.text}</span>
                        <time dateTime={row.at} className="shrink-0 pt-0.5 text-xs text-secondary">
                          {relativeTime(row.at)}
                        </time>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </section>
          ) : null}

          {recentPackages.length > 0 ? (
            <section>
              <SectionTitle
                kicker="Pick up where you left off"
                title="Recently viewed"
                action={
                  <button type="button" onClick={() => onTab('saved')} className={textLink}>
                    Saved & compare
                  </button>
                }
              />
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {recentPackages.slice(0, 4).map((item) => (
                  <PackageRow key={item.slug} item={item} />
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <aside className="grid content-start gap-6" aria-label="Your account">
          {outstanding.length > 0 ? (
            <section className={`${panel} p-5 sm:p-6`}>
              <p className={eyebrow}>Payments</p>
              <p className="mt-2 font-display text-4xl text-primary tabular-nums">{rupees(totalDue)}</p>
              <p className="text-sm text-secondary">Balance due across {outstanding.length === 1 ? '1 trip' : `${outstanding.length} trips`}</p>
              <ul className="mt-5 grid gap-4">
                {outstanding.map((trip) => {
                  const paidShare = trip.total ? ((trip.paid ?? 0) / trip.total) * 100 : 0
                  return (
                    <li key={trip.id}>
                      <button type="button" onClick={() => onOpenTrip(trip.id)} className="w-full cursor-pointer text-left">
                        <span className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-semibold text-primary">{trip.title}</span>
                          <span className="shrink-0 text-xs text-secondary tabular-nums">{Math.round(paidShare)}% paid</span>
                        </span>
                        <span className="mt-2 block">
                          <ProgressBar value={paidShare} label={`${trip.title}: ${Math.round(paidShare)}% paid`} />
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          {setupDone < setup.length ? (
            <section className={`${panel} p-5 sm:p-6`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className={eyebrow}>Travel-ready profile</p>
                <span className="text-xs font-semibold text-secondary tabular-nums">
                  {setupDone}/{setup.length}
                </span>
              </div>
              <h2 className="mt-2 font-display text-2xl leading-tight text-primary">Book faster next time</h2>
              <div className="mt-4">
                <ProgressBar value={(setupDone / setup.length) * 100} label={`Profile ${setupDone} of ${setup.length} complete`} tone="accent" />
              </div>
              <ul className="mt-4 grid gap-1">
                {setup.map((item) => (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => onTab(item.target)}
                      disabled={item.done}
                      className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2 text-left text-sm transition-colors enabled:hover:bg-background/70 disabled:cursor-default"
                    >
                      {item.done ? (
                        <CheckCircle2 className="size-[18px] shrink-0 text-navy" aria-hidden />
                      ) : (
                        <Circle className="size-[18px] shrink-0 text-primary/25" aria-hidden />
                      )}
                      <span className={`flex-1 ${item.done ? 'text-secondary line-through decoration-primary/25' : 'font-medium text-primary'}`}>
                        {item.label}
                        {item.done ? <span className="sr-only"> (done)</span> : null}
                      </span>
                      {!item.done ? <ArrowRight className="size-4 shrink-0 text-secondary" aria-hidden /> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className={`${panel} flex items-start gap-3 p-5`}>
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-navy" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-primary">Your profile is travel-ready</p>
                <p className="mt-0.5 text-sm text-secondary">Contacts and ID are saved for every booking.</p>
              </div>
            </section>
          )}

          <section className="rounded-[1.5rem] bg-ink p-5 text-white sm:p-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase">Your travel desk</p>
            <h2 className="mt-2 font-display text-2xl leading-tight">Real people, replying on WhatsApp</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              Ask about visas, hotels or a change of plan. Custom routes are written within six hours.
            </p>
            <div className="mt-5 grid gap-2">
              <a
                href={whatsappHref(interestMessage({ kind: 'trip' }))}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-sand"
              >
                <MessageCircle className="size-4 text-[#1DA851]" aria-hidden />
                Chat with an advisor
              </a>
              <button
                type="button"
                onClick={() => onTab('travelers')}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                <UserPlus className="size-4" aria-hidden />
                {travelerCount > 0 ? `Manage ${travelerCount} saved ${travelerCount === 1 ? 'traveler' : 'travelers'}` : 'Add people you travel with'}
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

const STAT_TONES = {
  navy: 'bg-navy text-white',
  lagoon: 'bg-accent-dark text-white',
  cyan: 'bg-[#0E7490] text-white',
  indigo: 'bg-navy-light text-white',
} as const

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  onClick,
}: {
  icon: LucideIcon
  label: string
  value: number
  hint: string
  tone: keyof typeof STAT_TONES
  onClick: () => void
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`${STAT_TONES[tone]} w-full cursor-pointer rounded-2xl px-3.5 py-3 text-left shadow-[0_8px_20px_rgba(11,20,38,0.08)] transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:hover:translate-y-0`}
      >
        <span className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wide text-white/80 uppercase">
          {label}
          <Icon className="size-3.5 text-white/85" aria-hidden />
        </span>
        <span className="mt-1 block font-display text-2xl leading-none tabular-nums">{value}</span>
        <span className="mt-1 block truncate text-[11px] text-white/75">{hint}</span>
      </button>
    </li>
  )
}

function NextTripHero({ trip, onOpen, onNotice }: { trip: TravelerTrip; onOpen: () => void; onNotice: (text: string) => void }) {
  const place = findTripDestination(trip)
  const bucket = tripBucket(trip)
  const days = trip.start ? daysUntil(trip.start) : null
  const nights = nightsBetween(trip.start, trip.end)
  const range = dateRange(trip.start, trip.end)
  const steps = journeySteps(trip)
  const countdownLabel =
    bucket === 'travelling' ? 'Happening now' : days !== null && days >= 0 ? (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days to go`) : null

  return (
    <section aria-labelledby="next-trip-title" className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white">
      {place ? (
        <img
          src={sizedImage(place.image, 1400)}
          alt=""
          className="absolute inset-0 -z-20 size-full object-cover"
          loading="eager"
          decoding="async"
        />
      ) : null}
      <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(100deg,rgba(14,23,38,0.95)_0%,rgba(14,23,38,0.82)_45%,rgba(14,23,38,0.45)_100%)]" />
      <div className="p-6 sm:p-8 lg:p-10">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase">
            {bucket === 'travelling' ? 'On the trip' : bucket === 'upcoming' ? 'Your next trip' : 'In planning'}
          </span>
          {countdownLabel ? (
            <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-semibold text-white ring-1 ring-white/20 backdrop-blur-sm">
              {countdownLabel}
            </span>
          ) : null}
        </div>
        <h2 id="next-trip-title" className="mt-3 max-w-xl font-display text-4xl leading-[1.05] sm:text-5xl">
          {trip.title}
        </h2>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/85">
          {trip.destination ? <span>{trip.destination}</span> : null}
          {range ? <span>{range}</span> : <span>Dates to be confirmed</span>}
          {nights ? <span>{nights} nights</span> : null}
          {trip.party.length > 0 ? <span>{trip.party.length} {trip.party.length === 1 ? 'traveler' : 'travelers'}</span> : null}
        </p>
        <p className="mt-2 max-w-xl text-sm text-white/70">{trip.statusLabel}.</p>

        <div className="mt-7 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10 backdrop-blur-sm sm:p-5">
          <StepTrack steps={steps} dark label={`Progress for ${trip.title}`} />
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-sand"
          >
            Open trip
            <ArrowRight className="size-4" aria-hidden />
          </button>
          {trip.start ? (
            <button
              type="button"
              onClick={() => {
                if (downloadTripCalendar(trip)) onNotice('Calendar file downloaded. Open it to add the trip to your calendar.')
              }}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-white/25 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              <CalendarPlus className="size-4" aria-hidden />
              Add to calendar
            </button>
          ) : null}
        </div>
      </div>
    </section>
  )
}

function MiniTripCard({ trip, onOpen }: { trip: TravelerTrip; onOpen: () => void }) {
  const place = findTripDestination(trip)
  const attention = trip.phase === 'awaiting_approval' || trip.phase === 'quote_ready'
  return (
    <button type="button" onClick={onOpen} className={`${panel} ${panelHover} flex w-full cursor-pointer items-center gap-4 p-3 text-left`}>
      {place ? (
        <img src={sizedImage(place.image, 240)} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
      ) : (
        <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-xl bg-sand text-accent-dark">
          <PlaneTakeoff className="size-5" aria-hidden />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-xl text-primary">{trip.title}</span>
        <span className="block truncate text-xs text-secondary">{dateRange(trip.start, trip.end) ?? 'Dates to be confirmed'}</span>
        <span className="mt-1.5 block">
          {attention ? <StatusPill tone="attention">Needs your approval</StatusPill> : <StatusPill>{journeySteps(trip).find((s) => s.state !== 'done')?.detail ?? 'Confirmed'}</StatusPill>}
        </span>
      </span>
    </button>
  )
}

function PackageRow({ item }: { item: TravelPackage }) {
  return (
    <Link href={`/packages/${item.slug}`} className={`${panel} ${panelHover} flex items-center gap-4 p-3`}>
      <img src={sizedImage(item.image, 240)} alt={item.imageAlt} loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
      <span className="min-w-0">
        <span className="block truncate text-[11px] font-semibold tracking-[0.14em] text-accent-dark uppercase">{item.region}</span>
        <span className="block truncate font-display text-xl text-primary">{item.title}</span>
        <span className="block text-xs text-secondary">
          {item.nights} nights · from {formatInr(item.fromPrice)}
        </span>
      </span>
    </Link>
  )
}

function StartPlanning({ inspiration }: { inspiration: TravelPackage[] }) {
  const steps = [
    { title: 'Tell us the idea', body: 'Where, when and who is coming. A rough idea is enough.' },
    { title: 'Get a written plan', body: 'Your advisor sends a day-by-day itinerary within six hours.' },
    { title: 'Approve, pay, travel', body: 'Approve here, track payments and keep every voucher in one place.' },
  ]
  return (
    <section aria-labelledby="start-title" className={`${panel} overflow-hidden`}>
      <div className="p-6 sm:p-8">
        <p className={eyebrow}>Start planning</p>
        <h2 id="start-title" className="mt-2 font-display text-4xl leading-tight text-primary">
          Where to next?
        </h2>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-secondary">
          You have no trips yet. Here is how it works with JourneyCook.
        </p>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="rounded-2xl bg-background/70 p-4">
              <span className="font-display text-3xl leading-none text-navy">{index + 1}</span>
              <p className="mt-2 text-sm font-semibold text-primary">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-secondary">{step.body}</p>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/enquire" className={cta}>
            Plan a trip with us
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link href="/packages" className={quiet}>
            Browse holidays
          </Link>
        </div>
      </div>
      {inspiration.length > 0 ? (
        <div className="border-t border-primary/[0.06] bg-background/40 p-6 sm:p-8">
          <p className="text-sm font-semibold text-primary">Popular with our travelers</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {inspiration.map((item) => (
              <Link key={item.slug} href={`/packages/${item.slug}`} className={`group overflow-hidden rounded-2xl bg-white ring-1 ring-primary/[0.06] ${panelHover}`}>
                <img src={sizedImage(item.image, 600)} alt={item.imageAlt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <span className="block p-3">
                  <span className="block text-[11px] font-semibold tracking-[0.14em] text-accent-dark uppercase">{item.region}</span>
                  <span className="mt-0.5 block font-display text-xl leading-tight text-primary">{item.title}</span>
                  <span className="mt-1 block text-xs text-secondary">
                    {item.nights} nights · from {formatInr(item.fromPrice)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
