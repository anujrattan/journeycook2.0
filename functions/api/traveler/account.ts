/** Read and update the signed-in traveler's profile & travel preferences. */

import { readEnv } from '../../../shared/deskGate'
import { signInLimits, tooMany, withinLimits } from '../../../shared/limits'
import { changeTravelerPassword, loadTravelerAccount, saveTravelerProfile } from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)
  return json(await loadTravelerAccount(context.env, email))
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)

  let body: Record<string, unknown>
  try {
    body = (await context.request.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const saved = await saveTravelerProfile(context.env, email, {
    name: typeof body.name === 'string' ? body.name : undefined,
    phone: typeof body.phone === 'string' ? body.phone : undefined,
    departureCity: typeof body.departureCity === 'string' ? body.departureCity : undefined,
    meal: typeof body.meal === 'string' ? body.meal : undefined,
    room: typeof body.room === 'string' ? body.room : undefined,
    emergencyName: typeof body.emergencyName === 'string' ? body.emergencyName : undefined,
    emergencyPhone: typeof body.emergencyPhone === 'string' ? body.emergencyPhone : undefined,
    passport: body.passport && typeof body.passport === 'object' ? body.passport : undefined,
  })
  if ('ok' in saved) return json({ error: saved.error }, saved.status)
  return json(saved)
}

/** Changes the password of the person signed in. They type the current one first. */
export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)
  let body: { current?: unknown; password?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  if (!(await withinLimits(context.env, context.request, signInLimits('traveler', context.request, email)))) return tooMany()
  const result = await changeTravelerPassword(
    context.env,
    email,
    typeof body.current === 'string' ? body.current : '',
    typeof body.password === 'string' ? body.password : '',
  )
  return result.ok ? json({ ok: true }) : json({ error: result.error }, result.status)
}
