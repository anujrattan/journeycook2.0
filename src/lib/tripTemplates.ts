import { allTrips, type TravelPackage } from '../data/catalog'

export type TemplateDay = {
  id: string
  title: string
  photo: string | null
  intro: string
  stay: string
  meals: string
  tip: string
  activities: { id: string; time: string; title: string; note: string }[]
}

export type TripTemplate = {
  slug: string
  label: string
  region: string
  nights: number
  includes: string
  summary: string
  pkg: TravelPackage
}

export function listTripTemplates(): TripTemplate[] {
  return allTrips()
    .map((pkg) => ({
      slug: pkg.slug,
      label: `${pkg.region} — ${pkg.title} (${pkg.nights}N)`,
      region: pkg.region,
      nights: pkg.nights,
      includes: pkg.includes.join('\n'),
      summary: pkg.summary,
      pkg,
    }))
    .sort((a, b) => a.label.localeCompare(b.label))
}

/** Expand a catalog package's route stops into editable TripDesk days (capped at 21 days). Six nights is seven days: the last one is for leaving. */
export function daysFromTemplate(pkg: TravelPackage): TemplateDay[] {
  const days: TemplateDay[] = []
  for (const stop of pkg.route) {
    const count = stop.nights > 0 ? stop.nights : 1
    for (let i = 0; i < count; i++) {
      if (days.length >= 21) return days
      const firstAtStop = i === 0
      const heading =
        stop.nights === 0
          ? stop.title
          : firstAtStop
            ? `${stop.title}`
            : `${stop.title} (Day ${i + 1})`
      days.push({
        id: crypto.randomUUID(),
        title: heading,
        photo: null,
        intro: '',
        stay: stop.nights > 0 ? stop.title : '',
        meals: '',
        tip: '',
        activities: firstAtStop
          ? [
              {
                id: crypto.randomUUID(),
                time: '',
                title: stop.tag ? `${stop.tag}: ${stop.title}` : `Stay in ${stop.title}`,
                note: stop.detail,
              },
            ]
          : [],
      })
    }
  }
  if (days.length > 0 && days.length <= pkg.nights && days.length < 21) {
    days.push({ id: crypto.randomUUID(), title: 'Departure', photo: null, intro: '', stay: '', meals: '', tip: '', activities: [] })
  }
  if (days.length === 0) {
    days.push({
      id: crypto.randomUUID(),
      title: pkg.place || pkg.region || 'Day 1',
      photo: null,
      intro: '',
      stay: '',
      meals: '',
      tip: '',
      activities: [{ id: crypto.randomUUID(), time: '', title: pkg.title, note: pkg.summary }],
    })
  }
  return days
}
