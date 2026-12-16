import { ArrowRight, BadgeIndianRupee, Clock3, Hotel, MessagesSquare } from 'lucide-react'
import { useState } from 'react'
import { findPackage, formatInr, offers, packages, routeLine } from '../../data/catalog'
import { cruises } from '../../data/cruises'
import { groupItineraries } from '../../data/itineraries'
import { destinationGroups, destinations, type DestinationGroupId } from '../../data/destinations'
import { FadeIn } from '../ui/FadeIn'
import { Carousel, shelfItem, shelfItemWide } from './Carousel'
import { DestinationCard } from './DestinationCard'
import { Faq } from './Faq'
import { GoogleReviews } from './GoogleReviews'
import { GroupsBand } from './GroupsBand'
import { HeroSearch } from './HeroSearch'
import { HowItWorks } from './HowItWorks'
import { Link, wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SeasonFinder } from './SeasonFinder'
import { Heading } from './SectionIntro'
import { WhyUs } from './WhyUs'

const promises = [
  { icon: Clock3, title: 'A plan within 6 hours', detail: 'Route, hotels, and price, written out.' },
  { icon: Hotel, title: 'Hotels named up front', detail: 'The actual stay, never “or similar”.' },
  { icon: BadgeIndianRupee, title: 'Price per person, in writing', detail: 'Before anything is held or paid.' },
  { icon: MessagesSquare, title: 'One desk, start to finish', detail: 'The same people until you are home.' },
]

const orderedTrips = [...packages].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))

const textLink = 'hidden items-center gap-1 text-sm font-semibold text-navy hover:text-primary sm:inline-flex'

