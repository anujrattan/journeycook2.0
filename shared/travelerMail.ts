import type { Env } from './db'
import { readEnv } from './deskGate'
import { emailDesk } from './notify'
import { travelerLink } from './travelerGate'

/** Emails a customer, with a link that opens their dashboard at `path`. */
export async function mailTraveler(
  env: Env,
  request: Request,
  email: string,
  subject: string,
  lines: string[],
  path = '/trips',
): Promise<{ ok: boolean; error?: string }> {
  const secret = readEnv(env, 'CRM_SESSION_SECRET')
  if (!secret || !email.includes('@')) return { ok: false, error: 'Email is not configured on the server.' }
  if (!readEnv(env, 'RESEND_API_KEY')) return { ok: false, error: 'Email service (RESEND_API_KEY) is not configured.' }
  const url = new URL(path, new URL(request.url).origin)
  url.searchParams.set('token', await travelerLink(email, secret))
  const ok = await emailDesk(env, { subject, lines: [...lines, `Open your trip: ${url}`] }, [email])
  return ok ? { ok: true } : { ok: false, error: 'The email could not be delivered.' }
}
