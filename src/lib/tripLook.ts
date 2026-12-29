import { HOUSE_LOOK, LOOKS, PHOTOS, type PlacePhoto, type TripLook } from '../data/tripLooks'

/** A day as written so far. Works for the editor, the saved trip and the customer's copy. */
type DayText = { title: string; photo?: string | null; stay?: string; activities: { title: string; note: string }[] }
type TripText = { destination: string | null; title: string; days: DayText[] }

const plain = (text: string) => text.toLowerCase().replaceAll('’', "'")

/** Where a whole word sits in the text, or -1. "Ella" is not in "umbrella", but "villa" is in "villas". */
function find(text: string, word: string): number {
  const safe = plain(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.search(new RegExp(`(?<![\\p{L}\\p{N}])${safe}s?(?![\\p{L}\\p{N}])`, 'u'))
}

/** The destinations a text names, in the order it names them. A whole country gives way to a region of it. */
function named(text: string): TripLook[] {
  const hay = plain(text)
  return LOOKS.map((look) => {
    const at = [look.name, ...look.words].map((word) => find(hay, word)).filter((index) => index >= 0)
    return { look, at: at.length ? Math.min(...at) + (look.name === 'India' ? 10_000 : 0) : -1 }
  })
    .filter((item) => item.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((item) => item.look)
}

/** Every destination this trip visits, the main one first. Empty when none is known. */
export function looksFor(trip: TripText): TripLook[] {
  for (const text of [trip.destination ?? '', trip.title, trip.days.map((day) => day.title).join('. ')]) {
    const found = named(text)
    if (found.length) return found
  }
  return []
}

export function photoById(id: string): PlacePhoto {
  return PHOTOS.find((photo) => photo.id === id) ?? { id, place: '', look: HOUSE_LOOK.name, words: [] }
}

export function photoUrl(id: string, width: number): string {
  if (id.startsWith('own-')) return `/api/trip-image?id=${id}`
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=75`
}

export function coverFor(trip: TripText & { brochure: { cover: string | null } }): PlacePhoto {
  return photoById(trip.brochure.cover ?? (looksFor(trip)[0] ?? HOUSE_LOOK).cover)
}

/** How well a photo suits a day: 0 when the day names none of its places. */
function fit(day: DayText, photo: PlacePhoto): number {
  const parts = [
    { text: plain(day.title), weight: 300 },
    { text: plain(day.activities.map((item) => item.title).join('. ')), weight: 200 },
    { text: plain(day.activities.map((item) => item.note).join('. ')), weight: 100 },
    { text: plain(day.stay ?? ''), weight: 50 },
  ]
  // A real place there beats a general scene, unless the scene is the title of the day. The longer name is the more exact one.
  const local = photo.look === HOUSE_LOOK.name ? 0 : 110
  return Math.max(
    0,
    ...photo.words.map((word) => {
      const hit = parts.find((part) => find(part.text, word) >= 0)
      return hit ? hit.weight + local + word.length : 0
    }),
  )
}

/** What a page shows. `named` is false when the photo is only a view of the destination, not of a place in the text. */
export type DayPhoto = { photo: PlacePhoto; named: boolean }

/**
 * One photo per day, or null. The desk's own choice always wins. The rest are matched by the places named, never twice,
 * and a day that names none gets another view of the destination.
 */
export function dayPhotos(trip: TripText & { brochure: { cover: string | null } }): (DayPhoto | null)[] {
  const looks = looksFor(trip).map((look) => look.name)
  const local = PHOTOS.filter((photo) => looks.includes(photo.look))
  const general = PHOTOS.filter((photo) => photo.look === HOUSE_LOOK.name)
  const views: (DayPhoto | null)[] = trip.days.map((day) => (day.photo && day.photo !== 'none' ? { photo: photoById(day.photo), named: true } : null))
  const used = new Set([coverFor(trip).id, ...views.map((view) => view?.photo.id)])
  const open = (index: number) => !views[index] && trip.days[index]!.photo !== 'none'

  // The closest matches across the whole trip go first, so each photo lands on the day that suits it most.
  const matches = trip.days
    .flatMap((day, index) => (open(index) ? [...local, ...general].map((photo) => ({ index, photo, score: fit(day, photo) })) : []))
    .filter((match) => match.score > 0)
    .sort((a, b) => b.score - a.score)
  for (const { index, photo } of matches) {
    if (!open(index) || used.has(photo.id)) continue
    views[index] = { photo, named: true }
    used.add(photo.id)
  }
  for (const index of views.keys()) {
    const photo = open(index) ? local.find((item) => !used.has(item.id)) : undefined
    if (!photo) continue
    views[index] = { photo, named: false }
    used.add(photo.id)
  }
  return views
}

/** A view of the destination that is not on another page yet, or null. */
export function spareView(trip: TripText, used: string[]): PlacePhoto | null {
  const looks = looksFor(trip).map((look) => look.name)
  return PHOTOS.find((photo) => looks.includes(photo.look) && !used.includes(photo.id)) ?? null
}

/**
 * More photos to fill a page. For a day, only places and scenes that day names. For any other page, views of the destination.
 * Photos not used elsewhere go first, then the ones used longest ago. `used` is in page order and `avoid` is never picked.
 */
export function moreViews(trip: TripText, day: DayText | null, used: string[], count: number, avoid: string[] = []): PlacePhoto[] {
  const looks = looksFor(trip).map((look) => look.name)
  const age = (photo: PlacePhoto) => used.lastIndexOf(photo.id)
  return PHOTOS.filter((photo) => !avoid.includes(photo.id) && (looks.includes(photo.look) || (day !== null && photo.look === HOUSE_LOOK.name)))
    .map((photo) => ({ photo, score: day ? fit(day, photo) : 1 }))
    .filter((item) => item.score > 0)
    .sort((a, b) => age(a.photo) - age(b.photo) || b.score - a.score)
    .slice(0, count)
    .map((item) => item.photo)
}

/** Another view of the destination, for the last page. */
export function closingPhoto(trip: TripText & { brochure: { cover: string | null } }, used: string[]): PlacePhoto {
  return spareView(trip, used) ?? (used.includes(HOUSE_LOOK.cover) ? coverFor(trip) : photoById(HOUSE_LOOK.cover))
}

/** The photo behind a trip's title, or null when nothing fits. */
/** A photo for an enquiry, which has no days yet. Nothing when the place is not one we know. */
export function enquiryPhoto(item: { title: string; destination?: string | null }, width: number): string | null {
  return tripPhoto({ title: item.title, destination: item.destination ?? null, days: [], brochure: { cover: null } }, width)
}

export function tripPhoto(trip: TripText & { brochure: { cover: string | null } }, width: number): string | null {
  return trip.brochure.cover || looksFor(trip).length ? photoUrl(coverFor(trip).id, width) : null
}
