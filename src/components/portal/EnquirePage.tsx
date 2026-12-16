import { Check, Clock3, FileText, PhoneCall, ShieldCheck } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { allTrips, findOffer, findPackage, formatInr, packages, priceNote } from '../../data/catalog'
import { isGroupPlan } from '../../data/itineraries'
import { matchDestination } from '../../data/destinations'
import { partySizes, upcomingMonths } from '../../lib/months'
import { submitEnquiry } from '../../lib/submitEnquiry'
import { Link, wrap } from './Link'

const fieldClass =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-white px-4 text-base text-primary transition-colors focus:border-navy/50 focus:outline-none'

type Errors = {
  firstName?: string
  lastName?: string
  contact?: string
  email?: string
  phone?: string
}

export function EnquirePage({
  slug,
  offerId,
  when,
  party,
  place,
}: {
  slug: string | null
  offerId: string | null
  when?: string | null
  party?: string | null
  place?: string | null
}) {
  const selected = findPackage(slug)
  const offer = findOffer(offerId)
  const months = upcomingMonths()
  const knownParty = partySizes.find((size) => size === party)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [whatsappSame, setWhatsappSame] = useState(true)
  const [packageSlug, setPackageSlug] = useState(selected?.slug ?? '')
  const [travelers, setTravelers] = useState<string>(knownParty ?? '2')
  const [month, setMonth] = useState(when && months.includes(when) ? when : (months[0] ?? ''))
  const [note, setNote] = useState(place ? `Looking at ${place}.` : '')
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  const chosen = findPackage(packageSlug)
  const destination = place ? matchDestination(place) : undefined

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const next: Errors = {}
    if (!firstName.trim()) next.firstName = 'Add a first name'
    if (!lastName.trim()) next.lastName = 'Add a last name'
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'That email does not look complete'
    }
    const digits = phone.replace(/\D/g, '')
    if (phone.trim() && digits.length < 8) next.phone = 'Add a fuller phone number'
    if (!email.trim() && !phone.trim()) {
      next.contact = 'Add an email or a phone number so the desk can reply'
    }
    setErrors(next)
    if (Object.keys(next).length > 0) {
      const firstInvalid = next.firstName ? 'first-name' : next.lastName ? 'last-name' : next.email ? 'email' : 'phone'
      document.getElementById(firstInvalid)?.focus()
      return
    }

    setSubmitting(true)
    setSubmitError(null)
    const result = await submitEnquiry({
      firstName,
      lastName,
      email,
      phone,
      whatsappSame: Boolean(phone.trim()) && whatsappSame,
      packageSlug: chosen?.slug ?? null,
      packageTitle: chosen?.title ?? null,
      offerId: offer && offer.packageSlug === chosen?.slug ? offer.id : null,
      offerTitle: offer && offer.packageSlug === chosen?.slug ? offer.title : null,
      travelers,
      month,
      note,
    })
    setSubmitting(false)
    if (!result.ok) {
      setSubmitError(result.error)
      return
    }
    setSent(true)
  }

  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className={`${chosen || destination ? 'order-2' : 'order-1'} min-w-0 lg:order-1`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Plan my trip</p>
          <h1 className="mt-4 font-display text-5xl leading-[1.02] text-primary lg:text-6xl">
            {chosen ? (
              <>
                Ask about <span className="text-accent-dark">{chosen.title}</span>
              </>
            ) : destination ? (
              <>
                Your <span className="text-accent-dark">{destination.name}</span> trip, written for you
              </>
            ) : (
              <>
                Tell us about <span className="text-accent-dark">the trip.</span>
              </>
            )}
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-secondary">
            {chosen && isGroupPlan(chosen)
              ? 'Two minutes here. Tell us the dates and who is travelling. The desk talks it through, then books at the rates current then. Nothing is held or charged.'
              : 'Two minutes here. Usually within six hours, the desk replies with the route, the hotels named, and a price per person. Nothing is held or charged.'}
          </p>

          {sent ? (
            <div className="mt-10 max-w-xl rounded-[1.75rem] bg-white p-8 shadow-[0_16px_40px_rgba(11,20,38,0.07)]" role="status">
              <span className="relative inline-flex">
                <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={56} height={56} className="size-14 rounded-full ring-1 ring-primary/10" />
                <span className="absolute -right-1 -bottom-1 inline-flex size-6 items-center justify-center rounded-full bg-navy text-white ring-2 ring-white">
                  <Check className="size-3.5" aria-hidden />
                </span>
              </span>
              <p className="mt-5 font-display text-3xl text-primary">We have your note.</p>
              <p className="mt-2 text-base leading-relaxed text-secondary">
                {chosen && isGroupPlan(chosen)
                  ? 'The desk will write back on the email or phone you gave, and talk through the trip before anything is booked.'
                  : 'The desk will write back on the email or phone you gave, with a plan and a price.'}
              </p>
              <Link href="/packages" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-navy">
                Keep browsing trips
              </Link>
            </div>
          ) : (
            <form className="mt-10 grid max-w-2xl gap-6 rounded-[1.75rem] bg-white/70 p-6 ring-1 ring-primary/[0.05] sm:p-8" onSubmit={onSubmit} noValidate>
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="First name" htmlFor="first-name" error={errors.firstName}>
                  <input
                    id="first-name"
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(event) => setFirstName(event.target.value)}
                    className={fieldClass}
                    aria-invalid={Boolean(errors.firstName)}
                  />
                </Field>
                <Field label="Last name" htmlFor="last-name" error={errors.lastName}>
                  <input
                    id="last-name"
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(event) => setLastName(event.target.value)}
                    className={fieldClass}
                    aria-invalid={Boolean(errors.lastName)}
                  />
                </Field>
              </div>
              <Field label="Email" htmlFor="email" error={errors.email}>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={fieldClass}
                  aria-invalid={Boolean(errors.email)}
                />
              </Field>
              <Field label="Phone" htmlFor="phone" error={errors.phone ?? errors.contact}>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className={fieldClass}
                  aria-invalid={Boolean(errors.phone || errors.contact)}
                />
              </Field>
              <label className="flex min-h-11 items-center gap-3 text-sm text-primary">
                <input
                  type="checkbox"
                  checked={whatsappSame}
                  onChange={(event) => setWhatsappSame(event.target.checked)}
                  className="size-4 accent-navy"
                />
                WhatsApp is fine on this number
              </label>
              <Field label="Package" htmlFor="package">
                <select
                  id="package"
                  value={packageSlug}
                  onChange={(event) => setPackageSlug(event.target.value)}
                  className={fieldClass}
                >
                  <option value="">Not sure yet</option>
                  {allTrips().map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {isGroupPlan(item) ? `${item.title} (group)` : item.title}
                    </option>
                  ))}
                </select>
              </Field>
              {offer && chosen?.slug === offer.packageSlug && (
                <p className="text-sm text-secondary">This note is about the {offer.season} offer.</p>
              )}
              <div className="grid gap-6 sm:grid-cols-2">
                <Field label="When" htmlFor="month">
                  <select
                    id="month"
                    value={month}
                    onChange={(event) => setMonth(event.target.value)}
                    className={fieldClass}
                  >
                    {months.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Travellers" htmlFor="travelers">
                  <select
                    id="travelers"
                    value={travelers}
                    onChange={(event) => setTravelers(event.target.value)}
                    className={fieldClass}
                  >
                    {partySizes.map((count) => (
                      <option key={count} value={count}>
                        {count}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Note" htmlFor="note">
                <textarea
                  id="note"
                  rows={4}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  className={`${fieldClass} py-3`}
                />
              </Field>
              {submitError && (
                <p className="text-sm text-accent-dark" role="alert">
                  {submitError}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-14 cursor-pointer items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40"
              >
                {submitting ? 'Sending' : 'Send to the desk'}
              </button>
            </form>
          )}
        </div>

        <aside className={`${chosen || destination ? 'order-1' : 'order-2'} grid h-fit gap-5 lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)] lg:order-2`}>
          <div className="rounded-[1.75rem] bg-white p-6 shadow-[0_16px_40px_rgba(11,20,38,0.07)]">
          {chosen ? (
            <>
              <div className="aspect-[3/2] overflow-hidden rounded-[1.25rem]">
                <img
                  src={chosen.image}
                  alt={chosen.imageAlt}
                  width={800}
                  height={533}
                  className="h-full w-full object-cover"
                />
              </div>
              <h2 className="mt-4 font-display text-3xl leading-tight text-primary">{chosen.title}</h2>
              <p className="mt-2 text-sm text-secondary">
                {chosen.place}. {chosen.nights} nights.
              </p>
              <p className="mt-4 text-sm text-primary">
                {isGroupPlan(chosen)
                  ? `Group itinerary · ${chosen.groupDeparture}. Tell us the dates and who is travelling. Nothing is booked until the desk has spoken with you.`
                  : `Starts from ${formatInr(chosen.fromPrice)}, per person${chosen.groupDeparture ? ` · ${chosen.groupDeparture}` : ''}. ${priceNote(chosen)}`}
              </p>
              <Link
                href={`/packages/${chosen.slug}`}
                className="mt-4 inline-flex min-h-11 items-center text-sm text-navy"
              >
                Read the trip
              </Link>
            </>
          ) : destination ? (
            <>
              <div className="aspect-[3/2] overflow-hidden rounded-[1.25rem]">
                <img src={destination.image.replace('w=1800', 'w=800')} alt={destination.imageAlt} className="h-full w-full object-cover" />
              </div>
              <h2 className="mt-4 font-display text-3xl text-primary">{destination.name}</h2>
              <p className="mt-1 text-sm text-secondary">{destination.tagline}</p>
              <Link href={`/destinations/${destination.slug}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-navy">
                Read the {destination.name} guide
              </Link>
            </>
          ) : (
            <>
              <h2 className="font-display text-3xl text-primary">Or start from a trip</h2>
              <ul className="mt-4 grid gap-3">
                {packages.slice(0, 4).map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/enquire?journey=${item.slug}`}
                      className="text-sm text-navy hover:text-primary"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
          </div>
          <div className="rounded-[1.75rem] bg-ink p-6 text-white">
            <div className="flex items-center gap-3">
              <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={40} height={40} className="size-10 rounded-full" />
              <h2 className="font-display text-2xl">What happens next</h2>
            </div>
            <ol className="mt-4 grid gap-4 text-sm">
              {[
                {
                  icon: FileText,
                  text:
                    chosen && isGroupPlan(chosen)
                      ? 'The desk talks through the dates, the group, and the hotels.'
                      : 'The desk writes your plan: route, hotels, and price.',
                },
                { icon: Clock3, text: 'It usually reaches you within six hours.' },
                { icon: PhoneCall, text: 'Change anything with the same person, by call or WhatsApp.' },
                { icon: ShieldCheck, text: 'Nothing is held or charged until you say yes.' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-white/80">
                  <Icon className="mt-0.5 size-4 shrink-0 text-[#F3D3B8]" aria-hidden />
                  {text}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-primary">
        {label}
      </label>
      {children}
      {error && (
        <p className="mt-2 text-sm text-accent-dark" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
