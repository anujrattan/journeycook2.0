/** Business details, reply time, archive rules and finance setup. Admins only. */

import { json, NOT_READY, readBody, service, UNREACHABLE, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { gatewayStatus } from '../../../shared/gateway'
import { isAdmin } from '../../../shared/journeyStore'
import { checkSettings, type Settings } from '../../../shared/settings'
import { loadSettings, saveSettings } from '../../../shared/settingsStore'

const KEYS: readonly string[] = ['business', 'desk', 'finance'] satisfies (keyof Settings)[]

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (!isAdmin(actor)) return json({ error: 'Only an admin can open settings.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  try {
    return json({ settings: await loadSettings(db), ...gatewayStatus(context.env) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

export const onRequestPut: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  if (!isAdmin(actor)) return json({ error: 'Only an admin can change settings.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const body = await readBody(context.request)
  const key = typeof body?.key === 'string' && KEYS.includes(body.key) ? (body.key as keyof Settings) : null
  if (!key) return json({ error: 'Those settings were not recognised.' }, 400)
  const problem = checkSettings(key, body?.value)
  if (problem) return json({ error: problem }, 400)
  try {
    await saveSettings(db, key, body?.value, actor.email)
    return json({ settings: await loadSettings(db), ...gatewayStatus(context.env) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
