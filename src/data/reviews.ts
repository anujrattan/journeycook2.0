/**
 * The JourneyCook Google Business Profile.
 * `rating` and `count` are shown until /api/reviews answers with live figures
 * (from the Business Profile Takeout export, 22 December 2026).
 */
export const googleProfile = {
  name: 'JourneyCook',
  rating: 4.7,
  count: 211,
  mapsUrl: 'https://www.google.com/maps?cid=17212464824373508640',
}

export type GoogleReview = {
  id: string
  author: string
  authorUrl: string | null
  photo: string | null
  rating: number | null
  when: string | null
  publishTime: string | null
  text: string
  url: string | null
}

export type GoogleReviews = {
  source: 'business-profile' | 'places' | 'snapshot' | 'none'
  rating: number
  count: number
  mapsUrl: string
  writeReviewUrl: string | null
  reviews: GoogleReview[]
}
