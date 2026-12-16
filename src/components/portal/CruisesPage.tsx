import { cruises } from '../../data/cruises'
import { wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SectionIntro } from './SectionIntro'

export function CruisesPage() {
  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <SectionIntro
        kicker="Cruises"
        title={
          <>
            The sailing is <span className="text-accent-dark">in the price.</span>
          </>
        }
        aside="Each figure is a cabin for two. Meals on the ship are included. A balcony costs more than an inside cabin, and a room to yourself is quoted separately. Shore tours are extra."
        as="h1"
        divider={false}
      />

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {cruises.map((item) => (
          <PackageCard key={item.slug} item={item} />
        ))}
      </div>
    </div>
  )
}
