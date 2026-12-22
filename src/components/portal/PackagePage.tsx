import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  Moon,
  ShieldCheck,
  Stamp,
  X,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { allTrips, findPackage, formatInr, nightsLabel, offers, priceNote, routeLine } from '../../data/catalog'
import { isGroupPlan } from '../../data/itineraries'
import { destinationFor, entryLabels } from '../../data/destinations'
import { partySizes, upcomingMonths } from '../../lib/months'
import { navigate } from '../../lib/navigate'
import { trackRecentView, useTravelerAuth } from '../../lib/travelerClient'
import { Carousel, shelfItem } from './Carousel'
import { Link, wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SaveButton } from './SaveButton'
import { kickerClass } from './SectionIntro'
import { StickyCta } from './StickyCta'

const notIncluded = [
  'Flights, unless you ask the desk to quote them',
  'Visa fees and travel insurance',
  'Meals not listed above',
  'Tips, and anything personal on the way',
]

export function PackagePage({ slug }: { slug: string }) {
  const auth = useTravelerAuth()
  const item = findPackage(slug)
  const months = upcomingMonths()
  const [month, setMonth] = useState(() => {
    const season = offers.find((entry) => entry.packageSlug === slug)?.season.toLowerCase()
    const offerMonth = season ? months.find((name) => season.includes(name.split(' ')[0].toLowerCase())) : undefined
    return offerMonth ?? months[1] ?? months[0] ?? ''
  })
  const [party, setParty] = useState('2')

  useEffect(() => {
    if (item && auth.email) {
      trackRecentView('package', item.slug)
    }
  }, [item, auth.email])

  if (!item) {
    return (
      <div className={`${wrap} py-20`}>
        <h1 className="font-display text-5xl text-primary">That trip is not listed</h1>
        <p className="mt-4 text-base text-secondary">It may have been renamed. The current list is on the trips page.</p>
        <Link href="/packages" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold text-navy">
          All trips
        </Link>
      </div>
    )
  }

  const offer = offers.find((entry) => entry.packageSlug === item.slug)
  const place = destinationFor(item.region)
  const cruise = item.includes.some((line) => /cruise fare/i.test(line))
  const catalogue = allTrips()
  const related = [
    ...catalogue.filter((entry) => entry.slug !== item.slug && entry.region === item.region),
    ...catalogue.filter((entry) => entry.slug !== item.slug && entry.region !== item.region && entry.style === item.style),
    ...catalogue.filter((entry) => entry.slug !== item.slug && entry.region !== item.region && entry.style !== item.style),
  ].slice(0, 8)
  const leftOut = item.excludes ?? notIncluded

  const enquireHref = (extra?: { month?: string; party?: string }) => {
    const params = new URLSearchParams({ journey: item.slug })
    if (offer) params.set('offer', offer.id)
    if (extra?.month) params.set('month', extra.month)
    if (extra?.party) params.set('travelers', extra.party)
    return `/enquire?${params.toString()}`
  }

  // First night number of each stop, e.g. [1, 3, 6]
  const startNights = item.route.reduce<number[]>(
    (starts, _stop, index) => [...starts, index === 0 ? 1 : starts[index - 1] + item.route[index - 1].nights],
    [],
  )

  return (
    <article>
      <header className="relative flex min-h-[40rem] items-end overflow-hidden bg-ink lg:h-[88svh] lg:max-h-[58rem]">
        <img
          src={item.image.replace('w=1800', 'w=2400')}
          alt={item.imageAlt}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full origin-top animate-kenburns-hero object-cover object-[center_18%]"
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[72%] bg-gradient-to-t from-ink/90 via-ink/45 to-transparent lg:h-[64%] lg:from-ink/80 lg:via-ink/30" aria-hidden />
        <div className={`${wrap} relative z-10 pt-[calc(var(--nav-height)+6rem)] pb-16 lg:pb-20`}>
          <nav aria-label="Breadcrumb" className="text-sm text-white/75">
            <Link href={cruise ? '/cruises' : '/packages'} className="hover:text-white">
              {cruise ? 'Cruises' : 'Trips'}
            </Link>
            {place && (
              <>
                <span aria-hidden> / </span>
                <Link href={`/destinations/${place.slug}`} className="hover:text-white">
                  {place.name}
                </Link>
              </>
            )}
          </nav>
          <div className="mt-4 flex flex-wrap gap-2">
            <Pill>
              <Moon className="size-3.5" aria-hidden /> {item.nights} nights
            </Pill>
            <Pill>
              <BedDouble className="size-3.5" aria-hidden /> {item.stayLevel}
            </Pill>
            {item.groupDeparture && <Pill accent>{item.groupDeparture}</Pill>}
            {offer && <Pill accent>{offer.season} offer</Pill>}
            <SaveButton kind="package" slug={item.slug} label={item.title} variant="pill" />
          </div>
          <h1 className="mt-5 max-w-4xl font-display text-5xl leading-[0.98] text-white sm:text-6xl lg:text-[5.5rem]">
            {item.title}
          </h1>
          <p className="mt-4 flex flex-wrap items-center gap-x-2 text-base text-white/85 sm:text-lg">
            <MapPin className="size-4 text-[#7DD3FC]" aria-hidden />
            {routeLine(item).split(' > ').map((stop, index, all) => (
              <span key={stop} className="inline-flex items-center gap-2">
                {stop}
                {index < all.length - 1 && <ArrowRight className="size-3.5 text-white/50" aria-hidden />}
              </span>
            ))}
          </p>
        </div>
      </header>

      <div className={`${wrap} grid gap-12 py-14 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start lg:py-20`}>
        <div className="min-w-0">
          <p className="font-display text-3xl leading-snug text-primary lg:text-[2.4rem] lg:leading-[1.2]">{item.summary}</p>

          <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] bg-primary/[0.07] sm:grid-cols-4">
            <Fact icon={Clock3} label="Length" value={`${item.nights} nights`} />
            <Fact icon={CalendarDays} label="Best time" value={item.bestTime} />
            <Fact icon={BedDouble} label="Stay" value={item.stayLevel} />
            <Fact icon={Stamp} label="Indian passport" value={place ? entryLabels[place.entry] : 'Ask the desk'} />
          </dl>

          <section className="mt-16">
            <p className={kickerClass}>The route</p>
            <h2 className="mt-3 font-display text-4xl text-primary lg:text-5xl">Night by night</h2>
            <ol className="relative mt-10 grid gap-0">
              {item.route.map((stop, index) => {
                const startNight = startNights[index]
                const range =
                  stop.nights === 0
                    ? nightsLabel(stop)
                    : stop.nights === 1
                      ? `Night ${startNight}`
                      : `Nights ${startNight}–${startNight + stop.nights - 1}`
                const last = index === item.route.length - 1
                return (
                  <li key={stop.title} className="relative grid grid-cols-[3rem_minmax(0,1fr)] gap-5 pb-10 last:pb-0">
                    {!last && <span className="absolute top-12 bottom-0 left-6 w-px bg-gradient-to-b from-accent/50 to-accent/10" aria-hidden />}
                    <span className="relative z-10 inline-flex size-12 items-center justify-center rounded-full bg-ink font-display text-xl text-white">
                      {index + 1}
                    </span>
                    <div className="min-w-0 rounded-[1.5rem] border border-primary/[0.07] bg-white p-6">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-[1.9rem] leading-tight text-primary">{stop.title}</h3>
                        <span className="rounded-full bg-sand px-3 py-1 text-xs font-semibold text-accent-dark">{range}</span>
                      </div>
                      <p className="mt-2 text-[15px] leading-relaxed text-secondary">{stop.detail}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </section>

          <section className="mt-16 grid gap-6 sm:grid-cols-2">
            <div className="rounded-[1.5rem] border border-primary/[0.07] bg-white p-7">
              <h2 className="font-display text-3xl text-primary">Included</h2>
              <ul className="mt-5 grid gap-3">
                {item.includes.map((line) => (
                  <li key={line} className="flex items-start gap-3 text-[15px] text-primary">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald/15 text-navy">
                      <Check className="size-3" aria-hidden />
                    </span>
                    {line}
                  </li>
                ))}
                <li className="flex items-start gap-3 text-[15px] text-primary">
                  <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald/15 text-navy">
                    <Check className="size-3" aria-hidden />
                  </span>
                  The desk on call through the trip
                </li>
              </ul>
            </div>
            <div className="rounded-[1.5rem] bg-sand/70 p-7">
              <h2 className="font-display text-3xl text-primary">Not included</h2>
              <ul className="mt-5 grid gap-3">
                {leftOut.map((line) => (
                  <li key={line} className="flex items-start gap-3 text-[15px] text-secondary">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/[0.07] text-secondary">
                      <X className="size-3" aria-hidden />
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {place && (
            <section className="mt-16">
              <Link
                href={`/destinations/${place.slug}`}
                className="group relative flex min-h-56 items-end overflow-hidden rounded-[1.75rem] bg-ink p-7 text-white"
              >
                <img src={place.image.replace('w=1800', 'w=1400')} alt="" className="photo-zoom absolute inset-0 h-full w-full object-cover opacity-60" loading="lazy" />
                <span className="absolute inset-0 bg-gradient-to-r from-ink via-ink/60 to-transparent" aria-hidden />
                <span className="relative max-w-md">
                  <span className="block text-xs font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase">Know before you go</span>
                  <span className="mt-2 block font-display text-4xl leading-tight">{place.name} guide</span>
                  <span className="mt-2 block text-sm text-white/80">Best months, where to land, visa, and what is worth doing.</span>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold">
                    Read the guide <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </span>
              </Link>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-[calc(var(--nav-height)+1.5rem)]">
          <div className="overflow-hidden rounded-[1.75rem] bg-white shadow-[0_24px_60px_rgba(11,20,38,0.12)] ring-1 ring-primary/[0.05]">
            <div className="bg-ink px-7 py-6 text-white">
              {isGroupPlan(item) ? (
                <>
                  <p className="text-xs text-white/70">Group itinerary</p>
                  <p className="mt-1 font-display text-4xl leading-tight">{item.groupDeparture}</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/65">
                    Tell us the dates and who is travelling. The desk talks it through, then books at the rates current then.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-white/70">Starts from, per person</p>
                  <p className="mt-1 font-display text-5xl tabular-nums">{formatInr(item.fromPrice)}</p>
                  {item.groupDeparture ? <p className="mt-2 text-sm font-semibold text-white">{item.groupDeparture}</p> : null}
                  <p className="mt-2 text-xs leading-relaxed text-white/65">{priceNote(item)}</p>
                </>
              )}
            </div>
            <form
              className="grid gap-4 px-7 py-6"
              onSubmit={(event) => {
                event.preventDefault()
                navigate(enquireHref({ month, party }))
              }}
            >
              {offer && (
                <p className="rounded-2xl bg-sand/70 px-4 py-3 text-[13px] leading-relaxed text-primary">
                  <span className="font-semibold">{offer.season} offer.</span> {offer.note}
                </p>
              )}
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-secondary">When</span>
                <select value={month} onChange={(event) => setMonth(event.target.value)} className="min-h-12 rounded-xl border border-primary/10 bg-background px-3 text-sm text-primary">
                  {months.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1.5">
                <span className="text-xs font-semibold text-secondary">Travellers</span>
                <select value={party} onChange={(event) => setParty(event.target.value)} className="min-h-12 rounded-xl border border-primary/10 bg-background px-3 text-sm text-primary">
                  {partySizes.map((size) => (
                    <option key={size}>{size}</option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="mt-1 inline-flex min-h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy"
              >
                Request this trip
                <ArrowRight className="size-4" aria-hidden />
              </button>
              <ul className="grid gap-2 border-t border-subtle pt-4 text-[13px] text-secondary">
                <li className="flex items-center gap-2">
                  <Clock3 className="size-3.5 text-accent-dark" aria-hidden /> A written plan, usually within 6 hours
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck className="size-3.5 text-accent-dark" aria-hidden /> Nothing is held or charged to ask
                </li>
              </ul>
            </form>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className={`${wrap} pb-24`}>
          <Carousel
            label="similar trips"
            title={
              <>
                <p className={kickerClass}>Keep looking</p>
                <h2 className="mt-3 font-display text-4xl text-primary lg:text-5xl">Trips you might also like</h2>
              </>
            }
          >
            {related.map((entry) => (
              <PackageCard key={entry.slug} item={entry} className={shelfItem} />
            ))}
          </Carousel>
        </section>
      )}

      <StickyCta
        mobileOnly
        href={enquireHref()}
        label="Request this trip"
        sub={
          isGroupPlan(item)
            ? `${item.nights} nights · ${item.groupDeparture}`
            : `${item.nights} nights · from ${formatInr(item.fromPrice)}`
        }
      />
    </article>
  )
}

function Pill({ children, accent = false }: { children: ReactNode; accent?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur ${
        accent ? 'bg-[#7DD3FC] text-ink' : 'bg-white/15 text-white ring-1 ring-white/25'
      }`}
    >
      {children}
    </span>
  )
}

function Fact({ icon: Icon, label, value }: { icon: typeof Clock3; label: string; value: string }) {
  return (
    <div className="bg-white px-5 py-5">
      <dt className="flex items-center gap-1.5 text-xs font-semibold text-secondary">
        <Icon className="size-3.5 text-accent-dark" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1.5 text-sm font-semibold text-primary">{value}</dd>
    </div>
  )
}
