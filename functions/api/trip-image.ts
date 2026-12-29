/**
 * Pictures and customer logos the desk added to an itinerary.
 *
 * The customer opens the same page from an emailed link, so there is no sign-in here. The address is a
 * random id that only appears inside that itinerary, and nothing but these pictures can be read this way.
 */

import { readEnv } from '../../shared/deskGate'
import { OWN_PHOTO } from '../../shared/journey'
import { TRIP_IMAGE_TYPES, tripImagePath } from '../../shared/tripImages'

type Env = Record<string, string | undefined>

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const id = new URL(context.request.url).searchParams.get('id') ?? ''
  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!OWN_PHOTO.test(id) || !url || !key) return new Response(null, { status: 404 })
  const upstream = await fetch(`${url}/storage/v1/object/${tripImagePath(id)}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } })
  const type = upstream.headers.get('Content-Type')?.split(';')[0] ?? ''
  if (!upstream.ok || !upstream.body || !TRIP_IMAGE_TYPES.has(type)) return new Response(null, { status: 404 })
  return new Response(upstream.body, {
    headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' },
  })
}
