/** Keeps scripts from flooding the forms and guessing passwords. */

import { json, rpc, service, type Env } from './db'
import { readEnv } from './deskGate'

export const TOO_MANY = 'Too many tries in a short time. Please wait a few minutes and try again.'

/** An IPv6 customer owns a whole /64 block, so the block counts as one visitor. */
function visitor(request: Request): string {
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown'
  return ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip
}

async function hash(value: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))
  return [...bytes.slice(0, 16)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export type Limit = { name: string; max: number; seconds: number; /** Count per this value instead of per visitor. */ by?: string }

/** False when any limit is used up. If the counter itself fails, people are let through, so an outage never costs an enquiry. */
export async function withinLimits(env: Env, request: Request, limits: Limit[]): Promise<boolean> {
  const db = service(env)
  if (!db) return true
  const salt = readEnv(env, 'CRM_SESSION_SECRET') ?? ''
  const results = await Promise.all(
    limits.map(async (limit) => {
      // Only a scrambled form is stored, never the address or email itself.
      const who = await hash(`${salt}|${limit.by ? limit.by.trim().toLowerCase() : visitor(request)}`)
      return rpc<boolean>(db, 'take_rate', { p_bucket: `${limit.name}:${who}`, p_limit: limit.max, p_seconds: limit.seconds }).catch(() => true)
    }),
  )
  return results.every((ok) => ok !== false)
}

export function tooMany(): Response {
  return json({ error: TOO_MANY, code: 'too_many' }, 429)
}

/** Password sign-in: per visitor, per visitor and account, and per account. */
export function signInLimits(area: string, request: Request, email: string): Limit[] {
  const quarter = 15 * 60
  return [
    { name: `${area}-ip`, max: 40, seconds: quarter },
    { name: `${area}-pair`, max: 8, seconds: quarter, by: `${visitor(request)}|${email}` },
    { name: `${area}-email`, max: 40, seconds: quarter, by: email },
  ]
}

/** Public forms are only accepted from the site itself. */
export function fromSite(request: Request): boolean {
  const origin = request.headers.get('Origin')
  if (!origin) return false
  let host: string
  try {
    host = new URL(origin).hostname
  } catch {
    return false
  }
  if (host === new URL(request.url).hostname) return true
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true
  return host === 'journeycook.com' || host === 'www.journeycook.com' || host.endsWith('.pages.dev')
}
