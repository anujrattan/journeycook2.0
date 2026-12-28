/**
 * Traveler sign-in, sign-up, verification, password reset, and magic-link exchange.
 * Accounts live in Supabase Auth (isolated from /crm staff).
 * The session cookie (jc_trip) is HttpOnly and separate from jc_desk.
 */

import { CLIENT_ID, type LeadRow } from '../../../shared/crm'
import { readEnv } from '../../../shared/deskGate'
import { readJourney, travelerCanSee } from '../../../shared/journey'
import { signInLimits, tooMany, withinLimits, type Limit } from '../../../shared/limits'
import { emailDesk } from '../../../shared/notify'
import {
  loadTravelerAccount,
  finishTravelerReset,
  loginTravelerWithPassword,
  resendVerification,
  signupTraveler,
  startTravelerReset,
} from '../../../shared/travelerAccount'
import {
  clearTravelerCookie,
  readResetToken,
  readTravelerLink,
  readTravelerSession,
  resetToken,
  travelerLink,
  travelerSessionCookie,
} from '../../../shared/travelerGate'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200, headers?: HeadersInit): Response {
  const next = new Headers(headers)
  next.set('Cache-Control', 'private, no-store')
  return Response.json(body, { status, headers: next })
}

function config(env: Env): { url: string; key: string } | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return null
  return { url, key }
}

function isSecure(request: Request): boolean {
  return new URL(request.url).protocol === 'https:'
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to continue.' }, 401)
  const account = await loadTravelerAccount(context.env, email)
  return json({ email, ...account })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const secret = readEnv(context.env, 'CRM_SESSION_SECRET')
  if (!secret) return json({ error: 'Sign-in is not available yet.' }, 503)

  let body: {
    action?: unknown
    name?: unknown
    email?: unknown
    password?: unknown
    token?: unknown
    resetToken?: unknown
  }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const origin = new URL(context.request.url).origin
  const loginRedirect = `${origin}/login?verified=1`

  // 1) CRM-emailed magic link exchange (keeps existing links working)
  if (typeof body.token === 'string' && body.token) {
    const email = await readTravelerLink(body.token, secret)
    if (!email) return json({ error: 'That link has expired. Sign in or ask for another.' }, 401)
    const account = await loadTravelerAccount(context.env, email)
    return json({ ok: true, email, ...account }, 200, {
      'Set-Cookie': await travelerSessionCookie(email, secret, isSecure(context.request)),
    })
  }

  const action = typeof body.action === 'string' ? body.action : ''
  const typedEmail = typeof body.email === 'string' ? body.email : ''
  const hour = 60 * 60
  // Every other action sends an email, so those are limited more tightly.
  const limits: Limit[] =
    action === 'login'
      ? signInLimits('traveler', context.request, typedEmail)
      : action === 'signup'
        ? [{ name: 'signup-ip', max: 10, seconds: hour }]
        : action === 'set_password'
          ? [{ name: 'reset-ip', max: 20, seconds: hour }]
          : [
              { name: 'mail-ip', max: 15, seconds: hour },
              { name: 'mail-email', max: 4, seconds: hour, by: typedEmail },
            ]
  if (!(await withinLimits(context.env, context.request, limits))) return tooMany()

  // 2) Email + password sign-in (with email verification check + optional demo traveler)
  if (action === 'login') {
    const email = typeof body.email === 'string' ? body.email : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const result = await loginTravelerWithPassword(context.env, email, password)
    if (!result.ok) {
      return json({ error: result.error, code: result.code }, result.status)
    }
    const account = await loadTravelerAccount(context.env, result.email)
    return json({ ok: true, email: result.email, ...account }, 200, {
      'Set-Cookie': await travelerSessionCookie(result.email, secret, isSecure(context.request)),
    })
  }

  // 3) New traveler sign-up
  if (action === 'signup') {
    const name = typeof body.name === 'string' ? body.name : ''
    const email = typeof body.email === 'string' ? body.email : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const result = await signupTraveler(context.env, { name, email, password, redirectTo: loginRedirect })
    if (!result.ok) return json({ error: result.error, code: result.code }, result.status)
    if (!result.needsVerification) {
      const account = await loadTravelerAccount(context.env, result.email)
      return json({ ok: true, email: result.email, needsVerification: false, ...account }, 201, {
        'Set-Cookie': await travelerSessionCookie(result.email, secret, isSecure(context.request)),
      })
    }
    return json(
      {
        ok: true,
        email: result.email,
        needsVerification: true,
        message: 'Check your email for a verification link, then sign in.',
      },
      201,
    )
  }

  // 4) Resend verification email
  if (action === 'resend') {
    const email = typeof body.email === 'string' ? body.email : ''
    context.waitUntil(resendVerification(context.env, email, loginRedirect))
    return json({ ok: true, message: 'If that account is awaiting verification, a new link has been sent.' })
  }

  // 5) Forgot password: our own email with a one-time link to our own form
  if (action === 'reset') {
    context.waitUntil(sendReset(context.env, origin, typedEmail, secret).catch(() => undefined))
    return json({ ok: true, message: 'If an account exists for that email, a reset link is on its way.' })
  }

  // 5b) The form behind that link
  if (action === 'set_password') {
    const opened = await readResetToken(typeof body.resetToken === 'string' ? body.resetToken : '', secret)
    if (!opened) return json({ error: 'This link has expired. Ask for a new one.', code: 'link_used' }, 400)
    const result = await finishTravelerReset(context.env, opened.email, opened.nonce, typeof body.password === 'string' ? body.password : '')
    if (!result.ok) return json({ error: result.error, code: result.code }, result.status)
    const account = await loadTravelerAccount(context.env, opened.email)
    return json({ ok: true, email: opened.email, ...account }, 200, {
      'Set-Cookie': await travelerSessionCookie(opened.email, secret, isSecure(context.request)),
    })
  }

  // 6) Fallback: magic link request
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const message = 'If that email has a trip with us, the link is on its way.'
  if (!email.includes('@')) return json({ ok: true, message })
  context.waitUntil(sendLink(context.env, context.request, email, secret).catch(() => undefined))
  return json({ ok: true, message })
}

