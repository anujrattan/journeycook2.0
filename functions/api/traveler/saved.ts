/** Toggle a saved package or destination on the signed-in traveler's wishlist. */

import { readEnv } from '../../../shared/deskGate'
import { toggleTravelerSaved } from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to save trips.' }, 401)

  let body: { kind?: unknown; slug?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const kind = body.kind === 'package' || body.kind === 'destination' ? body.kind : null
  const slug = typeof body.slug === 'string' ? body.slug.trim() : ''
  if (!kind || !slug) return json({ error: 'A valid item is required.' }, 400)

  const result = await toggleTravelerSaved(context.env, email, { kind, slug })
  if ('ok' in result) return json({ error: result.error }, result.status)
  return json(result)
}
