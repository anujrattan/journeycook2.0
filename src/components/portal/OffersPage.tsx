import { useEffect } from 'react'
import { findPackage, offers } from '../../data/catalog'
import { wrap } from './Link'
import { PackageCard } from './PackageCard'
import { SectionIntro } from './SectionIntro'

export function OffersPage() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ''))
    if (!id) return
    document.getElementById(id)?.scrollIntoView({ block: 'start' })
  }, [])

  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <SectionIntro
        kicker="Open departures"
        title={
          <>
            Offers with a <span className="text-accent-dark">date on them.</span>
          </>
        }
        aside="Dated departures the desk is taking now, at the listed package rate."
        as="h1"
      />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {offers.map((offer) => {
          const item = findPackage(offer.packageSlug)
          if (!item) return null
          return (
            <div key={offer.id} id={offer.id} className="scroll-mt-[calc(var(--nav-height)+1rem)]">
              <PackageCard item={item} badge={offer.season} title={offer.title} />
              <p className="mt-3 text-sm leading-relaxed text-secondary">{offer.note}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