export const onRequestDelete: PagesFunction<Env> = async (context) => {
  return json({ ok: true }, 200, { 'Set-Cookie': clearTravelerCookie(isSecure(context.request)) })
}

async function fetchJourneyLeads(resolved: { url: string; key: string }): Promise<LeadRow[] | null> {
  const all: LeadRow[] = []
  const pageSize = 500
  for (let page = 0; page < 10; page++) {
    const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
    endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
    endpoint.searchParams.set('deleted_at', 'is.null')
    endpoint.searchParams.set('additional_data->journey', 'not.is.null')
    endpoint.searchParams.set('select', 'email,additional_data')
    endpoint.searchParams.set('limit', String(pageSize))
    endpoint.searchParams.set('offset', String(page * pageSize))
    const response = await fetch(endpoint, {
      headers: { apikey: resolved.key, Authorization: `Bearer ${resolved.key}`, Accept: 'application/json' },
    })
    if (!response.ok) return null
    const rows = (await response.json()) as LeadRow[]
    all.push(...rows)
    if (rows.length < pageSize) break
  }
  return all
}

async function sendLink(env: Env, request: Request, email: string, secret: string): Promise<void> {
  const resolved = config(env)
  if (!resolved) return
  const rows = await fetchJourneyLeads(resolved)
  if (!rows) return
  const owns = rows.some((row) => travelerCanSee(email, row.email, readJourney(row.additional_data)))
  if (!owns) return
  const token = await travelerLink(email, secret)
  const url = `${new URL(request.url).origin}/dashboard?token=${encodeURIComponent(token)}`
  await emailDesk(
    env,
    {
      subject: 'Your JourneyCook trip',
      lines: ['Here is your trip.', 'The link works for 30 minutes. You can sign in anytime at /login.', `Open your dashboard: ${url}`],
    },
    [email],
  )
}

async function sendReset(env: Env, origin: string, email: string, secret: string): Promise<void> {
  const started = await startTravelerReset(env, email)
  if (!started) return
  const url = `${origin}/reset-password?token=${encodeURIComponent(await resetToken(started.email, started.nonce, secret))}`
  await emailDesk(
    env,
    {
      subject: 'Choose a new JourneyCook password',
      lines: [
        'You asked to reset your JourneyCook password.',
        `Choose a new one here: ${url}`,
        '',
        'The link works once, for 30 minutes. If you did not ask for this, ignore this email and your password stays the same.',
      ],
    },
    [started.email],
  )
}
