import { CalendarDays, ChevronRight } from 'lucide-react'
import { formatInr, packagesFor } from '../../data/catalog'
import type { Destination } from '../../data/destinations'
import { Link } from './Link'

export function DestinationCard({
  place,
  className = '',
  note,
}: {
  place: Destination
  className?: string
  /** Optional line in place of the ideal length, e.g. "Best month" */
  note?: string
}) {
  const trips = packagesFor(place.name)
  const from = trips.length ? Math.min(...trips.map((item) => item.fromPrice)) : null

  return (
    <Link
      href={`/destinations/${place.slug}`}
      className={`group relative block aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-ink shadow-[0_16px_40px_rgba(11,20,38,0.12)] ${className}`}
    >
      <img
        src={place.image.replace('w=1800', 'w=900')}
        alt={place.imageAlt}
        loading="lazy"
        decoding="async"
        className="photo-zoom absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/20 to-transparent" aria-hidden />
      {from !== null && (
        <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-ink backdrop-blur">
          Starts from {formatInr(from)}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-5">
        <h3 className="font-display text-[2rem] leading-none text-white">{place.name}</h3>
        <p className="mt-2 line-clamp-2 text-[13px] leading-snug text-white/75">{place.tagline}</p>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/20 pt-3 text-[13px] text-white/85">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" aria-hidden />
            {note ?? `${place.idealNights} (ideal)`}
          </span>
          <ChevronRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden />
        </div>
      </div>
    </Link>
  )
}
