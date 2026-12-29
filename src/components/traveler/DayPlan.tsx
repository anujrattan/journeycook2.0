import { longDate } from '../../lib/tripFormat'
import { activityIcon, icon, type ItineraryIcon } from '../../lib/itineraryIcons'
import { photoUrl, type DayPhoto } from '../../lib/tripLook'

export type PlanDay = {
  title: string
  date: string | null
  intro?: string
  stay?: string
  meals?: string
  tip?: string
  activities: { time: string | null; title: string; note: string }[]
}

/** One of the itinerary's own drawings. They are fixed shapes kept in the app, never text a person typed. */
function Glyph({ name, className }: { name: ItineraryIcon; className: string }) {
  return <span aria-hidden className={`inline-flex shrink-0 items-center justify-center [&_svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: icon(name) }} />
}

/** The days, made for a phone first: photos run to the edges of the card and each day can be jumped to. */
export function DayPlan({ days, photos = [] }: { days: PlanDay[]; photos?: (DayPhoto | null)[] }) {
  if (days.length === 0) return null
  const jump = (index: number) =>
    document.getElementById(`plan-day-${index + 1}`)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    })
  return (
    <div>
      {days.length > 2 ? (
        <nav aria-label="Days" className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-7 sm:px-7 [&::-webkit-scrollbar]:hidden">
          {days.map((day, index) => (
            <button
              key={`${day.title}-${index}`}
              type="button"
              onClick={() => jump(index)}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full bg-background px-4 text-sm font-semibold text-primary tabular-nums ring-1 ring-primary/10 transition-colors hover:ring-primary/30"
            >
              Day {index + 1}
            </button>
          ))}
        </nav>
      ) : null}
      <ol className="grid gap-10">
        {days.map((day, index) => {
          const dated = longDate(day.date)
          const view = photos[index]
          return (
            <li key={`${day.title}-${index}`} id={`plan-day-${index + 1}`} className="min-w-0 scroll-mt-20 lg:scroll-mt-24">
              {view ? (
                <img
                  src={photoUrl(view.photo.id, 900)}
                  srcSet={`${photoUrl(view.photo.id, 480)} 480w, ${photoUrl(view.photo.id, 900)} 900w, ${photoUrl(view.photo.id, 1400)} 1400w`}
                  sizes="(min-width: 1024px) 640px, 100vw"
                  alt={view.named ? view.photo.place : ''}
                  loading="lazy"
                  className="-mx-5 mb-5 aspect-[4/3] w-[calc(100%+2.5rem)] max-w-none bg-sand object-cover sm:mx-0 sm:aspect-[21/9] sm:w-full sm:rounded-2xl"
                />
              ) : null}
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className="rounded-full bg-navy px-3 py-1 text-xs font-semibold tracking-wide text-white">Day {index + 1}</span>
                {dated ? <span className="text-secondary">{dated}</span> : null}
              </p>
              <h3 className="mt-3 font-display text-[1.75rem] leading-tight text-balance text-primary sm:text-3xl">{day.title || `Day ${index + 1}`}</h3>
              {day.intro ? <p className="mt-3 max-w-prose text-base leading-relaxed whitespace-pre-line text-secondary sm:text-sm">{day.intro}</p> : null}
              {day.activities.length === 0 ? (
                day.intro ? null : <p className="mt-3 text-base leading-relaxed text-secondary sm:text-sm">The day is still open.</p>
              ) : (
                <ul className="mt-5">
                  {day.activities.map((activity, activityIndex) => (
                    <li key={`${activity.title}-${activityIndex}`} className="group relative flex gap-4 pb-5 last:pb-0">
                      <span aria-hidden className="absolute top-10 bottom-0 left-5 w-px bg-primary/10 group-last:hidden" />
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-sand text-accent-dark">
                        <Glyph name={activityIcon(activity.title)} className="size-[18px]" />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        {activity.time ? <p className="text-sm font-semibold text-accent-dark tabular-nums">{activity.time}</p> : null}
                        <p className={`text-base leading-snug font-medium text-primary sm:text-sm ${activity.time ? 'mt-0.5' : 'pt-2'}`}>{activity.title}</p>
                        {activity.note ? <p className="mt-1 text-sm leading-relaxed text-secondary">{activity.note}</p> : null}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {day.stay || day.meals ? (
                <dl className="mt-5 grid gap-3 rounded-2xl bg-background/80 p-4 text-sm sm:flex sm:flex-wrap sm:gap-x-8">
                  {day.stay ? (
                    <div className="flex gap-3">
                      <Glyph name="moon" className="mt-0.5 size-4 text-accent-dark" />
                      <dt className="font-semibold text-primary">Overnight</dt>
                      <dd className="min-w-0 text-secondary">{day.stay}</dd>
                    </div>
                  ) : null}
                  {day.meals ? (
                    <div className="flex gap-3">
                      <Glyph name="utensils" className="mt-0.5 size-4 text-accent-dark" />
                      <dt className="font-semibold text-primary">Meals</dt>
                      <dd className="min-w-0 text-secondary">{day.meals}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}
              {day.tip ? (
                <div className="mt-3 rounded-2xl bg-sand/80 p-4 text-sm leading-relaxed text-primary">
                  <p className="font-semibold">Please note</p>
                  <p className="mt-0.5 whitespace-pre-line">{day.tip}</p>
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
