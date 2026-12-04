import { useEffect, useState } from 'react'
import { googleProfile, type GoogleReview, type GoogleReviews } from '../data/reviews'

const fallback: GoogleReviews = {
  source: 'none',
  rating: googleProfile.rating,
  count: googleProfile.count,
  mapsUrl: googleProfile.mapsUrl,
  writeReviewUrl: null,
  reviews: [],
}

/** Fisher–Yates, so every visit meets the comments in a different order. */
function shuffle<T>(list: T[]): T[] {
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const pick = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[pick]] = [copy[pick], copy[index]]
  }
  return copy
}

async function readJson(url: string): Promise<Partial<GoogleReviews> | undefined> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) return undefined
  return (await response.json()) as Partial<GoogleReviews>
}

function usable(review: Partial<GoogleReview>): review is GoogleReview {
  return typeof review.text === 'string' && review.text.trim().length > 0 && typeof review.author === 'string'
}

let request: Promise<GoogleReviews> | undefined

/**
 * Live reviews from /api/reviews first. If Google is not configured yet, a snapshot exported
 * from the owner's Business Profile (public/reviews-snapshot.json) is used when it exists.
 * Fetched once per page load and shared by every section that shows reviews.
 */
function loadReviews(): Promise<GoogleReviews> {
  request ??= (async () => {
    const live = await readJson('/api/reviews').catch(() => undefined)
    const data = live?.reviews?.length ? live : ((await readJson('/reviews-snapshot.json').catch(() => undefined)) ?? live)
    if (!data) return fallback

    const reviews = (Array.isArray(data.reviews) ? data.reviews : []).filter(usable).map((review, index) => ({
      ...review,
      id: review.id || `${review.author}-${review.publishTime ?? index}`,
    }))

    return {
      source: data === live ? (live?.source ?? 'places') : 'snapshot',
      rating: typeof data.rating === 'number' ? data.rating : (live?.rating ?? fallback.rating),
      count: typeof data.count === 'number' ? data.count : (live?.count ?? fallback.count),
      mapsUrl: data.mapsUrl || live?.mapsUrl || fallback.mapsUrl,
      writeReviewUrl: data.writeReviewUrl ?? live?.writeReviewUrl ?? null,
      reviews: shuffle(reviews),
    }
  })().catch(() => fallback)
  return request
}

export function useGoogleReviews(): GoogleReviews {
  const [data, setData] = useState<GoogleReviews>(fallback)
  useEffect(() => {
    let live = true
    loadReviews().then((result) => {
      if (live) setData(result)
    })
    return () => {
      live = false
    }
  }, [])
  return data
}
