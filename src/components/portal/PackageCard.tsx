import { ChevronRight, Moon } from 'lucide-react'
import { formatInr, nightsLabel, offers, type TravelPackage } from '../../data/catalog'
import { isGroupPlan } from '../../data/itineraries'
import { Link } from './Link'
import { SaveButton } from './SaveButton'

/** A ready-made trip, with the nights at each stop written out. */
export function PackageCard({
  item,
  className = '',
  badge,
  title,
  note,
}: {
  item: TravelPackage
  className?: string
  /** Overrides the offer badge, e.g. an offer's season */
  badge?: string
  /** Overrides the card title, e.g. an offer's headline */
  title?: string
  /** A line under the title, e.g. what an offer is timed for */
  note?: string
}) {
  const offer = offers.find((entry) => entry.packageSlug === item.slug)
  const badgeText = badge ?? (offer ? `${offer.season} offer` : undefined)

  return (
    <article className={`min-w-0 ${className}`}>
      <Link
        href={`/packages/${item.slug}`}
        className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-primary/[0.06] bg-white shadow-[0_2px_6px_rgba(11,20,38,0.03)] transition-shadow duration-300 hover:shadow-[0_24px_56px_rgba(11,20,38,0.12)]"
      >
        <div className="relative m-2 mb-0 aspect-[4/3] overflow-hidden rounded-[1.35rem] bg-sand">
          <img
            src={item.image.replace('w=1800', 'w=900')}
            alt={item.imageAlt}
            width={900}
            height={600}
            loading="lazy"
            decoding="async"
            className="photo-zoom h-full w-full object-cover"
          />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur">
            <Moon className="size-3" aria-hidden />
            {item.nights} nights
          </span>
          <SaveButton kind="package" slug={item.slug} label={item.title} className="absolute right-3 bottom-3 z-10" />
          {badgeText && (
            <span className="absolute top-3 right-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-accent-dark">
              {badgeText}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-5">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-accent-dark uppercase">{item.region}</p>
          <h3 className="mt-1.5 font-display text-[1.65rem] leading-[1.1] text-primary">
            {title ?? item.title}
          </h3>
          <p className="mt-1 text-[13px] text-secondary">{item.stayLevel}</p>
          {note ? <p className="mt-3 text-[13px] leading-relaxed text-primary/75">{note}</p> : null}
          <ul className="mt-4 grid gap-1.5 border-t border-subtle pt-4">
            {item.route.map((stop) => (
              <li key={stop.title} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate text-primary">{stop.title}</span>
                <span className="shrink-0 tabular-nums text-secondary">{nightsLabel(stop)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex items-end justify-between gap-4 pt-5">
            {isGroupPlan(item) ? (
              <p className="min-w-0">
                <span className="block text-xs text-secondary">Group itinerary</span>
                <span className="mt-0.5 block text-[15px] leading-snug font-semibold text-primary">{item.groupDeparture}</span>
              </p>
            ) : (
              <p className="min-w-0">
                <span className="block text-xs whitespace-nowrap text-secondary">Per person, from</span>
                <span className="font-display text-[1.75rem] leading-none tabular-nums text-primary">{formatInr(item.fromPrice)}</span>
                {item.groupDeparture ? (
                  <span className="mt-1 block text-[13px] leading-snug text-secondary">{item.groupDeparture}</span>
                ) : null}
              </p>
            )}
            <span className="inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-sand px-4 text-[13px] font-semibold text-ink transition-colors duration-200 group-hover:bg-ink group-hover:text-white">
              View trip
              <ChevronRight className="size-3.5" aria-hidden />
            </span>
          </div>
        </div>
      </Link>
    </article>
  )
}
