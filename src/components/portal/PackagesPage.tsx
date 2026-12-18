import { ChevronDown, Search, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { filterPackages, packageRegions, travelStyles, type TravelPackage, type TravelStyle } from '../../data/catalog'
import { groupItineraries } from '../../data/itineraries'
import { namedPlace, usePublishInterest } from '../../lib/interest'
import { navigate } from '../../lib/navigate'
import { Link, wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SectionIntro } from './SectionIntro'

const sorts = {
  featured: 'Recommended',
  'price-asc': 'Price, low to high',
  'price-desc': 'Price, high to low',
  'nights-asc': 'Shortest first',
} as const
type SortKey = keyof typeof sorts

export function PackagesPage({ q, region }: { q: string; region: string }) {
  const [draft, setDraft] = useState(q)
  const [style, setStyle] = useState<TravelStyle | ''>('')
  const [sort, setSort] = useState<SortKey>('featured')
  const regions = packageRegions()
  const activeRegion = regions.includes(region) ? region : ''
  const pickedPlace = namedPlace(activeRegion || draft)
  usePublishInterest(pickedPlace ? { place: pickedPlace, trip: '', kind: 'trip' } : null)
  const results = sortTrips(
    filterPackages(q, activeRegion).filter((item) => !style || item.style === style),
    sort,
  )
  const groupResults = groupItineraries.filter((item) => matchesTrip(item, q, activeRegion, style))

  const hrefFor = (nextRegion: string, nextQuery: string) => {
    const params = new URLSearchParams()
    if (nextQuery.trim()) params.set('q', nextQuery.trim())
    if (nextRegion) params.set('region', nextRegion)
    const search = params.toString()
    return search ? `/packages?${search}` : '/packages'
  }

  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <SectionIntro
        kicker="Ready-made trips"
        title={
          <>
            Every trip, <span className="text-accent-dark">priced in the open.</span>
          </>
        }
        aside="Each one is a starting point. Change the hotels, the pace, or the dates, and the desk rewrites the price."
        as="h1"
        divider={false}
      />

      <div className="mt-10 rounded-[1.75rem] bg-white p-3 shadow-[0_16px_40px_rgba(11,20,38,0.07)] ring-1 ring-primary/[0.05]">
        <form
          className="flex flex-col gap-2 sm:flex-row"
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            navigate(hrefFor(activeRegion, draft), { replace: true })
          }}
        >
          <label htmlFor="package-search" className="sr-only">
            Search trips
          </label>
          <div className="flex min-h-12 flex-1 items-center gap-3 rounded-full bg-background px-5">
            <Search className="size-4 text-secondary" aria-hidden />
            <input
              id="package-search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Search a place, a city, or a kind of trip"
              className="min-w-0 flex-1 bg-transparent text-[15px] text-primary placeholder:text-muted focus:outline-none"
            />
          </div>
          <label className="relative flex min-h-12 items-center rounded-full bg-background pr-10 pl-5 sm:w-56">
            <span className="sr-only">Sort trips</span>
            <SlidersHorizontal className="mr-3 size-4 text-secondary" aria-hidden />
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              className="w-full appearance-none bg-transparent text-sm font-medium text-primary focus:outline-none"
            >
              {Object.entries(sorts).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 size-4 text-secondary" aria-hidden />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-12 cursor-pointer items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy"
          >
            Search
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 px-1 pb-1" role="group" aria-label="Filter by kind of trip">
          <span className="mr-1 text-xs font-semibold tracking-[0.14em] text-secondary uppercase">Kind</span>
          {(['', ...travelStyles] as const).map((name) => (
            <button
              key={name || 'all'}
              type="button"
              aria-pressed={style === name}
              onClick={() => setStyle(name)}
              className={chipClass(style === name)}
            >
              {name || 'Any'}
            </button>
          ))}
        </div>
      </div>

      <div className="no-scrollbar -mx-6 mt-6 flex gap-2 overflow-x-auto px-6 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by destination">
        <Link
          href={hrefFor('', q)}
          replace
          aria-current={!activeRegion ? 'true' : undefined}
          className={chipClass(!activeRegion)}
        >
          All destinations
        </Link>
        {regions.map((name) => (
          <Link
            key={name}
            href={hrefFor(name, q)}
            replace
            aria-current={activeRegion === name ? 'true' : undefined}
            className={chipClass(activeRegion === name)}
          >
            {name}
          </Link>
        ))}
      </div>

      {results.length > 0 && (
        <p className="mt-8 text-sm text-secondary" aria-live="polite">
          {packagesLine(results.length, q, activeRegion, style)}
        </p>
      )}

      {results.length === 0 && groupResults.length > 0 && (
        <p className="mt-8 text-sm text-secondary">No ready-made trip for that filter. Group plans are below.</p>
      )}

      {results.length > 0 && (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((item) => (
            <PackageCard key={item.slug} item={item} />
          ))}
        </div>
      )}

      {results.length === 0 && groupResults.length === 0 && (
        <div className="mt-6 rounded-[1.75rem] bg-sand/60 px-8 py-12 text-center">
          <p className="font-display text-3xl text-primary">Nothing listed for that, yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-secondary">
            The desk plans far more than the site shows. Tell us where, and it will write the trip.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/enquire${q.trim() ? `?where=${encodeURIComponent(q.trim())}` : ''}`}
              className="inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-sm font-semibold text-white hover:bg-navy"
            >
              {q.trim() ? `Plan a ${q.trim()} trip` : 'Ask the desk'}
            </Link>
            <Link href="/packages" replace className="inline-flex min-h-12 items-center rounded-full px-5 text-sm font-semibold text-navy">
              Clear filters
            </Link>
          </div>
        </div>
      )}

      {groupResults.length > 0 && (
        <section className="mt-16 border-t border-subtle pt-14" aria-labelledby="group-itineraries">
          <h2 id="group-itineraries" className="font-display text-4xl text-primary lg:text-5xl">
            Group itineraries
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-secondary">
            Plans the desk has already run for groups. Dates move with the next group. Tell us who is travelling, and the desk takes it from there.
          </p>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {groupResults.map((item) => (
              <PackageCard key={item.slug} item={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function matchesTrip(item: TravelPackage, query: string, region: string, style: TravelStyle | '') {
  if (region && item.region !== region) return false
  if (style && item.style !== style) return false
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [item.title, item.place, item.region, item.style, item.summary, item.groupDeparture ?? '']
    .join(' ')
    .toLowerCase()
    .includes(q)
}

function sortTrips<T extends { fromPrice: number; nights: number; featured?: boolean }>(list: T[], sort: SortKey) {
  const copy = [...list]
  if (sort === 'price-asc') return copy.sort((a, b) => a.fromPrice - b.fromPrice)
  if (sort === 'price-desc') return copy.sort((a, b) => b.fromPrice - a.fromPrice)
  if (sort === 'nights-asc') return copy.sort((a, b) => a.nights - b.nights)
  return copy.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
}

function packagesLine(count: number, query: string, region: string, style: string) {
  const noun = count === 1 ? 'trip' : 'trips'
  const kind = style ? ` ${style.toLowerCase()}` : ''
  const where = region ? ` in ${region}` : ''
  const match = query.trim() ? ` matching “${query.trim()}”` : ''
  return `${count}${kind} ${noun}${where}${match}. Prices are per person, land only, on a twin share.`
}

function chipClass(active: boolean) {
  return `inline-flex min-h-10 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors duration-200 ${
    active ? 'bg-ink text-white' : 'border border-primary/10 bg-white text-primary hover:border-primary/35'
  }`
}
