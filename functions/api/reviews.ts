/**
 * Cloudflare Pages Function — GET /api/reviews
 * Returns the JourneyCook Google rating, review count and up to 50 of the best review comments.
 *
 * Two sources, tried in this order:
 *
 * 1. Google Business Profile API: every review on the profile, so the 50 best can be picked.
 *    Needs the profile owner's OAuth consent and Google's approval for API access.
 *      GBP_CLIENT_ID, GBP_CLIENT_SECRET, GBP_REFRESH_TOKEN   (Secrets)
 *      GBP_ACCOUNT_ID, GBP_LOCATION_ID                      (numbers only)
 *
 * 2. Places API (New): no owner sign-in, but Google returns at most 5 reviews.
 *      GOOGLE_PLACES_API_KEY   (Secret) a key with "Places API (New)" enabled
 *      GOOGLE_PLACE_ID         optional; found by text search when missing
 *
 * Cloudflare dashboard → Workers & Pages → your project → Settings → Variables and Secrets.
 * Responses are cached at the edge for 6 hours, so Google is called a few times a day at most.
 */

type Env = Record<string, string | undefined>

type Review = {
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

type Payload = {
  source: 'business-profile' | 'places'
  rating: number | null
  count: number | null
  mapsUrl: string | null
  writeReviewUrl: string | null
  reviews: Review[]
}

const SEARCH_QUERY = 'JourneyCook, Sector 66A, Sahibzada Ajit Singh Nagar, Punjab'
const CACHE_SECONDS = 6 * 60 * 60
const MAX_REVIEWS = 50
const MIN_COMMENT_LENGTH = 40

/** Variable names are matched without regard to case, like the leads function. */
function readEnv(env: Env, name: string): string | undefined {
  const key = Object.keys(env).find((candidate) => candidate.toUpperCase() === name)
  const value = key ? env[key] : undefined
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Google adds "(Translated by Google) … (Original) …" to translated reviews; keep the English part. */
function cleanComment(text: string): string {
  const translated = text.match(/\(Translated by Google\)\s*([\s\S]*?)\s*\(Original\)/)
  return (translated ? translated[1] : text).trim()
}

/** The best comments first: five stars before four, then the newest. Short or low-rated ones are left out. */
function pickTop(reviews: Review[]): Review[] {
  return reviews
    .filter((review) => (review.rating ?? 0) >= 4 && review.text.length >= MIN_COMMENT_LENGTH)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.publishTime ?? '').localeCompare(a.publishTime ?? ''))
    .slice(0, MAX_REVIEWS)
}

// ---------- Business Profile API ----------

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 }

type GbpReview = {
  reviewId?: string
  reviewer?: { displayName?: string; profilePhotoUrl?: string; isAnonymous?: boolean }
  starRating?: string
  comment?: string
  createTime?: string
  updateTime?: string
}

async function fromBusinessProfile(env: Env, mapsUrl: string | null): Promise<Payload | undefined> {
  const clientId = readEnv(env, 'GBP_CLIENT_ID')
  const clientSecret = readEnv(env, 'GBP_CLIENT_SECRET')
  const refreshToken = readEnv(env, 'GBP_REFRESH_TOKEN')
  const accountId = readEnv(env, 'GBP_ACCOUNT_ID')?.replace(/^accounts\//, '')
  const locationId = readEnv(env, 'GBP_LOCATION_ID')?.replace(/^locations\//, '')
  if (!clientId || !clientSecret || !refreshToken || !accountId || !locationId) return undefined

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  })
  if (!tokenResponse.ok) return undefined
  const { access_token: accessToken } = (await tokenResponse.json()) as { access_token?: string }
  if (!accessToken) return undefined

  const collected: Review[] = []
  let rating: number | null = null
  let count: number | null = null
  let pageToken: string | undefined

  // Newest first, up to 300 reviews, which is plenty to find the best 50.
  for (let page = 0; page < 6; page += 1) {
    const url = new URL(`https://mybusiness.googleapis.com/v4/accounts/${accountId}/locations/${locationId}/reviews`)
    url.searchParams.set('pageSize', '50')
    url.searchParams.set('orderBy', 'updateTime desc')
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } })
    if (!response.ok) break
    const data = (await response.json()) as {
      reviews?: GbpReview[]
      averageRating?: number
      totalReviewCount?: number
      nextPageToken?: string
    }
    rating ??= typeof data.averageRating === 'number' ? Math.round(data.averageRating * 10) / 10 : null
    count ??= typeof data.totalReviewCount === 'number' ? data.totalReviewCount : null

    for (const review of data.reviews ?? []) {
      if (review.reviewer?.isAnonymous) continue
      collected.push({
        id: review.reviewId ?? `${review.reviewer?.displayName}-${review.createTime}`,
        author: review.reviewer?.displayName ?? 'Google user',
        authorUrl: null,
        photo: review.reviewer?.profilePhotoUrl ?? null,
        rating: review.starRating ? (STARS[review.starRating] ?? null) : null,
        when: null,
        publishTime: review.createTime ?? review.updateTime ?? null,
        text: cleanComment(review.comment ?? ''),
        url: null,
      })
    }

    pageToken = data.nextPageToken
    if (!pageToken) break
  }

  if (collected.length === 0) return undefined

  return {
    source: 'business-profile',
    rating,
    count,
    mapsUrl,
    writeReviewUrl: null,
    reviews: pickTop(collected),
  }
}

