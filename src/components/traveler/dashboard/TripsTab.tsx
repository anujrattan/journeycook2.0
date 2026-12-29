import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Globe2,
  Hotel,
  MessageCircle,
  Plane,
  PlaneTakeoff,
  ReceiptText,
  RefreshCw,
  Shield,
  Ticket,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DOCUMENT_KINDS, PAYMENT_MODES, type DocumentKind, type TravelerTrip } from '../../../../shared/journey'
import { monthNames } from '../../../data/destinations'
import { navigate } from '../../../lib/navigate'
import { useBusiness } from '../../../lib/business'
import { openItinerary } from '../../../lib/itineraryHtml'
import { dayPhotos, tripPhoto } from '../../../lib/tripLook'
import { actOnTrip, TravelerSignedOut, updateTripSelfProfile, useTravelerAuth } from '../../../lib/travelerClient'
import { longDate, rupees } from '../../../lib/tripFormat'
import { interestMessage, whatsappHref } from '../../../lib/whatsapp'
import { Link } from '../../portal/Link'
import { TripChecklistPanel, TripMessagesPanel } from '../DashboardV2Panels'
import { DayPlan } from '../DayPlan'
import { PackingList } from './PackingList'
import { TripPay } from './TripPay'
import { TripTravelers } from './TripTravelers'
import { MealOptions } from './ProfileTab'
import {
  findTripDestination,
  BUCKET_LABELS,
  tripDates,
  daysUntil,
  downloadTripCalendar,
  journeySteps,
  nightsBetween,
  tripBucket,
  tripProgress,
  type TripBucket,
} from './tripMeta'
import { cta, EmptyState, eyebrow, field, panel, panelHover, ProgressBar, quiet, Skeleton, StatusPill, StepTrack } from './ui'

type Filter = 'all' | 'upcoming' | 'planning' | 'past'

const FILTERS: { id: Filter; label: string; match: (bucket: TripBucket) => boolean }[] = [
  { id: 'all', label: 'All', match: () => true },
  { id: 'upcoming', label: 'Upcoming', match: (bucket) => bucket === 'upcoming' || bucket === 'travelling' },
  { id: 'planning', label: 'Planning', match: (bucket) => bucket === 'planning' },
  { id: 'past', label: 'Past', match: (bucket) => bucket === 'past' },
]

const DOC_ICON: Partial<Record<DocumentKind, LucideIcon>> = {
  flight: Plane,
  hotel: Hotel,
  ticket: Ticket,
  rail: Ticket,
  cruise: Ticket,
  transfer: Ticket,
  car: Ticket,
  receipt: ReceiptText,
  voucher: Ticket,
  activity: Ticket,
  insurance: Shield,
  invoice: ReceiptText,
  visa: Globe2,
}

