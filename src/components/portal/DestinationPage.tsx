import { ArrowRight, CalendarDays, Clock, MapPin, Plane, Plus, Stamp } from 'lucide-react'
import { useEffect } from 'react'
import { formatInr, packagesFor } from '../../data/catalog'
import { cruisesFor } from '../../data/cruises'
import { itinerariesFor } from '../../data/itineraries'
import {
  destinations,
  entryLabels,
  findDestination,
  monthNames,
  monthRange,
  type Destination,
} from '../../data/destinations'
import { trackRecentView, useTravelerAuth } from '../../lib/travelerClient'
import { Carousel, shelfItem } from './Carousel'
import { DestinationCard } from './DestinationCard'
import { Faq } from './Faq'
import { Link, wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SaveButton } from './SaveButton'
import { StickyCta } from './StickyCta'

export function DestinationPage({ slug }: { slug: string }) {
  const auth = useTravelerAuth()
  const place = findDestination(slug)

  useEffect(() => {
    if (place && auth.email) {
      trackRecentView('destination', place.slug)
    }
  }, [place, auth.email])

  if (!place) {
    return (
      <div className={`${wrap} py-20`}>
        <h1 className="font-display text-4xl text-primary">That destination is not listed yet</h1>
        <p className="mt-4 text-base text-secondary">The desk plans more places than the site shows.</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/destinations" className="inline-flex min-h-11 items-center text-sm text-navy">
            All destinations
          </Link>
          <Link href="/enquire" className="inline-flex min-h-11 items-center text-sm text-navy">
            Ask the desk
          </Link>
        </div>
      </div>
    )
  }

  const priced = packagesFor(place.name)
  const trips = [...priced, ...itinerariesFor(place.name), ...cruisesFor(place.name)]
  const from = priced.length ? Math.min(...priced.map((item) => item.fromPrice)) : null
  const planHref = `/enquire?where=${encodeURIComponent(place.name)}`
  const nearby = destinations.filter((entry) => entry.group === place.group && entry.slug !== place.slug)

  return (
    <>
      <section className="relative flex min-h-[40rem] items-end overflow-hidden bg-ink lg:h-[88svh] lg:max-h-[58rem]">
        <img
          src={place.image.replace('w=1800', 'w=2400')}
          alt={place.imageAlt}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full origin-top animate-kenburns-hero object-cover object-[center_18%]"
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-ink/90 via-ink/45 to-transparent lg:h-[62%] lg:from-ink/80 lg:via-ink/30" aria-hidden />
        <div className={`${wrap} relative z-10 pt-[calc(var(--nav-height)+6rem)] pb-24 lg:pb-28`}>
          <nav aria-label="Breadcrumb" className="text-sm text-white/75">
            <Link href="/destinations" className="hover:text-white">
              Destinations
            </Link>
            <span aria-hidden> / </span>
            <span className="text-white">{place.name}</span>
          </nav>
          <h1 className="mt-4 font-display text-6xl leading-[0.95] text-white sm:text-7xl lg:text-[8.5rem]">{place.name}</h1>
          <p className="mt-4 max-w-xl text-lg text-white/85 sm:text-xl">{place.tagline}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={planHref}
              className="inline-flex min-h-14 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-ink shadow-[0_16px_40px_rgba(0,0,0,0.25)] transition-colors duration-200 hover:bg-sand"
            >
              Plan my {place.name} trip
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <SaveButton kind="destination" slug={place.slug} label={place.name} variant="pill" className="min-h-14! px-6!" />
          </div>
        </div>
      </section>

      <div className={wrap}>
        <dl className="relative z-10 -mt-14 grid grid-cols-2 gap-x-6 gap-y-5 rounded-[1.75rem] bg-white px-6 py-6 shadow-[0_24px_60px_rgba(11,20,38,0.12)] lg:grid-cols-5 lg:px-8 lg:py-7">
          <Fact icon={Clock} label="Ideal length" value={place.idealNights} />
          <Fact icon={CalendarDays} label="Best time" value={monthRange(place.bestMonths)} />
          <Fact icon={Plane} label="Fly into" value={place.landAt[0]?.name ?? '—'} />
          <Fact icon={Stamp} label="Indian passport" value={entryLabels[place.entry]} />
          <Fact
            icon={MapPin}
            label="Starts from"
            value={from !== null ? `${formatInr(from)} pp` : 'Planned to order'}
          />
        </dl>

        <section className="grid gap-10 py-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:py-20">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">About {place.name}</p>
            <p className="mt-4 font-display text-3xl leading-snug text-primary lg:text-[2.4rem] lg:leading-[1.2]">{place.intro}</p>
          </div>
          <div className="self-start rounded-[1.5rem] bg-sand/70 p-7">
            <p className="inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-accent-dark">{entryLabels[place.entry]}</p>
            <h2 className="mt-4 font-display text-3xl text-primary">Visa and entry</h2>
            <p className="mt-2 text-sm leading-relaxed text-secondary">{place.visa}</p>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Rules change. The desk confirms the current rule for your passport when it writes your plan.
            </p>
          </div>
        </section>

        <section className="pb-14 lg:pb-20">
          <Carousel
            label={`${place.name} trips`}
            title={
              <h2 className="font-display text-4xl text-primary lg:text-5xl">
                Ready-made trips for {place.name}
              </h2>
            }
          >
            <div className={`${shelfItem} flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-primary/20 bg-sand/50 px-6 py-10 text-center`}>
              <span className="inline-flex size-14 items-center justify-center rounded-full bg-accent/[0.12] text-accent-dark">
                <Plus className="size-6" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-3xl text-primary">Build your own</h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Your dates, your pace, your kind of hotel. The desk writes it from scratch.
              </p>
              <Link
                href={planHref}
                className="mt-6 inline-flex min-h-11 items-center rounded-full border border-primary/20 px-5 text-sm font-medium text-primary transition-colors duration-200 hover:border-primary/50"
              >
                Create my trip
              </Link>
            </div>
            {trips.map((item) => (
              <PackageCard key={item.slug} item={item} className={shelfItem} />
            ))}
          </Carousel>
        </section>

        <section className="pb-14 lg:pb-20" aria-labelledby="best-time">
          <h2 id="best-time" className="font-display text-4xl text-primary lg:text-5xl">
            Best time to visit {place.name}
          </h2>
          <SeasonGrid place={place} />
        </section>

        <section className="grid gap-12 pb-14 lg:grid-cols-2 lg:pb-20">
          <div>
            <h2 className="font-display text-4xl text-primary lg:text-5xl">
              Places to stay in {place.name}
            </h2>
            <ul className="mt-6 grid gap-3">
              {place.places.map((stop) => (
                <li key={stop.name} className="flex items-start gap-4 rounded-[1.25rem] border border-primary/[0.07] bg-white px-5 py-4">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-base font-medium text-primary">{stop.name}</span>
                    <span className="mt-0.5 block text-sm text-secondary">{stop.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-4xl text-primary lg:text-5xl">
              Things worth doing
            </h2>
            <ol className="mt-6 grid gap-3">
              {place.thingsToDo.map((thing, index) => (
                <li key={thing} className="flex items-start gap-4 rounded-[1.25rem] border border-primary/[0.07] bg-white px-5 py-4">
                  <span className="font-display text-xl leading-none text-accent-dark">{String(index + 1).padStart(2, '0')}</span>
                  <span className="text-base text-primary">{thing}</span>
                </li>
              ))}
            </ol>

            <h2 className="mt-12 font-display text-3xl text-primary">Where to land</h2>
            <ul className="mt-4 grid gap-3">
              {place.landAt.map((airport) => (
                <li key={airport.name} className="flex items-start gap-3">
                  <Plane className="mt-1 size-4 shrink-0 text-navy" aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-base text-primary">{airport.name}</span>
                    <span className="block text-sm text-secondary">{airport.note}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="grid gap-10 pb-14 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:pb-20">
          <h2 className="font-display text-4xl text-primary lg:text-5xl">
            Still have questions?
          </h2>
          <Faq />
        </section>

        {nearby.length > 0 && (
          <section className="pb-20 lg:pb-28">
            <Carousel
              label="similar destinations"
              title={
                <h2 className="font-display text-4xl text-primary lg:text-5xl">
                  You might also like
                </h2>
              }
            >
              {nearby.map((entry) => (
                <DestinationCard key={entry.slug} place={entry} className={shelfItem} />
              ))}
            </Carousel>
          </section>
        )}
      </div>

      <StickyCta href={planHref} label={`Plan my ${place.name} trip`} />
    </>
  )
}

function Fact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock
  label: string
  value: string
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-xs font-medium text-secondary">
        <Icon className="size-3.5 text-accent-dark" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-[15px] font-medium text-primary">{value}</dd>
    </div>
  )
}

function SeasonGrid({ place }: { place: Destination }) {
  return (
    <>
      <ol className="mt-6 grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-12">
        {monthNames.map((name, index) => {
          const month = index + 1
          const level = place.bestMonths.includes(month) ? 'best' : place.goodMonths.includes(month) ? 'good' : 'off'
          return (
            <li
              key={name}
              className={`rounded-2xl px-3 py-4 text-center ${
                level === 'best'
                  ? 'bg-ink text-white'
                  : level === 'good'
                    ? 'bg-[#7DD3FC] text-ink'
                    : 'bg-white text-muted'
              }`}
            >
              <span className="block text-sm font-medium">{name.slice(0, 3)}</span>
              <span className="mt-1 block text-[11px]">
                {level === 'best' ? 'Best' : level === 'good' ? 'Good' : 'Off'}
              </span>
              <span className="sr-only">{name}: {level === 'best' ? 'best time' : level === 'good' ? 'works well' : 'not ideal'}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-4 text-sm text-secondary">
        Best from {monthRange(place.bestMonths)}.
        {place.goodMonths.length > 0 && <> Also good in {place.goodMonths.map((month) => monthNames[month - 1]).join(', ')}.</>}
      </p>
    </>
  )
}
