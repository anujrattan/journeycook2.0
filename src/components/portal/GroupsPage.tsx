import {
  ArrowRight,
  BedDouble,
  BriefcaseBusiness,
  Bus,
  Check,
  FileCheck,
  MessageCircle,
  PartyPopper,
  Plane,
  Sparkles,
  Star,
  Trophy,
  UsersRound,
  UtensilsCrossed,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { destinations } from '../../data/destinations'
import { groupItineraries } from '../../data/itineraries'
import { useGoogleReviews } from '../../hooks/useGoogleReviews'
import { namedPlace, usePublishInterest } from '../../lib/interest'
import { intoView } from '../../lib/intoView'
import { upcomingMonths } from '../../lib/months'
import { GROUP_KINDS } from '../../../shared/crm'
import { submitGroupEnquiry } from '../../lib/submitEnquiry'
import { FadeIn } from '../ui/FadeIn'
import { Carousel, shelfItem } from './Carousel'
import { GoogleReviews } from './GoogleReviews'
import { HumanCheck } from './HumanCheck'
import { wrap } from './Link'
import { PackageCard } from './PackageCard'
import { Heading } from './SectionIntro'

const segments = [
  {
    icon: Trophy,
    title: 'Incentive and reward trips',
    detail: 'For dealers, channel partners and sales teams who earned it. Awards night, themed dinners and a trip they talk about.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Offsites and conferences',
    detail: 'A venue that works, sessions in the morning, the city in the evening, and one invoice for the company.',
  },
  {
    icon: PartyPopper,
    title: 'Weddings and celebrations',
    detail: 'Destination weddings, milestone birthdays and anniversaries, with guests arriving from more than one city.',
  },
  {
    icon: UsersRound,
    title: 'Clubs, associations and big families',
    detail: 'Rotary and business clubs, alumni groups, and three generations on one holiday at a pace that suits all of them.',
  },
]

const groupNeeds = [
  { icon: Plane, title: 'Group air fares', detail: 'Seats held together, with names added as your list firms up.' },
  { icon: FileCheck, title: 'Visas filed as one', detail: 'One checklist for everyone, documents gathered and tracked for you.' },
  { icon: BedDouble, title: 'Rooming lists', detail: 'Twins, doubles, singles and family rooms, matched to your list.' },
  { icon: Bus, title: 'One transfer plan', detail: 'Coaches sized to the group, timed to every arrival and departure.' },
  { icon: UtensilsCrossed, title: 'Indian, Jain and vegetarian meals', detail: 'Arranged with each restaurant before you land, not on the day.' },
  { icon: Sparkles, title: 'Evenings that feel like an event', detail: 'Gala dinners, cruises, awards nights and branded welcome kits.' },
  { icon: Check, title: 'Booked after we speak', detail: 'We take the dates, the group, and the hotels first, then book at the rates current at that time.' },
  { icon: MessageCircle, title: 'A desk on WhatsApp', detail: 'One group chat with the people running your trip, day and night.' },
]

const steps = [
  { title: 'Tell us the group', detail: 'Who is travelling, roughly how many, the month, and what the trip is for.' },
  { title: 'Talk it through', detail: 'Route, named hotels, and the events, once we know the dates and the group.' },
  { title: 'Lock it in', detail: 'Deposits, the names list, visas and rooming, handled in one place.' },
  { title: 'Travel with the desk', detail: 'The same team on call from the first airport to the last.' },
]

const groupSizes = ['10 to 20', '21 to 40', '41 to 80', '81 to 150', 'More than 150']

const fieldClass =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-white px-4 text-base text-primary transition-colors focus:border-navy/50 focus:outline-none'

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function GroupsPage() {
  const [kind, setKind] = useState(GROUP_KINDS[0] as string)

  // Honour a #section in the address on arrival, and when a link changes it while this page is open.
  useEffect(() => {
    const jump = () => {
      const id = window.location.hash.slice(1)
      if (id) window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 50)
    }
    jump()
    window.addEventListener('popstate', jump)
    return () => window.removeEventListener('popstate', jump)
  }, [])

  return (
    <>
      <GroupsHero />

      <section className={`${wrap} py-20 lg:py-28`} aria-labelledby="segments-title">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-end">
          <div id="segments-title">
            <Heading
              kicker="Who we plan for"
              title={
                <>
                  From fifteen people <span className="accent text-accent-dark">to a few hundred.</span>
                </>
              }
            />
          </div>
          <p className="max-w-lg text-[15px] leading-relaxed text-secondary lg:justify-self-end">
            A group is not a big couple. It needs seats held together, rooms that match a list, food everyone can eat, and someone
            who answers when forty people land at once.
          </p>
        </div>
        <FadeIn>
          <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {segments.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="rounded-[1.5rem] bg-white p-6 shadow-[0_16px_40px_rgba(11,20,38,0.06)] ring-1 ring-primary/[0.05] lg:p-7">
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-sand text-accent-dark">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-5 font-display text-2xl leading-tight text-primary">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-secondary">{detail}</p>
              </li>
            ))}
          </ul>
        </FadeIn>
      </section>

      <section className="bg-white py-20 lg:py-28" aria-labelledby="needs-title">
        <div className={`${wrap} grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]`}>
          <div className="lg:sticky lg:top-[calc(var(--nav-height)+2rem)] lg:self-start" id="needs-title">
            <Heading
              kicker="What the desk handles"
              title={
                <>
                  The parts that go wrong <span className="accent text-accent-dark">with groups.</span>
                </>
              }
              lede="Each of these is somebody’s job on your trip, agreed before anyone flies."
            />
          </div>
          <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
            {groupNeeds.map(({ icon: Icon, title, detail }) => (
              <li key={title} className="flex gap-4 border-t border-subtle pt-6">
                <Icon className="mt-0.5 size-5 shrink-0 text-accent-dark" aria-hidden />
                <span>
                  <span className="block text-[15px] font-semibold text-primary">{title}</span>
                  <span className="mt-1 block text-sm leading-relaxed text-secondary">{detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${wrap} py-20 lg:py-28`} aria-labelledby="steps-title">
        <div id="steps-title">
          <Heading
            kicker="How a group trip runs"
            title={
              <>
                Four steps, <span className="accent text-accent-dark">one desk.</span>
              </>
            }
          />
        </div>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="relative rounded-[1.5rem] bg-sand/60 p-6 lg:p-7">
              <span className="font-display text-5xl leading-none text-accent-dark/70 tabular-nums">0{index + 1}</span>
              <h3 className="mt-6 text-lg font-semibold text-primary">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">{step.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${wrap} pb-8`} aria-label="Group itineraries">
        <Carousel
          label="Group itineraries"
          title={
            <Heading
              kicker="Already run"
              title={
                <>
                  Group plans, <span className="accent text-accent-dark">night by night.</span>
                </>
              }
              lede="These are trips the desk has already taken out. Tell us the dates and who is travelling. Nothing is booked until we have spoken."
            />
          }
        >
          {groupItineraries.map((item) => (
            <PackageCard key={item.slug} item={item} className={shelfItem} />
          ))}
        </Carousel>
      </section>

      <GoogleReviews
        kicker="From recent groups"
        title={
          <>
            Reviewed by the people <span className="accent text-accent-dark">who travelled.</span>
          </>
        }
        summary={
          <>
            Many recent reviews on Google come from incentive and group trips.{' '}
            <span className="italic text-accent-dark">Read what the groups said.</span>
          </>
        }
      />

      <GroupForm kind={kind} onKindChange={setKind} />
    </>
  )
}

function GroupsHero() {
  const reviews = useGoogleReviews()
  const image = destinations.find((place) => place.slug === 'vietnam')?.image

  return (
    <section className="relative flex min-h-[40rem] flex-col overflow-hidden bg-ink lg:h-[88svh] lg:max-h-[54rem] lg:min-h-[42rem]">
      {image && (
        <img
          src={image.replace('w=1800', 'w=2400')}
          alt=""
          className="absolute inset-0 h-full w-full origin-top animate-kenburns-hero object-cover object-[center_18%]"
          fetchPriority="high"
        />
      )}
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/45 to-transparent" aria-hidden />
      <div className="absolute inset-x-0 bottom-0 h-[75%] bg-gradient-to-t from-ink/90 via-ink/45 to-transparent" aria-hidden />
      <div className="absolute inset-y-0 left-0 hidden w-[60%] bg-gradient-to-r from-ink/65 via-ink/25 to-transparent lg:block" aria-hidden />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-6 pt-[calc(var(--nav-height)+6rem)] pb-16 lg:px-8 lg:pb-20">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.22em] text-[#7DD3FC] uppercase">Groups, incentives and corporate</p>
          <h1 className="mt-4 font-display text-[3rem] leading-[0.98] text-white sm:text-6xl lg:text-[5.25rem]">
            Group travel,
            <br />
            <span className="italic text-[#7DD3FC]">run like clockwork.</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-[17px]">
            Dealer and channel-partner incentives, company offsites, weddings and big family trips. Planned with you, then
            booked once the requirement and the current rates are clear.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => scrollToId('group-form')}
              className="inline-flex min-h-13 cursor-pointer items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink transition-colors hover:bg-sand"
            >
              Get a group proposal <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
          <a
            href={reviews.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex items-center gap-2 text-sm text-white/85 hover:text-white"
          >
            <Star className="size-4 fill-[#F4B400] text-[#F4B400]" aria-hidden />
            <span>
              <strong className="font-semibold text-white">{reviews.rating.toFixed(1)}</strong> on Google from {reviews.count} reviews
            </span>
          </a>
        </div>
      </div>
    </section>
  )
}

type Errors = Partial<Record<'firstName' | 'lastName' | 'email' | 'phone' | 'contact', string>>

function GroupForm({ kind, onKindChange }: { kind: string; onKindChange: (kind: string) => void }) {
  const months = upcomingMonths()
  const [organisation, setOrganisation] = useState('')
  const [destination, setDestination] = useState('')
  const [month, setMonth] = useState('')
  const [size, setSize] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const trap = useRef<HTMLInputElement>(null)
  const [sent, setSent] = useState(false)
  usePublishInterest({ place: namedPlace(destination), trip: '', kind: 'group' })

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const next: Errors = {}
    if (!firstName.trim()) next.firstName = 'Add a first name'
    if (!lastName.trim()) next.lastName = 'Add a last name'
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'That email does not look complete'
    if (phone.trim() && phone.replace(/\D/g, '').length < 8) next.phone = 'Add a fuller phone number'
    if (!email.trim() && !phone.trim()) next.contact = 'Add an email or a phone number so the desk can reply'
    setErrors(next)
    if (Object.keys(next).length > 0) {
      const firstInvalid = next.firstName ? 'g-first' : next.lastName ? 'g-last' : next.email ? 'g-email' : 'g-phone'
      document.getElementById(firstInvalid)?.focus()
      return
    }

    setSubmitting(true)
    setSubmitError('')
    const result = await submitGroupEnquiry({
      kind,
      organisation,
      firstName,
      lastName,
      email,
      phone,
      destination,
      month,
      size,
      budget: '',
      note,
      website: trap.current?.value ?? '',
    })
    setSubmitting(false)
    if (!result.ok) {
      setSubmitError(result.error)
      return
    }
    setSent(true)
  }

  return (
    <section id="group-form" className={`${wrap} scroll-mt-[calc(var(--nav-height)+1rem)] py-20 lg:py-28`} aria-labelledby="group-form-title">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <div id="group-form-title">
          <Heading
            kicker="Group proposal"
            title={
              <>
                Tell us about <span className="accent text-accent-dark">the group.</span>
              </>
            }
            lede="Tell us the dates and who is travelling. The desk comes back with questions, then books at the rates current then."
          />
          <div className="mt-8 flex items-center gap-3 rounded-2xl bg-sand/60 p-5">
            <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={44} height={44} className="size-11 rounded-full" />
            <p className="text-sm leading-relaxed text-secondary">
              Nothing is booked or charged when you send this. It starts a conversation with the desk.
            </p>
          </div>
        </div>

        {sent ? (
          <div ref={intoView} className="rounded-[1.75rem] bg-white p-8 shadow-[0_16px_40px_rgba(11,20,38,0.06)] ring-1 ring-primary/[0.05] lg:p-10" role="status">
            <span className="inline-flex size-12 items-center justify-center rounded-full bg-navy text-white">
              <Check className="size-6" aria-hidden />
            </span>
            <h3 className="mt-6 font-display text-4xl text-primary">Thank you, {firstName.trim()}.</h3>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-secondary">
              The desk has your group brief and will be in touch, usually the same working day.
            </p>
          </div>
        ) : (
          <form
            onSubmit={submit}
            noValidate
            className="relative grid gap-5 rounded-[1.75rem] bg-white p-6 shadow-[0_16px_40px_rgba(11,20,38,0.06)] ring-1 ring-primary/[0.05] sm:grid-cols-2 lg:p-10"
          >
            <HumanCheck inputRef={trap} />
            <Field label="What kind of trip?" htmlFor="g-kind" wide>
              <select id="g-kind" value={kind} onChange={(event) => onKindChange(event.target.value)} className={`${fieldClass} field-select`}>
                {GROUP_KINDS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            <Field label="Company or organisation (optional)" htmlFor="g-org" wide>
              <input id="g-org" value={organisation} onChange={(event) => setOrganisation(event.target.value)} className={fieldClass} autoComplete="organization" />
            </Field>
            <Field label="Where to?" htmlFor="g-where">
              <input
                id="g-where"
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                placeholder="Vietnam, Bali, open to ideas…"
                className={fieldClass}
              />
            </Field>
            <Field label="When?" htmlFor="g-month">
              <select id="g-month" value={month} onChange={(event) => setMonth(event.target.value)} className={`${fieldClass} field-select`}>
                <option value="">Not fixed yet</option>
                {months.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            <Field label="How many people?" htmlFor="g-size" wide>
              <select id="g-size" value={size} onChange={(event) => setSize(event.target.value)} className={`${fieldClass} field-select`}>
                <option value="">Choose a range</option>
                {groupSizes.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            <Field label="First name" htmlFor="g-first" error={errors.firstName}>
              <input
                id="g-first"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                className={fieldClass}
                autoComplete="given-name"
                aria-invalid={Boolean(errors.firstName)}
                aria-describedby={errors.firstName ? 'g-first-error' : undefined}
              />
            </Field>
            <Field label="Last name" htmlFor="g-last" error={errors.lastName}>
              <input
                id="g-last"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                className={fieldClass}
                autoComplete="family-name"
                aria-invalid={Boolean(errors.lastName)}
                aria-describedby={errors.lastName ? 'g-last-error' : undefined}
              />
            </Field>
            <Field label="Email" htmlFor="g-email" error={errors.email}>
              <input
                id="g-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={fieldClass}
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'g-email-error' : undefined}
              />
            </Field>
            <Field label="Phone or WhatsApp" htmlFor="g-phone" error={errors.phone ?? errors.contact}>
              <input
                id="g-phone"
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className={fieldClass}
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone || errors.contact)}
                aria-describedby={errors.phone || errors.contact ? 'g-phone-error' : undefined}
              />
            </Field>
            <Field label="Anything else? (optional)" htmlFor="g-note" wide>
              <textarea
                id="g-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={4}
                placeholder="An awards night, a conference day, dietary needs…"
                className={`${fieldClass} py-3`}
              />
            </Field>
            {submitError && (
              <p className="text-sm text-danger sm:col-span-2" role="alert">
                {submitError}
              </p>
            )}
              <p className="text-xs leading-relaxed text-secondary sm:col-span-2">
                We use these details only to plan your trip. Read our{' '}
                <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-navy underline underline-offset-4">
                  privacy policy
                </a>
                .
              </p>
            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-8 text-sm font-semibold text-white transition-colors hover:bg-navy disabled:opacity-60 sm:w-auto"
              >
                {submitting ? 'Sending…' : 'Send the group brief'}
                {!submitting && <ArrowRight className="size-4" aria-hidden />}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}

function Field({
  label,
  htmlFor,
  error,
  wide = false,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  wide?: boolean
  children: ReactNode
}) {
  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-primary">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-error`} className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
