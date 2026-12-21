/** Save the signed-in traveler's family / co-travelers roster (passport expiry + last 4 only, no full passport numbers). */

import { readEnv } from '../../../shared/deskGate'
import { saveTravelerCompanions } from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)

  let body: { companions?: unknown }
  try {
    body = (await context.request.json()) as { companions?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const saved = await saveTravelerCompanions(context.env, email, body.companions)
  if ('ok' in saved) return json({ error: saved.error }, saved.status)
  return json(saved)
}
