import { ArrowRight, BriefcaseBusiness, PartyPopper, Trophy, UsersRound } from 'lucide-react'
import { destinations } from '../../data/destinations'
import { useGoogleReviews } from '../../hooks/useGoogleReviews'
import { FadeIn } from '../ui/FadeIn'
import { Link, wrap } from './Link'
import { Heading } from './SectionIntro'

const kinds = [
  { icon: Trophy, label: 'Dealer and channel-partner incentives' },
  { icon: BriefcaseBusiness, label: 'Company offsites and conferences' },
  { icon: PartyPopper, label: 'Weddings and celebrations abroad' },
  { icon: UsersRound, label: 'Clubs, associations and big families' },
]

/** Home page pointer to the groups, incentives and corporate vertical. */
export function GroupsBand() {
  const reviews = useGoogleReviews()
  const image = destinations.find((place) => place.slug === 'vietnam')?.image

  return (
    <section className={`${wrap} py-20 lg:py-28`} aria-labelledby="groups-band-title">
      <FadeIn>
        <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_60px_rgba(11,20,38,0.08)] ring-1 ring-primary/[0.05] lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div className="relative min-h-[18rem] lg:min-h-full">
            {image && (
              <img src={image.replace('w=1800', 'w=1400')} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" aria-hidden />
            <p className="absolute bottom-6 left-6 max-w-xs rounded-2xl bg-ink/45 px-4 py-3 text-sm leading-snug text-white ring-1 ring-white/15 backdrop-blur-md">
              <strong className="font-semibold">{reviews.rating.toFixed(1)} on Google</strong> from {reviews.count} reviews, many
              from group and incentive trips.
            </p>
          </div>
          <div className="p-8 lg:p-12">
            <div id="groups-band-title">
              <Heading
                kicker="Groups, incentives and corporate"
                title={
                  <>
                    Travelling as fifteen, <span className="accent text-accent-dark">or a hundred and fifty?</span>
                  </>
                }
                lede="Group travel is a specialism of the desk: seats held together, rooming lists, Indian meals arranged ahead, and a team on WhatsApp the whole way."
              />
            </div>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {kinds.map(({ icon: Icon, label }) => (
                <li key={label} className="flex items-center gap-3 rounded-2xl bg-sand/55 px-4 py-3 text-sm font-medium text-primary">
                  <Icon className="size-4 shrink-0 text-accent-dark" aria-hidden />
                  {label}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/groups"
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-navy"
              >
                Plan a group trip <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        </div>
      </FadeIn>
    </section>
  )
}
