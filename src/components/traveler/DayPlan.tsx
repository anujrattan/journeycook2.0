import { longDate } from '../../lib/tripFormat'

export type PlanDay = {
  title: string
  date: string | null
  activities: { time: string | null; title: string; note: string }[]
}

export function DayPlan({ days }: { days: PlanDay[] }) {
  if (days.length === 0) return null
  return (
    <ol className="grid gap-8">
      {days.map((day, index) => {
        const dated = longDate(day.date)
        return (
          <li key={`${day.title}-${index}`} className="grid grid-cols-[auto_1fr] gap-x-5">
            <div className="flex flex-col items-center">
              <span className="font-display text-3xl leading-none text-navy">{index + 1}</span>
              {index < days.length - 1 ? <span className="mt-3 w-px flex-1 bg-primary/10" /> : null}
            </div>
            <div className="pb-2">
              <h3 className="font-display text-3xl leading-none text-primary">{day.title || `Day ${index + 1}`}</h3>
              {dated ? <p className="mt-2 text-sm text-secondary">{dated}</p> : null}
              {day.activities.length === 0 ? (
                <p className="mt-4 text-sm leading-relaxed text-secondary">The day is still open.</p>
              ) : (
                <ul className="mt-4 grid gap-4">
                  {day.activities.map((activity, activityIndex) => (
                    <li key={`${activity.title}-${activityIndex}`}>
                      <p className="text-sm text-primary">
                        {activity.time ? <span className="mr-2 font-semibold text-accent-dark">{activity.time}</span> : null}
                        {activity.title}
                      </p>
                      {activity.note ? <p className="mt-1 text-sm leading-relaxed text-secondary">{activity.note}</p> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
