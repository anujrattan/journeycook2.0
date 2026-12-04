import { destinationGroups, destinations, isEasyEntry } from '../../data/destinations'
import { DestinationCard } from './DestinationCard'
import { Link, wrap } from './Link'
import { SectionIntro } from './SectionIntro'

export function DestinationsPage({ entry }: { entry: string }) {
  const easy = entry === 'easy'
  const list = easy ? destinations.filter((place) => isEasyEntry(place.entry)) : destinations

  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <SectionIntro
        kicker="Destinations"
        title={
          easy ? (
            <>
              Visa-free, or a visa <span className="text-accent-dark">on arrival.</span>
            </>
          ) : (
            <>
              Where the desk <span className="text-accent-dark">plans trips.</span>
            </>
          )
        }
        aside={
          easy
            ? 'Places an Indian passport can enter without applying ahead. The desk confirms the current rule in your plan.'
            : 'Each page has the best months, where to land, the visa for an Indian passport, and trips to start from.'
        }
        as="h1"
      />

      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/destinations" replace className={chip(!easy)} aria-current={!easy ? 'true' : undefined}>
          All destinations
        </Link>
        <Link href="/destinations?entry=easy" replace className={chip(easy)} aria-current={easy ? 'true' : undefined}>
          Visa-free or on arrival
        </Link>
      </div>

      {destinationGroups.map((group) => {
        const places = list.filter((place) => place.group === group.id)
        if (places.length === 0) return null
        return (
          <section key={group.id} className="mt-14">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="font-display text-3xl font-medium tracking-tight text-primary">{group.title}</h2>
              <p className="max-w-md text-sm text-secondary sm:text-right">{group.blurb}</p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {places.map((place) => (
                <DestinationCard key={place.slug} place={place} />
              ))}
            </div>
          </section>
        )
      })}

      <div className="mt-16 rounded-[1.75rem] bg-white/70 px-6 py-8 text-center shadow-[0_16px_40px_rgba(11,20,38,0.06)]">
        <p className="font-display text-2xl text-primary">Somewhere else in mind?</p>
        <p className="mt-2 text-sm text-secondary">The desk plans more places than the site lists.</p>
        <Link
          href="/enquire"
          className="mt-5 inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-sm font-medium text-white transition-colors duration-200 hover:bg-navy-light"
        >
          Ask the desk
        </Link>
      </div>
    </div>
  )
}

function chip(active: boolean) {
  return `inline-flex min-h-10 items-center rounded-full px-4 text-sm transition-colors duration-200 ${
    active ? 'bg-primary text-white' : 'border border-primary/15 bg-white text-primary hover:border-primary/40'
  }`
}
