import { Bookmark, Check, Heart, Scale, Trash2, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { findPackage, formatInr, routeLine, type TravelPackage } from '../../../data/catalog'
import { findDestination } from '../../../data/destinations'
import type { RecentItem, SavedItem } from '../../../lib/travelerClient'
import { Link } from '../../portal/Link'
import { sizedImage } from './tripMeta'
import { cta, EmptyState, panel, panelHover, PageHead, quiet, SectionTitle } from './ui'

export function SavedTab({
  saved,
  recent,
  onRemove,
}: {
  saved: SavedItem[]
  recent: RecentItem[]
  onRemove: (kind: 'package' | 'destination', slug: string, title: string) => void
}) {
  const [compareSlugs, setCompareSlugs] = useState<string[]>([])

  const savedPackages = useMemo(
    () => saved.filter((item) => item.kind === 'package').map((item) => findPackage(item.slug)).filter((item): item is TravelPackage => Boolean(item)),
    [saved],
  )
  const savedDestinations = useMemo(
    () => saved.filter((item) => item.kind === 'destination').map((item) => findDestination(item.slug)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [saved],
  )
  const recentPackages = useMemo(
    () =>
      recent
        .filter((item) => item.kind === 'package')
        .map((item) => findPackage(item.slug))
        .filter((item): item is TravelPackage => Boolean(item)),
    [recent],
  )
  const compared = useMemo(
    () => compareSlugs.map((slug) => savedPackages.find((item) => item.slug === slug)).filter((item): item is TravelPackage => Boolean(item)),
    [compareSlugs, savedPackages],
  )

  function toggleCompare(slug: string) {
    setCompareSlugs((current) => {
      if (current.includes(slug)) return current.filter((item) => item !== slug)
      if (current.length >= 3) return [...current.slice(1), slug]
      return [...current, slug]
    })
  }

  const cheapest = compared.length >= 2 ? Math.min(...compared.map((item) => item.fromPrice)) : null

  return (
    <div className={compareSlugs.length > 0 ? "pb-28" : ""}>
      <PageHead
        eyebrow="Wishlist"
        title="Saved & compare"
        description="Holidays and places you have saved. Pick up to three holidays to compare side by side."
        actions={
          <Link href="/packages" className={quiet}>
            Browse holidays
          </Link>
        }
      />

      {savedPackages.length === 0 && savedDestinations.length === 0 ? (
        <EmptyState icon={Heart} title="Nothing saved yet." body="Tap the heart on any holiday or destination to keep it here, then compare prices, stays and routes.">
          <Link href="/packages" className={cta}>
            Browse holidays
          </Link>
          <Link href="/destinations" className={quiet}>
            Explore destinations
          </Link>
        </EmptyState>
      ) : null}

      {savedPackages.length > 0 ? (
        <section aria-label="Saved holidays">
          <SectionTitle kicker={`${savedPackages.length} saved`} title="Holidays" />
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {savedPackages.map((item) => {
              const selected = compareSlugs.includes(item.slug)
              return (
                <li key={item.slug}>
                  <article className={`${panel} flex h-full flex-col overflow-hidden ${selected ? 'ring-2 ring-navy' : ''}`}>
                    <Link href={`/packages/${item.slug}`} className="relative block overflow-hidden">
                      <img src={sizedImage(item.image, 800)} alt={item.imageAlt} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                      <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-primary shadow-sm">
                        {item.nights} nights
                      </span>
                    </Link>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-[11px] font-semibold tracking-[0.16em] text-accent-dark uppercase">{item.region}</p>
                      <h3 className="mt-1 font-display text-2xl leading-tight text-primary">
                        <Link href={`/packages/${item.slug}`} className="hover:text-navy">
                          {item.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-sm text-secondary">
                        from <span className="font-semibold text-primary">{formatInr(item.fromPrice)}</span> per person
                      </p>
                      <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleCompare(item.slug)}
                          className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
                            selected ? 'bg-navy text-white' : 'bg-white text-primary ring-1 ring-primary/15 hover:ring-primary/35'
                          }`}
                        >
                          {selected ? <Check className="size-4" aria-hidden /> : <Scale className="size-4" aria-hidden />}
                          {selected ? 'Comparing' : 'Compare'}
                        </button>
                        <Link href={`/enquire?journey=${item.slug}`} className={`${cta} flex-1`}>
                          Enquire
                        </Link>
                        <button
                          type="button"
                          aria-label={`Remove ${item.title} from saved`}
                          onClick={() => {
                            setCompareSlugs((current) => current.filter((slug) => slug !== item.slug))
                            onRemove('package', item.slug, item.title)
                          }}
                          className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-secondary ring-1 ring-primary/12 transition-colors hover:text-accent-dark hover:ring-accent/40"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                  </article>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {compared.length >= 2 ? (
        <section id="compare-table" aria-labelledby="compare-title" className={`${panel} mt-8 scroll-mt-24 p-5 sm:p-7`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="compare-title" className="font-display text-3xl text-primary">
              Side by side
            </h2>
            <button type="button" onClick={() => setCompareSlugs([])} className="cursor-pointer text-sm font-semibold text-navy hover:underline">
              Clear comparison
            </button>
          </div>
          <div className="-mx-5 mt-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <caption className="sr-only">Comparison of {compared.map((item) => item.title).join(', ')}</caption>
              <thead>
                <tr className="border-b border-primary/[0.08]">
                  <th scope="col" className="w-32 py-3 pr-4 text-xs font-semibold tracking-[0.14em] text-secondary uppercase">
                    <span className="sr-only">Feature</span>
                  </th>
                  {compared.map((item) => (
                    <th key={item.slug} scope="col" className="py-3 pr-4 align-bottom font-normal">
                      <img src={sizedImage(item.image, 400)} alt="" className="mb-3 aspect-[16/10] w-full max-w-56 rounded-xl object-cover" />
                      <Link href={`/packages/${item.slug}`} className="font-display text-2xl text-primary hover:text-navy">
                        {item.title}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-primary/[0.06]">
                <CompareRow
                  label="From"
                  values={compared.map((item) => (
                    <span key={item.slug} className="font-semibold text-primary">
                      {formatInr(item.fromPrice)} / person
                      {item.fromPrice === cheapest ? <span className="ml-2 rounded-full bg-navy/[0.08] px-2 py-0.5 text-[11px] text-navy">Lowest</span> : null}
                    </span>
                  ))}
                />
                <CompareRow label="Length" values={compared.map((item) => `${item.nights} nights`)} />
                <CompareRow label="Destination" values={compared.map((item) => item.region)} />
                <CompareRow label="Style" values={compared.map((item) => item.style)} />
                <CompareRow label="Stay" values={compared.map((item) => item.stayLevel)} />
                <CompareRow label="Best time" values={compared.map((item) => item.bestTime)} />
                <CompareRow label="Route" values={compared.map((item) => routeLine(item))} />
                <CompareRow
                  label="Includes"
                  values={compared.map((item) => (
                    <ul key={item.slug} className="grid gap-1">
                      {item.includes.slice(0, 4).map((line) => (
                        <li key={line} className="flex gap-1.5">
                          <Check className="mt-0.5 size-3.5 shrink-0 text-navy" aria-hidden />
                          {line}
                        </li>
                      ))}
                    </ul>
                  ))}
                />
                <tr>
                  <th scope="row" className="py-4 pr-4" />
                  {compared.map((item) => (
                    <td key={item.slug} className="py-4 pr-4">
                      <Link href={`/enquire?journey=${item.slug}`} className={cta}>
                        Enquire
                      </Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {savedDestinations.length > 0 ? (
        <section aria-label="Saved destinations" className="mt-10">
          <SectionTitle kicker={`${savedDestinations.length} saved`} title="Destinations" />
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {savedDestinations.map((place) => (
              <li key={place.slug} className={`${panel} overflow-hidden`}>
                <Link href={`/destinations/${place.slug}`} className="block">
                  <img src={sizedImage(place.image, 600)} alt={place.imageAlt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                </Link>
                <div className="flex items-center justify-between gap-2 p-3 pl-4">
                  <Link href={`/destinations/${place.slug}`} className="min-w-0 truncate font-display text-xl text-primary hover:text-navy">
                    {place.name}
                  </Link>
                  <button
                    type="button"
                    aria-label={`Remove ${place.name} from saved`}
                    onClick={() => onRemove('destination', place.slug, place.name)}
                    className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background hover:text-accent-dark"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {recentPackages.length > 0 ? (
        <section aria-label="Recently viewed" className="mt-10">
          <SectionTitle kicker="History" title="Recently viewed" />
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {recentPackages.map((item) => (
              <li key={item.slug}>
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
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {compareSlugs.length > 0 ? (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 px-4 pb-3 lg:bottom-6 lg:left-64 lg:pb-0">
          <div className="mx-auto flex max-w-xl items-center gap-3 rounded-full bg-ink py-2 pr-2 pl-5 text-white shadow-[0_18px_44px_rgba(11,20,38,0.3)]">
            <Bookmark className="size-4 shrink-0 text-[#7DD3FC]" aria-hidden />
            <p className="flex-1 text-sm">
              <span className="font-semibold">{compareSlugs.length} of 3</span> selected
              {compareSlugs.length < 2 ? <span className="text-white/70"> · pick one more</span> : null}
            </p>
            <button
              type="button"
              aria-label="Clear comparison"
              onClick={() => setCompareSlugs([])}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              disabled={compareSlugs.length < 2}
              onClick={() => document.getElementById('compare-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-ink transition-colors hover:bg-sand disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Scale className="size-4" aria-hidden />
              Compare
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CompareRow({ label, values }: { label: string; values: ReactNode[] }) {
  return (
    <tr>
      <th scope="row" className="py-3.5 pr-4 align-top text-xs font-semibold tracking-[0.12em] text-secondary uppercase">
        {label}
      </th>
      {values.map((value, index) => (
        <td key={`${label}-${index}`} className="py-3.5 pr-4 align-top text-primary">
          {value}
        </td>
      ))}
    </tr>
  )
}