export function HomePage() {
  const [group, setGroup] = useState<DestinationGroupId>('short-haul')
  const shown = destinations.filter((place) => place.group === group)

  return (
    <>
      <HeroSearch />

      <section className={`${wrap} relative z-10 -mt-12`} aria-label="What you get from the desk">
        <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-[1.75rem] bg-primary/[0.06] shadow-[0_24px_60px_rgba(11,20,38,0.12)] sm:grid-cols-2 lg:grid-cols-4">
          {promises.map(({ icon: Icon, title, detail }) => (
            <li key={title} className="flex items-start gap-4 bg-white px-6 py-6">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-sand text-accent-dark">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-primary">{title}</span>
                <span className="mt-1 block text-[13px] leading-snug text-secondary">{detail}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${wrap} pt-24 pb-12 lg:pt-32 lg:pb-16`} id="destinations">
        <FadeIn>
          <Carousel
            key={group}
            label={`${destinationGroups.find((entry) => entry.id === group)?.title} destinations`}
            title={
              <>
                <Heading
                  kicker="Explore destinations"
                  title={
                    <>
                      Where would you <span className="accent text-accent-dark">like to go?</span>
                    </>
                  }
                />
                <div className="mt-7 flex flex-wrap gap-2" role="tablist" aria-label="Destination regions">
                  {destinationGroups.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      role="tab"
                      aria-selected={group === entry.id}
                      onClick={() => setGroup(entry.id)}
                      className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium transition-colors duration-200 ${
                        group === entry.id
                          ? 'bg-ink text-white'
                          : 'border border-primary/12 bg-white text-primary hover:border-primary/40'
                      }`}
                    >
                      {entry.title}
                    </button>
                  ))}
                </div>
              </>
            }
            aside={
              <Link href="/destinations" className={textLink}>
                All destinations <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {shown.map((place) => (
              <DestinationCard key={place.slug} place={place} className={shelfItem} />
            ))}
          </Carousel>
        </FadeIn>
      </section>

      <section className={`${wrap} py-12 lg:py-16`}>
        <FadeIn>
          <Carousel
            label="ready-made trips"
            title={
              <Heading
                kicker="Ready-made trips"
                title={
                  <>
                    Already planned, <span className="accent text-accent-dark">night by night.</span>
                  </>
                }
                lede="Start from one of these and change anything. Prices are per person, land only, on a twin share."
              />
            }
            aside={
              <Link href="/packages" className={textLink}>
                All trips <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {orderedTrips.map((item) => (
              <PackageCard key={item.slug} item={item} className={shelfItem} />
            ))}
          </Carousel>
        </FadeIn>
      </section>

      <section className={`${wrap} py-12 lg:py-16`}>
        <FadeIn>
          <Carousel
            label="Cruises"
            title={
              <Heading
                kicker="Cruises"
                title={
                  <>
                    The sailing is <span className="accent text-accent-dark">in the price.</span>
                  </>
                }
                lede="A cabin for two, with meals on the ship. Inside cabins are the starting figure. A balcony costs more, and shore tours are extra."
              />
            }
            aside={
              <Link href="/cruises" className={textLink}>
                All cruises <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {cruises.map((item) => (
              <PackageCard key={item.slug} item={item} className={shelfItem} />
            ))}
          </Carousel>
        </FadeIn>
      </section>

      <SeasonFinder />

      <section className={`${wrap} py-12 lg:py-16`}>
        <FadeIn>
          <Carousel
            label="offers"
            title={
              <Heading
                kicker="Open departures"
                title={
                  <>
                    Offers with a <span className="accent text-accent-dark">date on them.</span>
                  </>
                }
              />
            }
            aside={
              <Link href="/offers" className={textLink}>
                All offers <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {offers.map((offer) => {
              const item = findPackage(offer.packageSlug)
              if (!item) return null
              return (
                <article key={offer.id} className={`${shelfItemWide} group relative overflow-hidden rounded-[1.75rem] bg-ink`}>
                  <Link href={`/packages/${item.slug}`} className="relative block aspect-[4/5] sm:aspect-[5/6]">
                    <img
                      src={item.image.replace('w=1800', 'w=1100')}
                      alt={item.imageAlt}
                      className="photo-zoom absolute inset-0 h-full w-full object-cover"
                      loading="lazy"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-ink via-ink/35 to-transparent" aria-hidden />
                    <span className="absolute top-5 left-5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-ink">
                      {offer.season}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 block p-6 text-white lg:p-7">
                      <span className="block font-display text-3xl leading-tight lg:text-[2.1rem]">{offer.title}</span>
                      <span className="mt-2 block text-sm text-white/80">{routeLine(item)}</span>
                      <span className="mt-1 block text-sm text-white/65">{offer.note}</span>
                      <span className="mt-5 flex items-end justify-between gap-4 border-t border-white/15 pt-4">
                        <span>
                          <span className="block text-xs text-white/65">Starts from, per person</span>
                          <span className="font-display text-3xl tabular-nums">{formatInr(item.fromPrice)}</span>
                        </span>
                        <span className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-4 text-sm font-semibold text-ink">
                          View <ArrowRight className="size-3.5" aria-hidden />
                        </span>
                      </span>
                    </span>
                  </Link>
                </article>
              )
            })}
          </Carousel>
        </FadeIn>
      </section>

      <div className="mt-12 lg:mt-16">
        <WhyUs />
      </div>

      <GroupsBand />

      <section className={`${wrap} py-12 lg:py-16`}>
        <FadeIn>
          <Carousel
            label="Group itineraries"
            title={
              <Heading
                kicker="Group itineraries"
                title={
                  <>
                    Plans the desk has <span className="accent text-accent-dark">already run.</span>
                  </>
                }
                lede="Dates move with the next group. Tell us who is travelling, and the desk takes it from there."
              />
            }
            aside={
              <Link href="/groups" className={textLink}>
                Group trips <ArrowRight className="size-4" aria-hidden />
              </Link>
            }
          >
            {groupItineraries.map((item) => (
              <PackageCard key={item.slug} item={item} className={shelfItem} />
            ))}
          </Carousel>
        </FadeIn>
      </section>

      <GoogleReviews />

      <HowItWorks />

      <section className={`${wrap} py-16 lg:py-24`} id="faq">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <Heading
              kicker="Questions"
              title={
                <>
                  Still have <span className="accent text-accent-dark">questions?</span>
                </>
              }
              lede="If yours is not here, ask the desk. A person replies, not a bot."
            />
            <Link
              href="/enquire"
              className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full border border-primary/15 bg-white px-6 text-sm font-semibold text-primary transition-colors hover:border-primary/40"
            >
              Ask the desk <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
          <Faq />
        </div>
      </section>

      <ClosingCta />
    </>
  )
}

function ClosingCta() {
  const image = destinations.find((place) => place.slug === 'bhutan')?.image
  return (
    <section className={`${wrap} pb-20 lg:pb-28`}>
      <div className="relative overflow-hidden rounded-[2rem] bg-ink px-8 py-16 lg:px-16 lg:py-24">
        {image && (
          <img src={image.replace('w=1800', 'w=2000')} alt="" className="absolute inset-0 h-full w-full object-cover opacity-45" loading="lazy" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/75 to-ink/20" aria-hidden />
        <div className="relative flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.18em] text-[#F3D3B8] uppercase">Not sure where yet?</p>
            <h2 className="mt-4 font-display text-5xl leading-[1.02] text-white lg:text-7xl">
              Tell us the month and the mood. <span className="italic text-[#F3D3B8]">We write the plan.</span>
            </h2>
          </div>
          <Link
            href="/enquire"
            className="inline-flex min-h-14 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-8 text-sm font-semibold text-ink transition-colors duration-200 hover:bg-sand"
          >
            Plan my trip
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  )
}
