import { useState } from 'react'
import { inSeason, monthNames } from '../../data/destinations'
import { Carousel, shelfItem } from './Carousel'
import { DestinationCard } from './DestinationCard'
import { Link, wrap } from './Link'
import { Heading } from './SectionIntro'

/** "Where should I go in December?" — month pills and the places at their best. */
export function SeasonFinder() {
  const thisMonth = new Date().getMonth() + 1
  const [month, setMonth] = useState(thisMonth === 12 ? 1 : thisMonth + 1)
  const { best, good } = inSeason(month)
  const name = monthNames[month - 1]

  return (
    <section id="when" className="scroll-mt-[calc(var(--nav-height)+1rem)] py-20 lg:py-28">
      <div className={wrap}>
        <div className="overflow-hidden rounded-[2rem] bg-sand/70 px-5 py-10 sm:px-8 lg:px-12 lg:py-16">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <Heading
                kicker="Travel by season"
                title={
                  <>
                    Where to go in <span className="accent text-accent-dark">{name}</span>
                  </>
                }
              />
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-secondary lg:text-right">
              The places whose weather is at its best that month, and a few more that work well.
            </p>
          </div>

          <div
            className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0"
            role="tablist"
            aria-label="Choose a month"
          >
            {monthNames.map((label, index) => {
              const value = index + 1
              const selected = value === month
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setMonth(value)}
                  className={`inline-flex min-h-10 shrink-0 items-center rounded-full px-4 text-sm transition-colors duration-200 ${
                    selected
                      ? 'bg-ink text-white'
                      : 'bg-white text-primary hover:bg-white/60'
                  }`}
                >
                  {label.slice(0, 3)}
                </button>
              )
            })}
          </div>

          {best.length > 0 ? (
            <div className="mt-8">
              <Carousel
                key={month}
                label={`destinations at their best in ${name}`}
                title={
                  <p className="text-sm font-semibold text-primary">
                    {best.length} {best.length === 1 ? 'place' : 'places'} at their best
                  </p>
                }
              >
                {best.map((place) => (
                  <DestinationCard key={place.slug} place={place} note={`Best in ${name}`} className={shelfItem} />
                ))}
              </Carousel>
            </div>
          ) : (
            <p className="mt-8 text-base text-secondary">
              {name} is a shoulder month almost everywhere on our list. The desk can suggest where it still works.
            </p>
          )}

          {good.length > 0 && (
            <p className="mt-6 text-sm leading-relaxed text-secondary">
              <span className="font-medium text-primary">Also works in {name}: </span>
              {good.map((place, index) => (
                <span key={place.slug}>
                  <Link href={`/destinations/${place.slug}`} className="text-navy underline-offset-2 hover:underline">
                    {place.name}
                  </Link>
                  {index < good.length - 1 ? ', ' : ''}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