// ---------- Places API (New) ----------

type PlaceReview = {
  name?: string
  rating?: number
  relativePublishTimeDescription?: string
  publishTime?: string
  text?: { text?: string }
  originalText?: { text?: string }
  authorAttribution?: { displayName?: string; uri?: string; photoUri?: string }
  googleMapsUri?: string
}

type PlaceDetails = {
  id?: string
  rating?: number
  userRatingCount?: number
  googleMapsUri?: string
  reviews?: PlaceReview[]
}

async function findPlaceId(apiKey: string): Promise<string | undefined> {
  const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.id',
    },
    body: JSON.stringify({ textQuery: SEARCH_QUERY, maxResultCount: 1 }),
  })
  if (!response.ok) return undefined
  const data = (await response.json()) as { places?: { id?: string }[] }
  return data.places?.[0]?.id
}

async function fromPlaces(env: Env): Promise<Payload | undefined> {
  const apiKey = readEnv(env, 'GOOGLE_PLACES_API_KEY')
  if (!apiKey) return undefined

  const placeId = readEnv(env, 'GOOGLE_PLACE_ID') ?? (await findPlaceId(apiKey))
  if (!placeId) return undefined

  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=en`, {
    headers: {
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'id,rating,userRatingCount,googleMapsUri,reviews',
    },
  })
  if (!response.ok) return undefined
  const place = (await response.json()) as PlaceDetails

  return {
    source: 'places',
    rating: place.rating ?? null,
    count: place.userRatingCount ?? null,
    mapsUrl: place.googleMapsUri ?? null,
    writeReviewUrl: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId)}`,
    reviews: (place.reviews ?? [])
      .map((review) => ({
        id: review.name ?? `${review.authorAttribution?.displayName}-${review.publishTime}`,
        author: review.authorAttribution?.displayName ?? 'Google user',
        authorUrl: review.authorAttribution?.uri ?? null,
        photo: review.authorAttribution?.photoUri ?? null,
        rating: review.rating ?? null,
        when: review.relativePublishTimeDescription ?? null,
        publishTime: review.publishTime ?? null,
        text: cleanComment(review.text?.text ?? review.originalText?.text ?? ''),
        url: review.googleMapsUri ?? null,
      }))
      .filter((review) => review.text.length > 0),
  }
}

// ---------- Handler ----------

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const cache = (caches as unknown as { default: Cache }).default
  const cacheKey = new Request(new URL('/api/reviews', context.request.url).toString())
  const cached = await cache.match(cacheKey)
  if (cached) return cached

  try {
    // Places also supplies the Maps link and live rating, so ask it first when it is configured.
    const places = await fromPlaces(context.env).catch(() => undefined)
    const profile = await fromBusinessProfile(context.env, places?.mapsUrl ?? null).catch(() => undefined)

    let body: Payload | undefined
    if (profile && profile.reviews.length > 0) {
      body = {
        ...profile,
        rating: profile.rating ?? places?.rating ?? null,
        count: profile.count ?? places?.count ?? null,
        writeReviewUrl: places?.writeReviewUrl ?? null,
      }
    } else {
      body = places
    }

    if (!body) {
      return Response.json(
        {
          error: 'Google reviews are not configured.',
          hint: 'Add GOOGLE_PLACES_API_KEY, or the GBP_* credentials for the Business Profile API.',
        },
        { status: 503 },
      )
    }

    const response = Response.json(body, {
      headers: { 'Cache-Control': `public, max-age=3600, s-maxage=${CACHE_SECONDS}` },
    })
    context.waitUntil(cache.put(cacheKey, response.clone()))
    return response
  } catch {
    return Response.json({ error: 'Failed to reach Google.' }, { status: 502 })
  }
}