export function TripsTab({
  trips,
  loading,
  loadError,
  selectedId,
  email,
  onRetry,
  onSelect,
  onUpdated,
  onError,
  onNotice,
}: {
  trips: TravelerTrip[]
  loading: boolean
  loadError: string | null
  selectedId: string
  email: string
  onRetry: () => void
  onSelect: (id: string | null) => void
  onUpdated: (trip: TravelerTrip, message: string) => void
  onError: (message: string) => void
  onNotice: (message: string) => void
}) {
  const [filter, setFilter] = useState<Filter>('all')

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading your trips" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <h1 className="sr-only">My trips</h1>
        {[0, 1, 2].map((key) => (
          <div key={key} className={`${panel} overflow-hidden`}>
            <Skeleton className="aspect-[16/9] w-full rounded-none" />
            <div className="p-5">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="mt-3 h-4 w-1/2" />
              <Skeleton className="mt-5 h-2 w-full" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (loadError) {
    return (
      <EmptyState icon={AlertTriangle} title="We could not load your trips." body={loadError} pageTitle="My trips">
        <button type="button" onClick={onRetry} className={cta}>
          <RefreshCw className="size-4" aria-hidden />
          Try again
        </button>
      </EmptyState>
    )
  }

  if (trips.length === 0) {
    return (
      <EmptyState
        pageTitle="My trips"
        icon={PlaneTakeoff}
        title="No trips on this email yet."
        body={`When the JourneyCook desk opens an itinerary for ${email}, it appears here with the plan, quote, payments and vouchers.`}
      >
        <Link href="/enquire" className={cta}>
          Plan a trip
          <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/packages" className={quiet}>
          Browse holidays
        </Link>
      </EmptyState>
    )
  }

  const selected = trips.find((trip) => trip.id === selectedId) ?? (trips.length === 1 ? trips[0]! : null)

  if (selected) {
    return (
      <TripDetail
        key={selected.id}
        trip={selected}
        canGoBack={trips.length > 1}
        onBack={() => onSelect(null)}
        onUpdated={onUpdated}
        onError={onError}
        onNotice={onNotice}
      />
    )
  }

  const counts = FILTERS.map((item) => ({ ...item, count: trips.filter((trip) => item.match(tripBucket(trip))).length }))
  const visible = trips.filter((trip) => FILTERS.find((item) => item.id === filter)!.match(tripBucket(trip)))

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
        <div>
          <p className={eyebrow}>Your journeys</p>
          <h1 className="mt-1 font-display text-[2.5rem] leading-[1.05] text-primary sm:text-5xl">My trips</h1>
          <p className="mt-2 text-sm text-secondary sm:text-[15px]">Itineraries, quotes, payments and vouchers for every trip on {email}.</p>
        </div>
        <Link href="/enquire" className={cta}>
          Plan a new trip
        </Link>
      </header>

      <div role="group" aria-label="Filter trips" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {counts
          .filter((item) => item.id === 'all' || item.count > 0)
          .map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                filter === item.id ? 'bg-ink text-white' : 'bg-white text-primary ring-1 ring-primary/12 hover:ring-primary/30'
              }`}
            >
              {item.label}
              <span className={`text-xs tabular-nums ${filter === item.id ? 'text-white/70' : 'text-secondary'}`}>{item.count}</span>
            </button>
          ))}
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((trip) => (
          <li key={trip.id}>
            <TripCard trip={trip} onOpen={() => onSelect(trip.id)} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function TripCard({ trip, onOpen }: { trip: TravelerTrip; onOpen: () => void }) {
  const photo = tripPhoto(trip, 800)
  const bucket = tripBucket(trip)
  const progress = tripProgress(trip)
  const needsYou = trip.phase === 'awaiting_approval' || trip.phase === 'quote_ready'
  const days = trip.start ? daysUntil(trip.start) : null
  return (
    <button type="button" onClick={onOpen} className={`${panel} ${panelHover} group flex h-full w-full cursor-pointer flex-col overflow-hidden text-left`}>
      <span className="relative block aspect-[16/9] w-full overflow-hidden bg-sand">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <span className="flex size-full items-center justify-center text-accent-dark">
            <PlaneTakeoff className="size-8" aria-hidden />
          </span>
        )}
        <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-primary shadow-sm">{BUCKET_LABELS[bucket]}</span>
          {bucket === 'upcoming' && days !== null ? (
            <span className="rounded-full bg-ink/85 px-2.5 py-1 text-xs font-semibold text-white">{days === 0 ? 'Today' : `In ${days} days`}</span>
          ) : null}
        </span>
      </span>
      <span className="flex flex-1 flex-col p-5">
        <span className="block font-display text-2xl leading-tight text-primary">{trip.title}</span>
        <span className="mt-1 block text-sm text-secondary">
          {[trip.destination, tripDates(trip)].filter(Boolean).join(' · ')}
        </span>
        <span className="mt-3 block">
          {needsYou ? (
            <StatusPill tone="attention">
              <AlertTriangle className="size-3.5" aria-hidden />
              Needs your approval
            </StatusPill>
          ) : bucket === 'past' ? (
            <StatusPill>Completed</StatusPill>
          ) : (
            <StatusPill tone="ok">{journeySteps(trip).find((step) => step.state !== 'done')?.detail ?? 'All set'}</StatusPill>
          )}
        </span>
        <span className="mt-auto block pt-5">
          <span className="mb-1.5 flex justify-between text-xs text-secondary">
            <span>Trip progress</span>
            <span className="tabular-nums">{progress}%</span>
          </span>
          <ProgressBar value={progress} label={`${trip.title} is ${progress}% complete`} />
        </span>
      </span>
    </button>
  )
}

const SECTIONS = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'payments', label: 'Payments' },
  { id: 'documents', label: 'Documents' },
  { id: 'travelers', label: 'Travelers' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'messages', label: 'Messages' },
]

function TripDetail({
  trip,
  canGoBack,
  onBack,
  onUpdated,
  onError,
  onNotice,
}: {
  trip: TravelerTrip
  canGoBack: boolean
  onBack: () => void
  onUpdated: (trip: TravelerTrip, message: string) => void
  onError: (message: string) => void
  onNotice: (message: string) => void
}) {
  const auth = useTravelerAuth()
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState<'itinerary' | 'quote' | null>(null)
  const [confirmQuote, setConfirmQuote] = useState(false)
  const [confirmPlan, setConfirmPlan] = useState(false)
  const [pending, setPending] = useState(false)
  const [myPhone, setMyPhone] = useState(trip.myProfile?.phone ?? '')
  const [myMeal, setMyMeal] = useState(trip.myProfile?.meal ?? '')

  const place = findTripDestination(trip)
  const photo = tripPhoto(trip, 1600)
  const business = useBusiness()
  const bucket = tripBucket(trip)
  const days = trip.start ? daysUntil(trip.start) : null
  const nights = nightsBetween(trip.start, trip.end)
  const steps = useMemo(() => journeySteps(trip), [trip])
  const price = rupees(trip.quote?.amount ?? null)
  const openPage = () => {
    if (!openItinerary(trip, { business })) onError('Allow pop-ups to open your itinerary.')
  }
  const waHref = whatsappHref(interestMessage({ place: trip.destination ?? '', trip: trip.title, kind: 'trip' }))
  const payHref = whatsappHref(
    `Hi JourneyCook, I would like to pay the balance of ${rupees(trip.balance) ?? ''} for ${trip.title}. Please share the payment details.`,
  )
  const canPayHere = Boolean(trip.billing && (trip.billing.online || trip.billing.upi || trip.billing.bank))
  const showDocsSection = trip.documents.length > 0

  async function act(action: string, detail?: string) {
    setPending(true)
    try {
      const updated = await actOnTrip(trip.id, action, detail)
      const messages: Record<string, string> = {
        approve: 'Itinerary approved. Your advisor will prepare the quote next.',
        request_changes: 'Your note is with the desk. They will revise the plan.',
        accept_quote: 'Quote approved. Your advisor will confirm dates and payment.',
        decline_quote: 'Your note is with the desk. They will revise the quote.',
      }
      onUpdated(updated, messages[action] ?? 'Saved.')
      setAsking(null)
      setConfirmQuote(false)
      setConfirmPlan(false)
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
    try {
      onUpdated(await updateTripSelfProfile(trip.id, myPhone, myMeal), 'Your details for this trip are saved.')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Could not update your details.')
    } finally {
      setPending(false)
    }
  }

  const quoteForm = (
    <div className="mt-6">
      {asking === 'quote' ? (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void act('decline_quote', note)
          }}
        >
          <label className="text-sm font-semibold text-primary" htmlFor="dash-quote-note">
            What should change in the quote?
          </label>
          <textarea
            id="dash-quote-note"
            required
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="For example: a lower budget, a different hotel, or fewer nights."
            className={`${field} py-3`}
          />
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className={cta}>
              {pending ? 'Sending…' : 'Send to the desk'}
            </button>
            <button type="button" className={quiet} onClick={() => setAsking(null)}>
              Cancel
            </button>
          </div>
        </form>
      ) : confirmQuote ? (
        <div className="rounded-2xl bg-sand/70 p-4">
          <p className="text-sm font-semibold text-primary">
            Approve {price ?? 'this quote'} for {trip.title}?
          </p>
          <p className="mt-1 text-sm text-secondary">Your advisor will then confirm the dates and share the payment details.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={pending} className={cta} onClick={() => void act('accept_quote')}>
              <CheckCircle2 className="size-4" aria-hidden />
              {pending ? 'Approving…' : 'Yes, approve the quote'}
            </button>
            <button type="button" className={quiet} onClick={() => setConfirmQuote(false)}>
              Not yet
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" className={cta} onClick={() => setConfirmQuote(true)}>
            Approve quote
          </button>
          <button type="button" className={quiet} onClick={() => setAsking('quote')}>
            Ask for changes
          </button>
        </div>
      )}
    </div>
  )

  return (
    <div className="grid gap-6">
      {canGoBack ? (
        <button
          type="button"
          onClick={onBack}
          className="-ml-2 inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-full px-3 text-sm font-semibold text-secondary transition-colors hover:bg-white hover:text-primary"
        >
          <ArrowLeft className="size-4" aria-hidden />
          All trips
        </button>
      ) : null}

      <section aria-labelledby="trip-title" className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink text-white">
        {photo ? <img src={photo} alt="" className="absolute inset-0 -z-20 size-full object-cover" /> : null}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(14,23,38,0.55)_0%,rgba(14,23,38,0.9)_100%)] sm:bg-[linear-gradient(100deg,rgba(14,23,38,0.95)_0%,rgba(14,23,38,0.8)_50%,rgba(14,23,38,0.4)_100%)]" />
        <div className="p-6 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase">{BUCKET_LABELS[bucket]}</span>
            {bucket === 'upcoming' && days !== null ? (
              <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-semibold ring-1 ring-white/20">
                {days === 0 ? 'Departs today' : days === 1 ? 'Departs tomorrow' : `${days} days to go`}
              </span>
            ) : null}
          </div>
          <h1 id="trip-title" className="mt-3 max-w-2xl font-display text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
            {trip.title}
          </h1>
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
            {trip.destination ? (
              <div>
                <dt className="sr-only">Destination</dt>
                <dd>{trip.destination}</dd>
              </div>
            ) : null}
            <div>
              <dt className="sr-only">Dates</dt>
              <dd>{tripDates(trip)}</dd>
            </div>
            {nights ? (
              <div>
                <dt className="sr-only">Length</dt>
                <dd>{nights} nights</dd>
              </div>
            ) : null}
            {trip.party.length > 0 ? (
              <div className="flex items-center gap-1.5">
                <dt>
                  <Users className="size-4 text-[#7DD3FC]" aria-hidden />
                  <span className="sr-only">Travelers</span>
                </dt>
                <dd>{trip.party.map((member) => member.name).join(', ')}</dd>
              </div>
            ) : null}
          </dl>
          <div className="mt-6 flex flex-wrap gap-2">
            {trip.days.length > 0 && trip.phase !== 'preparing' ? (
              <button
                type="button"
                onClick={openPage}
                className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-ink transition-colors hover:bg-sand sm:min-h-11 sm:w-auto"
              >
                <BookOpen className="size-4" aria-hidden />
                View full itinerary
              </button>
            ) : null}
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/10 sm:flex-none sm:px-5"
            >
              <MessageCircle className="size-4 text-[#4ADE80]" aria-hidden />
              Ask my advisor
            </a>
            {trip.start ? (
              <button
                type="button"
                onClick={() => {
                  if (downloadTripCalendar(trip)) onNotice('Calendar file downloaded. Open it to add the trip to your calendar.')
                }}
                className="inline-flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/10 sm:flex-none sm:px-5"
              >
                <CalendarPlus className="size-4" aria-hidden />
                <span className="sm:hidden">Calendar</span>
                <span className="hidden sm:inline">Add to calendar</span>
              </button>
            ) : null}
          </div>
        </div>
      </section>

      <section aria-label="Trip progress" className={`${panel} p-5 sm:p-6`}>
        <StepTrack steps={steps} label={`Progress for ${trip.title}`} />
      </section>

      <nav
        aria-label="Trip sections"
        className="sticky top-0 z-10 -mx-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden border-y border-primary/[0.06] bg-background/90 px-4 py-2 backdrop-blur lg:top-4 lg:mx-0 lg:rounded-full lg:border lg:bg-white/90 lg:px-2"
      >
        <ul className="flex w-max gap-1">
          {SECTIONS.filter((item) => item.id !== 'documents' || showDocsSection).map((item) => (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={(event) => {
                  event.preventDefault()
                  document.getElementById(item.id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
                }}
                className="inline-flex min-h-11 items-center rounded-full px-3.5 lg:min-h-9 text-sm font-semibold text-secondary transition-colors hover:bg-white hover:text-primary lg:hover:bg-background"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="contents min-w-0 gap-6 lg:grid">
          {trip.phase === 'quote_ready' && trip.quote ? (
            <section aria-labelledby="quote-title" className={`${panel} min-w-0 border-l-4 border-accent p-5 sm:p-7`}>
              <p className={eyebrow}>Quote ready for your approval</p>
              <h2 id="quote-title" className="mt-2 font-display text-4xl text-primary tabular-nums">
                {price ?? trip.quote.title}
              </h2>
              {price && trip.quote.title ? <p className="mt-2 text-base font-semibold text-primary">{trip.quote.title}</p> : null}
              {trip.quote.summary ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">{trip.quote.summary}</p> : null}
              {trip.quote.includes ? (
                <div className="mt-4 rounded-2xl bg-background/70 p-4">
                  <p className="text-xs font-semibold text-primary">What’s included</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-secondary">{trip.quote.includes}</p>
                </div>
              ) : null}
              {trip.quote.validUntil ? <p className="mt-3 text-xs text-secondary">Valid until {longDate(trip.quote.validUntil)}.</p> : null}
              {quoteForm}
            </section>
          ) : null}

          <section id="itinerary" aria-labelledby="itinerary-title" className={`${panel} min-w-0 scroll-mt-20 p-5 sm:p-7`}>
            {trip.phase === 'preparing' ? (
              <div className="flex items-start gap-4">
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-accent-dark">
                  <FileText className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 id="itinerary-title" className="font-display text-3xl text-primary">
                    The desk is writing your days.
                  </h2>
                  <p className="mt-2 max-w-prose text-sm leading-relaxed text-secondary">
                    You will get an email when there is an itinerary to approve. Most plans are ready within six hours.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className={eyebrow}>{trip.days.length} {trip.days.length === 1 ? 'day' : 'days'}</p>
                    <h2 id="itinerary-title" className="mt-1 font-display text-3xl text-primary">
                      {trip.phase === 'awaiting_approval' || trip.phase === 'changes_requested' ? 'Proposed itinerary' : 'Your itinerary'}
                    </h2>
                  </div>
                  {trip.phase === 'awaiting_approval' ? (
                    <a href="#approve-plan" className="hidden text-sm lg:inline font-semibold text-accent-dark underline-offset-4 hover:underline">
                      Jump to approval
                    </a>
                  ) : null}
                  {trip.days.length > 0 ? (
                    <button type="button" onClick={openPage} className="hidden min-h-11 cursor-pointer lg:inline-flex items-center gap-2 text-sm font-semibold text-accent-dark underline-offset-4 hover:underline">
                      <ExternalLink className="size-4" aria-hidden />
                      Open full itinerary
                    </button>
                  ) : null}
                </div>
                {trip.phase === 'awaiting_approval' ? (
                  <p className="mt-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
                    Read the plan below, then approve it or tell us what to change.
                  </p>
                ) : null}
                {trip.phase === 'changes_requested' ? (
                  <p className="mt-4 rounded-2xl bg-sand/80 px-4 py-3 text-sm text-primary">Your advisor is revising this plan based on your note.</p>
                ) : null}
                <div className="mt-7">
                  {trip.days.length > 0 ? <DayPlan days={trip.days} photos={dayPhotos(trip)} /> : <p className="text-sm text-secondary">The days are still being added.</p>}
                </div>
                {trip.phase === 'awaiting_approval' ? (
                  <div
                    id="approve-plan"
                    className={`-mx-5 mt-8 -mb-5 scroll-mt-20 rounded-b-[1.5rem] border-t border-primary/[0.08] bg-white px-5 py-4 sm:mx-0 sm:mb-0 sm:rounded-none sm:px-0 sm:pt-6 sm:pb-0 ${
                      asking === 'itinerary' ? '' : 'max-lg:sticky max-lg:bottom-[calc(3.5rem+env(safe-area-inset-bottom))] max-lg:z-10'
                    }`}
                  >
                    {asking === 'itinerary' ? (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          void act('request_changes', note)
                        }}
                      >
                        <label className="text-sm font-semibold text-primary" htmlFor="dash-change-note">
                          What should change?
                        </label>
                        <textarea
                          id="dash-change-note"
                          required
                          rows={3}
                          value={note}
                          onChange={(event) => setNote(event.target.value)}
                          placeholder="For example: one more night in Ubud, or a slower first day."
                          className={`${field} py-3`}
                        />
                        <div className="mt-3 flex flex-wrap gap-3">
                          <button type="submit" disabled={pending} className={cta}>
                            {pending ? 'Sending…' : 'Send to the desk'}
                          </button>
                          <button type="button" className={quiet} onClick={() => setAsking(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : confirmPlan ? (
                      <div>
                        <p className="text-sm font-semibold text-primary">Approve these {trip.days.length === 1 ? 'plans' : `${trip.days.length} days`}?</p>
                        <p className="mt-1 text-sm text-secondary">Your advisor will prepare the quote next.</p>
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:gap-3">
                          <button type="button" disabled={pending} className={cta} onClick={() => void act('approve')}>
                            <CheckCircle2 className="size-4" aria-hidden />
                            {pending ? 'Approving…' : 'Yes, approve'}
                          </button>
                          <button type="button" className={quiet} onClick={() => setConfirmPlan(false)}>
                            Not yet
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-3">
                        <button type="button" className={cta} onClick={() => setConfirmPlan(true)}>
                          Approve
                        </button>
                        <button type="button" className={quiet} onClick={() => setAsking('itinerary')}>
                          Ask for a change
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
              </>
            )}
          </section>

          <div id="messages" className="order-4 min-w-0 scroll-mt-20 lg:order-none">
            <TripMessagesPanel tripId={trip.id} messages={trip.messages} onUpdated={(updated) => onUpdated(updated, 'Message sent to your advisor.')} onError={(msg) => msg && onError(msg)} />
          </div>

          {bucket !== 'past' ? (
            <div className="order-5 min-w-0 lg:order-none">
              <PackingList tripId={trip.id} />
            </div>
          ) : null}
        </div>

        <div className="contents min-w-0 gap-6 lg:grid">
          <div className="order-2 min-w-0 lg:order-none">
          <TripTravelers
            trip={trip}
            email={auth.email ?? ''}
            profile={auth.profile}
            companions={auth.companions}
            documents={auth.documents}
            locked={bucket === 'past'}
            onUpdated={onUpdated}
            onError={onError}
          />
          </div>
          <section id="payments" aria-label="Payments" className={`${panel} order-1 min-w-0 scroll-mt-20 p-5 sm:p-6 lg:order-none`}>
            <p className={eyebrow}>Payments</p>
            {trip.total !== null || trip.payments.length > 0 ? (
              <>
                <h2 id="payments-title" className="mt-2 font-display text-3xl text-primary tabular-nums">
                  {trip.balance !== null && trip.balance <= 0 ? 'Fully paid' : (rupees(trip.balance) ?? rupees(trip.total) ?? '—')}
                </h2>
                <p className="text-sm text-secondary">{trip.balance !== null && trip.balance > 0 ? 'Balance due' : trip.total ? `Total ${rupees(trip.total)}` : ''}</p>
                {trip.total ? (
                  <div className="mt-4">
                    <ProgressBar value={((trip.paid ?? 0) / trip.total) * 100} label={`${Math.round(((trip.paid ?? 0) / trip.total) * 100)}% paid`} />
                    <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-secondary">Total</dt>
                        <dd className="mt-0.5 font-semibold text-primary tabular-nums">{rupees(trip.total) ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-secondary">Paid</dt>
                        <dd className="mt-0.5 font-semibold text-primary tabular-nums">{rupees(trip.paid ?? 0) ?? '₹0'}</dd>
                      </div>
                      <div>
                        <dt className="text-secondary">Balance</dt>
                        <dd className="mt-0.5 font-semibold text-accent-dark tabular-nums">
                          {trip.balance === null ? '—' : trip.balance <= 0 ? 'Settled' : rupees(trip.balance)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : null}
                {trip.payments.length > 0 ? (
                  <ul className="mt-5 divide-y divide-primary/[0.06] border-t border-primary/[0.06] text-sm">
                    {trip.payments.map((payment) => (
                      <li key={payment.id} className="flex items-start justify-between gap-3 py-3">
                        <span className="min-w-0">
                          <span className="block text-primary">
                            {longDate(payment.date)}
                            {payment.refund ? ' · Refund' : ''}
                          </span>
                          <span className="block text-xs text-secondary">
                            {PAYMENT_MODES.find((mode) => mode.id === payment.mode)?.label ?? payment.mode}
                            {payment.note ? ` · ${payment.note}` : ''}
                          </span>
                        </span>
                        <span className="shrink-0 font-semibold text-primary tabular-nums">
                          {payment.refund ? '− ' : ''}
                          {rupees(payment.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {trip.billing ? <TripPay trip={trip} billing={trip.billing} onUpdated={onUpdated} /> : null}
                {trip.balance !== null && trip.balance > 0 ? (
                  <a href={payHref} target="_blank" rel="noreferrer" className={`${canPayHere ? quiet : cta} mt-5 w-full`}>
                    <Wallet className="size-4" aria-hidden />
                    {canPayHere ? 'Ask about payment' : 'Request a payment link'}
                  </a>
                ) : null}
              </>
            ) : (
              <>
                <h2 id="payments-title" className="mt-2 font-display text-2xl text-primary">
                  Nothing to pay yet
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-secondary">Your payment plan appears here once the quote is approved.</p>
              </>
            )}
          </section>

          {trip.quote && trip.phase !== 'quote_ready' && trip.phase !== 'preparing' && trip.phase !== 'awaiting_approval' && trip.phase !== 'changes_requested' ? (
            <section aria-labelledby="quote-side-title" className={`${panel} order-1 min-w-0 p-5 sm:p-6 lg:order-none`}>
              <div className="flex items-start justify-between gap-3">
                <p className={eyebrow}>Quote</p>
                {trip.quote.status === 'accepted' ? (
                  <StatusPill tone="ok">
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Approved
                  </StatusPill>
                ) : trip.quote.status === 'declined' ? (
                  <StatusPill>Being revised</StatusPill>
                ) : null}
              </div>
              <h2 id="quote-side-title" className="mt-2 font-display text-3xl text-primary tabular-nums">
                {price ?? trip.quote.title}
              </h2>
              {price && trip.quote.title ? <p className="mt-1 text-sm font-semibold text-primary">{trip.quote.title}</p> : null}
              {trip.quote.summary ? <p className="mt-2 text-sm leading-relaxed text-secondary">{trip.quote.summary}</p> : null}
              {trip.quote.includes ? (
                <details className="group mt-3">
                  <summary className="cursor-pointer list-none text-sm font-semibold text-navy marker:hidden">
                    <span className="group-open:hidden">Show what’s included</span>
                    <span className="hidden group-open:inline">Hide what’s included</span>
                  </summary>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-secondary">{trip.quote.includes}</p>
                </details>
              ) : null}
            </section>
          ) : null}

          {showDocsSection ? (
            <section id="documents" aria-labelledby="docs-title" className={`${panel} order-1 min-w-0 scroll-mt-20 p-5 sm:p-6 lg:order-none`}>
              <p className={eyebrow}>From your advisor</p>
              <h2 id="docs-title" className="mt-1 font-display text-2xl text-primary">
                Your trip documents
              </h2>
              <ul className="mt-4 grid gap-2">
                {trip.documents.map((doc) => {
                  const Icon = DOC_ICON[doc.kind] ?? FileText
                  const href = `/api/traveler/file?lead=${trip.id}&doc=${doc.id}`
                  return (
                    <li key={doc.id}>
                      <a href={href} className={`${panelHover} flex items-center gap-3 rounded-2xl bg-background/60 p-3 ring-1 ring-primary/[0.05]`}>
                        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-navy ring-1 ring-primary/[0.06]">
                          <Icon className="size-[18px]" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-primary">{doc.name}</span>
                          <span className="block text-xs text-secondary">{DOCUMENT_KINDS.find((item) => item.id === doc.kind)?.label ?? doc.kind}</span>
                        </span>
                        <Download className="size-4 shrink-0 text-secondary" aria-hidden />
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}

          <div id="checklist" className="order-3 min-w-0 scroll-mt-20 lg:order-none">
            <TripChecklistPanel trip={trip} profile={auth.profile} companions={auth.companions} vaultDocs={auth.documents} />
          </div>

          {place ? (
            <section aria-labelledby="know-title" className={`${panel} order-6 min-w-0 p-5 sm:p-6 lg:order-none`}>
              <p className={eyebrow}>Know before you go</p>
              <h2 id="know-title" className="mt-1 font-display text-2xl text-primary">
                {place.name}
              </h2>
              <dl className="mt-4 grid gap-4 text-sm">
                <div>
                  <dt className="font-semibold text-primary">Entry for Indian passports</dt>
                  <dd className="mt-0.5 leading-relaxed text-secondary">{place.visa}</dd>
                </div>
                {place.bestMonths.length > 0 ? (
                  <div>
                    <dt className="font-semibold text-primary">Best weather</dt>
                    <dd className="mt-0.5 text-secondary">{place.bestMonths.map((month) => monthNames[month - 1]?.slice(0, 3)).join(', ')}</dd>
                  </div>
                ) : null}
                {place.landAt.length > 0 ? (
                  <div>
                    <dt className="font-semibold text-primary">Where you land</dt>
                    <dd className="mt-0.5 leading-relaxed text-secondary">{place.landAt.map((item) => item.name).join(' · ')}</dd>
                  </div>
                ) : null}
              </dl>
              <Link href={`/destinations/${place.slug}`} className="mt-4 inline-flex text-sm font-semibold text-navy underline-offset-4 hover:underline">
                Read the {place.name} guide
              </Link>
            </section>
          ) : null}


          {trip.myProfile ? (
            <section aria-labelledby="self-title" className={`${panel} order-2 min-w-0 p-5 sm:p-6 lg:order-none`}>
              <p className={eyebrow}>For this trip</p>
              <h2 id="self-title" className="mt-1 font-display text-2xl text-primary">
                Your traveler details
              </h2>
              <form onSubmit={(event) => void saveSelf(event)} className="mt-4 grid gap-4">
                <div>
                  <label htmlFor="self-phone" className="text-sm font-semibold text-primary">
                    Phone
                  </label>
                  <input id="self-phone" type="tel" autoComplete="tel" maxLength={40} value={myPhone} onChange={(event) => setMyPhone(event.target.value)} className={field} />
                </div>
                <div>
                  <label htmlFor="self-meal" className="text-sm font-semibold text-primary">
                    Meal preference
                  </label>
                  <input
                    id="self-meal"
                    list="meal-options"
                    placeholder="e.g. Vegetarian, Jain, No nuts"
                    maxLength={80}
                    value={myMeal}
                    onChange={(event) => setMyMeal(event.target.value)}
                    className={field}
                  />
                  <MealOptions />
                </div>
                <button type="submit" disabled={pending} className={cta}>
                  {pending ? 'Saving…' : 'Update my details'}
                </button>
              </form>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
