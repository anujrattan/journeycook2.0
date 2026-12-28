/**
 * Traveler accounts live in Supabase Auth (isolated from /crm staff).
 *
 * Email verification is required before a traveler session can access enquiries or trips.
 * An optional dummy/demo traveler can be configured via TRAVELER_DEMO_EMAIL and
 * TRAVELER_DEMO_PASSWORD (same first-login provisioning pattern as CRM_EMAIL / CRM_PASSWORD).
 * Never expose Supabase keys or passwords to the browser.
 */

import type { LeadRow } from './crm'
import { readEnv } from './deskGate'
import { cleanMember, normalizeEmail, readJourney, type Journey, type PartyMember } from './journey'

type Env = Record<string, string | undefined>

type AuthUser = {
  id: string
  email?: string
  email_confirmed_at?: string | null
  confirmed_at?: string | null
  banned_until?: string | null
  app_metadata?: Record<string, unknown>
  user_metadata?: Record<string, unknown>
}

export type TravelerProfile = {
  email: string
  name: string
  firstName: string
  lastName: string
  phone: string
  departureCity: string
  meal: string
  room: string
  emergencyName: string
  emergencyPhone: string
  /** The account holder's own passport details, used when they are the lead traveler. */
  passport: PassportDetails
  verified: boolean
  isDemo: boolean
}

export const GENDERS = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
  { id: 'other', label: 'Other' },
] as const
export type Gender = (typeof GENDERS)[number]['id'] | ''

/** What airlines and visa forms ask for. Stored on the traveler's own account, never in the browser's storage. */
export type PassportDetails = {
  gender: Gender
  dob: string
  nationality: string
  passportNumber: string
  passportIssuePlace: string
  passportIssueDate: string
  passportExpiry: string
}

export type SavedItem = {
  kind: 'package' | 'destination'
  slug: string
  addedAt: string
}

export type RecentItem = {
  kind: 'package' | 'destination'
  slug: string
  viewedAt: string
}

export type SavedCompanion = {
  id: string
  name: string
  relation: string
  email: string
  phone: string
  dob: string
  meal: string
  nationality: string
  /** YYYY-MM-DD expiry date for 6-month travel readiness reminders. */
  passportExpiry: string
  /** Last 4 characters, kept in step with the full number when one is given. */
  passportLast4: string
  gender: Gender
  passportNumber: string
  passportIssuePlace: string
  passportIssueDate: string
}

export const CUSTOMER_DOC_KINDS = [
  { id: 'passport_front', label: 'Passport (front)', required: true, hint: 'Photo & details page' },
  { id: 'passport_back', label: 'Passport (back)', required: true, hint: 'Address & family page' },
  { id: 'national_id', label: 'Government ID', required: true, hint: 'Aadhaar, voter ID or licence' },
  { id: 'pan_card', label: 'PAN card', required: false, hint: 'For international bookings (TCS)' },
  { id: 'photo', label: 'Passport photo', required: false, hint: 'Recent white-background photo' },
  { id: 'visa', label: 'Visa', required: false, hint: 'Current or e-visa PDF / scan' },
  { id: 'insurance', label: 'Travel insurance', required: false, hint: 'Policy certificate' },
  { id: 'vaccination', label: 'Health certificate', required: false, hint: 'Vaccination or medical record' },
  { id: 'other', label: 'Other document', required: false, hint: 'NOC, flight pass, extra ID' },
] as const

export type CustomerDocKind = (typeof CUSTOMER_DOC_KINDS)[number]['id']

export type CustomerDocument = {
  id: string
  kind: CustomerDocKind
  /** 'self' for the signed-in account holder, or a SavedCompanion.id */
  holderId: string
  holderName: string
  name: string
  mime: string
  size: number
  /** Optional YYYY-MM-DD expiry date (for passport/visa/insurance alerts). */
  expiresOn: string
  note: string
  uploadedAt: string
}

export type TravelerAccountData = {
  profile: TravelerProfile
  saved: SavedItem[]
  recent: RecentItem[]
  companions: SavedCompanion[]
  documents: CustomerDocument[]
}

export type TravelerEnquiry = {
  id: string
  status: string
  stageLabel: string
  title: string
  destination: string | null
  month: string | null
  party: string | null
  budget: string | null
  message: string | null
  hasTrip: boolean
  createdAt: string
  updatedAt: string
}

export type TravelerFailure = {
  ok: false
  status: number
  error: string
  code?: string
}

export type TravelerAuthSuccess = {
  ok: true
  email: string
  name: string
  userId?: string
  verified: boolean
  isDemo: boolean
}

function config(env: Env): { url: string; serviceKey: string; anonKey: string } | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const serviceKey = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = readEnv(env, 'SUPABASE_ANON_KEY')
  if (!url || !serviceKey || !anonKey) return null
  return { url, serviceKey, anonKey }
}

function authHeaders(key: string): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

function isConfirmed(user: AuthUser): boolean {
  return Boolean(user.email_confirmed_at || user.confirmed_at || user.app_metadata?.demo_account === true)
}

function isDisabled(user: AuthUser): boolean {
  if (!user.banned_until) return false
  const until = Date.parse(user.banned_until)
  return Number.isFinite(until) && until > Date.now()
}

function isDeskOnly(user: AuthUser): boolean {
  return user.app_metadata?.journeycook_desk === true
}

/*
 * The Supabase login table is shared with other products (RealtyCook). A login only counts as a
 * JourneyCook traveler when JourneyCook marked it (app_metadata.journeycook_traveler, which only the
 * server can set). Older JourneyCook sign-ups that carry our traveler profile and no other product's
 * fields are accepted too, and marked the next time they sign in. Logins from other products are
 * never listed, opened, signed in or sent emails from here, and nothing on them is changed.
 */
const PLAIN_APP_FIELDS = new Set(['provider', 'providers'])

function isLegacyTraveler(user: AuthUser): boolean {
  const app = user.app_metadata ?? {}
  if (!user.user_metadata?.traveler_profile) return false
  return Object.keys(app).every((key) => PLAIN_APP_FIELDS.has(key))
}

function isJourneyCookTraveler(user: AuthUser): boolean {
  if (isDeskOnly(user)) return false
  return user.app_metadata?.journeycook_traveler === true || isLegacyTraveler(user)
}

/** Marks a login as a JourneyCook traveler, keeping every other app field as it is. */
async function markTraveler(url: string, serviceKey: string, user: AuthUser): Promise<void> {
  if (user.app_metadata?.journeycook_traveler === true) return
  await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT',
    headers: authHeaders(serviceKey),
    body: JSON.stringify({ app_metadata: { ...(user.app_metadata ?? {}), journeycook_traveler: true } }),
  }).catch(() => undefined)
}

function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean)
  return {
    firstName: parts[0] ?? '',
    lastName: parts.slice(1).join(' '),
  }
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { msg?: string; message?: string; error_description?: string; error?: string }
    return body.msg || body.message || body.error_description || body.error || ''
  } catch {
    return ''
  }
}

async function sha256Equal(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [left, right] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ])
  const x = new Uint8Array(left)
  const y = new Uint8Array(right)
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!
  return diff === 0
}

async function demoCredentialsMatch(env: Env, email: string, password: string): Promise<boolean> {
  const demoEmail = readEnv(env, 'TRAVELER_DEMO_EMAIL')
  const demoPassword = readEnv(env, 'TRAVELER_DEMO_PASSWORD')
  if (!demoEmail || !demoPassword) return false
  const [emailOk, passOk] = await Promise.all([
    sha256Equal(normalizeEmail(email), normalizeEmail(demoEmail)),
    sha256Equal(password, demoPassword),
  ])
  return emailOk && passOk
}

async function passwordGrant(
  url: string,
  anonKey: string,
  email: string,
  password: string,
): Promise<{ accessToken: string; user: AuthUser } | null> {
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: authHeaders(anonKey),
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) return null
  const body = (await response.json()) as { access_token?: string; user?: AuthUser }
  if (!body.access_token || !body.user?.id) return null
  return { accessToken: body.access_token, user: body.user }
}

async function signOutToken(url: string, anonKey: string, accessToken: string): Promise<void> {
  await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: { ...authHeaders(anonKey), Authorization: `Bearer ${accessToken}` },
  }).catch(() => undefined)
}

async function listUsers(url: string, serviceKey: string): Promise<AuthUser[] | null> {
  const all: AuthUser[] = []
  for (let page = 1; page <= 10; page++) {
    const endpoint = new URL(`${url}/auth/v1/admin/users`)
    endpoint.searchParams.set('page', String(page))
    endpoint.searchParams.set('per_page', '200')
    const response = await fetch(endpoint, { headers: authHeaders(serviceKey) })
    if (!response.ok) return null
    const body = (await response.json()) as { users?: AuthUser[] } | AuthUser[]
    const users = Array.isArray(body) ? body : (body.users ?? [])
    all.push(...users)
    if (users.length < 200) return all
  }
  return all
}

async function findByEmail(url: string, serviceKey: string, email: string): Promise<AuthUser | null> {
  const users = await listUsers(url, serviceKey)
  if (!users) return null
  const target = normalizeEmail(email)
  return users.find((user) => user.email && normalizeEmail(user.email) === target) ?? null
}

async function userById(url: string, serviceKey: string, id: string): Promise<AuthUser | null> {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, { headers: authHeaders(serviceKey) })
  if (!response.ok) return null
  const user = (await response.json()) as AuthUser
  return user.id ? user : null
}

function ymdOrEmpty(value: unknown): string {
  const date = clip(value, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ''
}

function passportNumberOf(value: unknown): string {
  return clip(value, 20).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
}

export function readPassport(value: unknown): PassportDetails {
  const obj = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  const gender = GENDERS.some((item) => item.id === obj.gender) ? (obj.gender as Gender) : ''
  return {
    gender,
    dob: ymdOrEmpty(obj.dob),
    nationality: clip(obj.nationality, 60),
    passportNumber: passportNumberOf(obj.passportNumber),
    passportIssuePlace: clip(obj.passportIssuePlace, 80),
    passportIssueDate: ymdOrEmpty(obj.passportIssueDate),
    passportExpiry: ymdOrEmpty(obj.passportExpiry),
  }
}

function readCompanion(value: unknown): SavedCompanion | null {
  if (!value || typeof value !== 'object') return null
  const obj = value as Record<string, unknown>
  const name = clip(obj.name, 80)
  if (!name) return null
  const passport = readPassport(obj)
  const typedLast4 = clip(obj.passportLast4, 4).replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  return {
    id: clip(obj.id, 60) || crypto.randomUUID(),
    name,
    relation: clip(obj.relation, 40),
    email: clip(obj.email, 180),
    phone: clip(obj.phone, 40),
    meal: clip(obj.meal, 80),
    ...passport,
    passportLast4: passport.passportNumber ? passport.passportNumber.slice(-4) : typedLast4.slice(-4),
  }
}

function profileFromUser(user: AuthUser | null, email: string): TravelerProfile {
  const raw = user?.user_metadata?.traveler_profile
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const name = clip(obj.name, 80)
  const split = splitName(name)
  return {
    email: normalizeEmail(email),
    name,
    firstName: clip(obj.firstName, 40) || split.firstName,
    lastName: clip(obj.lastName, 40) || split.lastName,
    phone: clip(obj.phone, 40),
    departureCity: clip(obj.departureCity, 80),
    meal: clip(obj.meal, 80),
    room: clip(obj.room, 80),
    emergencyName: clip(obj.emergencyName, 80),
    emergencyPhone: clip(obj.emergencyPhone, 40),
    passport: readPassport(obj.passport),
    verified: user ? isConfirmed(user) : true,
    isDemo: user?.app_metadata?.demo_account === true,
  }
}

function savedFromUser(user: AuthUser | null): SavedItem[] {
  const raw = user?.user_metadata?.saved_items
  if (!Array.isArray(raw)) return []
  const items: SavedItem[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const obj = entry as Record<string, unknown>
    const kind = obj.kind === 'package' || obj.kind === 'destination' ? obj.kind : null
    const slug = clip(obj.slug, 120)
    const addedAt = clip(obj.addedAt, 40) || new Date(0).toISOString()
    if (!kind || !slug) continue
    if (!items.some((item) => item.kind === kind && item.slug === slug)) {
      items.push({ kind, slug, addedAt })
    }
  }
  return items.slice(0, 60)
}

function recentFromUser(user: AuthUser | null): RecentItem[] {
  const raw = user?.user_metadata?.recent_items
  if (!Array.isArray(raw)) return []
  const items: RecentItem[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const obj = entry as Record<string, unknown>
    const kind = obj.kind === 'package' || obj.kind === 'destination' ? obj.kind : null
    const slug = clip(obj.slug, 120)
    const viewedAt = clip(obj.viewedAt, 40) || new Date(0).toISOString()
    if (!kind || !slug) continue
    if (!items.some((item) => item.kind === kind && item.slug === slug)) {
      items.push({ kind, slug, viewedAt })
    }
  }
  return items.slice(0, 12)
}

export async function signupTraveler(
  env: Env,
  input: { name: string; email: string; password: string; redirectTo: string },
): Promise<{ ok: true; needsVerification: boolean; email: string } | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Account sign-up is not configured yet.' }

  const name = clip(input.name, 80)
  const email = normalizeEmail(input.email)
  const password = input.password
  if (!name) return { ok: false, status: 400, error: 'Enter your name.' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, status: 400, error: 'Enter a valid email address.' }
  if (password.length < 8 || password.length > 200) {
    return { ok: false, status: 400, error: 'Use a password with at least 8 characters.' }
  }

  const parts = splitName(name)
  const signupUrl = new URL(`${resolved.url}/auth/v1/signup`)
  if (input.redirectTo) signupUrl.searchParams.set('redirect_to', input.redirectTo)

  const response = await fetch(signupUrl, {
    method: 'POST',
    headers: authHeaders(resolved.anonKey),
    body: JSON.stringify({
      email,
      password,
      data: {
        traveler_profile: {
          name,
          firstName: parts.firstName,
          lastName: parts.lastName,
        },
      },
    }),
  })

  if (!response.ok) {
    const message = await readErrorMessage(response)
    if (/already|registered|exists/i.test(message)) {
      return { ok: false, status: 409, error: 'An account with that email already exists. Try signing in instead.' }
    }
    if (/password/i.test(message)) {
      return { ok: false, status: 400, error: message }
    }
    return { ok: false, status: 400, error: message || 'Could not create your account. Please try again.' }
  }

  const body = (await response.json()) as AuthUser & {
    user?: AuthUser
    email_confirmed_at?: string | null
    access_token?: string
    identities?: unknown[]
  }
  if (body.access_token) {
    await signOutToken(resolved.url, resolved.anonKey, body.access_token)
  }
  // Supabase answers a sign-up for an email that already has a login with a stand-in user that has no
  // identities. Only a login created just now is marked as JourneyCook's.
  const created = body.user ?? (body.id ? body : null)
  const identities = (created as { identities?: unknown[] } | null)?.identities
  if (created?.id && Array.isArray(identities) && identities.length > 0) {
    await markTraveler(resolved.url, resolved.serviceKey, created)
  }
  const confirmed = Boolean(body.user?.email_confirmed_at || body.user?.confirmed_at || body.email_confirmed_at)
  return { ok: true, needsVerification: !confirmed, email }
}

export async function loginTravelerWithPassword(
  env: Env,
  email: string,
  password: string,
): Promise<TravelerAuthSuccess | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Sign-in is not configured yet.' }

  const account = normalizeEmail(email)
  if (!account.includes('@') || !password) {
    return { ok: false, status: 401, error: 'Those details do not match.' }
  }

  const grant = await passwordGrant(resolved.url, resolved.anonKey, account, password)
  if (grant?.user) {
    await signOutToken(resolved.url, resolved.anonKey, grant.accessToken)
    if (isDisabled(grant.user) || !isJourneyCookTraveler(grant.user)) {
      return { ok: false, status: 401, error: 'Those details do not match.' }
    }
    await markTraveler(resolved.url, resolved.serviceKey, grant.user)
    if (!isConfirmed(grant.user)) {
      return {
        ok: false,
        status: 403,
        code: 'email_not_verified',
        error: 'Please verify your email address before signing in. Check your inbox for the verification link.',
      }
    }
    const profile = profileFromUser(grant.user, account)
    return {
      ok: true,
      email: account,
      userId: grant.user.id,
      name: profile.name || account,
      verified: true,
      isDemo: profile.isDemo,
    }
  }

  // Provision optional dummy/demo traveler on first login (same pattern as CRM_EMAIL/CRM_PASSWORD).
  if (await demoCredentialsMatch(env, account, password)) {
    const existing = await findByEmail(resolved.url, resolved.serviceKey, account)
    if (existing) {
      return { ok: false, status: 401, error: 'Those details do not match.' }
    }
    const createResponse = await fetch(`${resolved.url}/auth/v1/admin/users`, {
      method: 'POST',
      headers: authHeaders(resolved.serviceKey),
      body: JSON.stringify({
        email: account,
        password,
        email_confirm: true,
        app_metadata: { journeycook_traveler: true, demo_account: true },
        user_metadata: {
          traveler_profile: {
            name: 'Demo Traveler',
            firstName: 'Demo',
            lastName: 'Traveler',
            departureCity: 'Chandigarh',
          },
        },
      }),
    })
    if (!createResponse.ok) {
      return { ok: false, status: 502, error: 'Could not initialize the demo traveler account.' }
    }
    const created = (await createResponse.json()) as AuthUser
    return {
      ok: true,
      email: account,
      userId: created.id,
      name: 'Demo Traveler',
      verified: true,
      isDemo: true,
    }
  }

  return { ok: false, status: 401, error: 'Those details do not match.' }
}

export async function resendVerification(env: Env, email: string, redirectTo: string): Promise<void> {
  const resolved = config(env)
  if (!resolved) return
  const target = normalizeEmail(email)
  if (!target.includes('@')) return
  if (!(await isTravelerEmail(resolved, target))) return
  const endpoint = new URL(`${resolved.url}/auth/v1/resend`)
  if (redirectTo) endpoint.searchParams.set('redirect_to', redirectTo)
  await fetch(endpoint, {
    method: 'POST',
    headers: authHeaders(resolved.anonKey),
    body: JSON.stringify({ type: 'signup', email: target }),
  }).catch(() => undefined)
}

const WEAK_PASSWORD = 'Use a password with at least 8 characters.'
const okPassword = (password: string) => password.length >= 8 && password.length <= 200

/** Remembers a one-time code on the login. Returns null when there is no JourneyCook traveler with that email. */
export async function startTravelerReset(env: Env, email: string): Promise<{ email: string; nonce: string } | null> {
  const resolved = config(env)
  const target = normalizeEmail(email)
  if (!resolved || !target.includes('@')) return null
  const user = await ensureTravelerUser(resolved, target)
  if (!user || isDisabled(user)) return null
  const nonce = crypto.randomUUID()
  const saved = await saveAuth(resolved, user, { app_metadata: { ...(user.app_metadata ?? {}), journeycook_traveler: true, reset_nonce: nonce } })
  return saved ? { email: target, nonce } : null
}

export async function finishTravelerReset(env: Env, email: string, nonce: string, password: string): Promise<{ ok: true } | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Password reset is not available yet.' }
  if (!okPassword(password)) return { ok: false, status: 400, error: WEAK_PASSWORD }
  const user = await ensureTravelerUser(resolved, email)
  if (!user || isDisabled(user) || user.app_metadata?.reset_nonce !== nonce) {
    return { ok: false, status: 400, code: 'link_used', error: 'This link has already been used or has expired. Ask for a new one.' }
  }
  // The link went to this inbox, so the address is proven too.
  const saved = await saveAuth(resolved, user, { password, email_confirm: true, app_metadata: { ...(user.app_metadata ?? {}), reset_nonce: null } })
  return saved ? { ok: true } : { ok: false, status: 400, error: 'That password was not accepted. Try a longer or less common one.' }
}

export async function changeTravelerPassword(env: Env, email: string, current: string, next: string): Promise<{ ok: true } | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Passwords cannot be changed yet.' }
  if (!okPassword(next)) return { ok: false, status: 400, error: WEAK_PASSWORD }
  if (current === next) return { ok: false, status: 400, error: 'Choose a password you are not using now.' }
  const grant = await passwordGrant(resolved.url, resolved.anonKey, normalizeEmail(email), current)
  if (!grant || !isJourneyCookTraveler(grant.user)) return { ok: false, status: 400, error: 'Your current password does not match.' }
  await signOutToken(resolved.url, resolved.anonKey, grant.accessToken)
  const saved = await saveAuth(resolved, grant.user, { password: next })
  return saved ? { ok: true } : { ok: false, status: 400, error: 'That password was not accepted. Try a longer or less common one.' }
}

async function saveAuth(resolved: { url: string; serviceKey: string }, user: AuthUser, patch: Record<string, unknown>): Promise<boolean> {
  const response = await fetch(`${resolved.url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT',
    headers: authHeaders(resolved.serviceKey),
    body: JSON.stringify(patch),
  })
  return response.ok
}

async function isTravelerEmail(resolved: { url: string; serviceKey: string }, email: string): Promise<boolean> {
  const found = await findByEmail(resolved.url, resolved.serviceKey, email)
  return Boolean(found && isJourneyCookTraveler(found))
}

function companionsFromUser(user: AuthUser | null): SavedCompanion[] {
  const raw = user?.user_metadata?.traveler_companions
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => readCompanion(entry) ?? []).slice(0, 20)
}

export type PortalContact = {
  email: string
  name: string
  phone: string
  meal: string
  verified: boolean
  isDemo: boolean
  createdAt: string
  documentCount: number
}

function isCustomerDocKind(value: unknown): value is CustomerDocKind {
  return typeof value === 'string' && CUSTOMER_DOC_KINDS.some((item) => item.id === value)
}

function documentsFromUser(user: AuthUser | null): CustomerDocument[] {
  const raw = user?.user_metadata?.traveler_documents
  if (!Array.isArray(raw)) return []
  const list: CustomerDocument[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const obj = entry as Record<string, unknown>
    const id = clip(obj.id, 60)
    const kind = obj.kind
    const name = clip(obj.name, 160)
    if (!/^[0-9a-f-]{36}$/i.test(id) || !isCustomerDocKind(kind) || !name) continue
    const mime = clip(obj.mime, 80) || 'application/octet-stream'
    const size = typeof obj.size === 'number' && Number.isFinite(obj.size) && obj.size >= 0 ? Math.round(obj.size) : 0
    const expiresOn = clip(obj.expiresOn, 10)
    list.push({
      id,
      kind,
      holderId: clip(obj.holderId, 60) || 'self',
      holderName: clip(obj.holderName, 80) || 'Account holder',
      name,
      mime,
      size,
      expiresOn: /^\d{4}-\d{2}-\d{2}$/.test(expiresOn) ? expiresOn : '',
      note: clip(obj.note, 160),
      uploadedAt: clip(obj.uploadedAt, 40) || new Date(0).toISOString(),
    })
  }
  return list.slice(0, 40)
}

/** List JourneyCook traveler logins so /crm Contacts stays in sync with portal sign-ups. Other products' logins are left out. */
export async function listTravelerAccounts(env: Env): Promise<PortalContact[]> {
  const resolved = config(env)
  if (!resolved) return []
  const users = await listUsers(resolved.url, resolved.serviceKey)
  if (!users) return []
  return users
    .filter((user) => isJourneyCookTraveler(user) && Boolean(user.email))
    .map((user) => {
      const email = normalizeEmail(user.email)
      const profile = profileFromUser(user, email)
      return {
        email,
        name: profile.name || email.split('@')[0] || email,
        phone: profile.phone,
        meal: profile.meal,
        verified: isConfirmed(user),
        isDemo: profile.isDemo,
        createdAt: typeof (user as { created_at?: unknown }).created_at === 'string'
          ? String((user as { created_at?: unknown }).created_at)
          : '',
        documentCount: documentsFromUser(user).length,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Look up a single non-desk traveler account by email. */
export async function findTravelerAccount(env: Env, email: string): Promise<PortalContact | null> {
  const target = normalizeEmail(email)
  if (!target.includes('@')) return null
  const all = await listTravelerAccounts(env)
  return all.find((item) => item.email === target) ?? null
}

export async function loadTravelerAccount(env: Env, email: string): Promise<TravelerAccountData> {
  const resolved = config(env)
  const fallback: TravelerAccountData = {
    profile: profileFromUser(null, email),
    saved: [],
    recent: [],
    companions: [],
    documents: [],
  }
  if (!resolved) return fallback
  const found = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (!found || !isJourneyCookTraveler(found)) return fallback
  const user = (await userById(resolved.url, resolved.serviceKey, found.id)) ?? found
  return {
    profile: profileFromUser(user, email),
    saved: savedFromUser(user),
    recent: recentFromUser(user),
    companions: companionsFromUser(user),
    documents: documentsFromUser(user),
  }
}

export async function loadTravelerVault(
  env: Env,
  email: string,
): Promise<{ userId: string; profile: TravelerProfile; companions: SavedCompanion[]; documents: CustomerDocument[] } | null> {
  const resolved = config(env)
  if (!resolved) return null
  const user = await ensureTravelerUser(resolved, email)
  if (!user) return null
  return {
    userId: user.id,
    profile: profileFromUser(user, email),
    companions: companionsFromUser(user),
    documents: documentsFromUser(user),
  }
}

export async function saveTravelerDocumentsList(
  env: Env,
  email: string,
  documents: CustomerDocument[],
): Promise<TravelerAccountData | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Document storage is not available yet.' }
  const user = await ensureTravelerUser(resolved, email)
  if (!user) {
    return {
      ok: false,
      status: 404,
      error: 'Create an account with this email to save documents.',
    }
  }
  const clean = documents.slice(0, 40)
  const metadata = { ...(user.user_metadata ?? {}), traveler_documents: clean }
  const updated = await saveUserMetadata(resolved, user, metadata)
  if (!updated) return { ok: false, status: 502, error: 'Your documents did not save.' }
  return {
    profile: profileFromUser(updated, email),
    saved: savedFromUser(updated),
    recent: recentFromUser(updated),
    companions: companionsFromUser(updated),
    documents: documentsFromUser(updated),
  }
}

async function ensureTravelerUser(
  resolved: { url: string; serviceKey: string },
  email: string,
): Promise<AuthUser | null> {
  const found = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (!found || !isJourneyCookTraveler(found)) return null
  return (await userById(resolved.url, resolved.serviceKey, found.id)) ?? found
}

async function saveUserMetadata(
  resolved: { url: string; serviceKey: string },
  user: AuthUser,
  metadata: Record<string, unknown>,
): Promise<AuthUser | null> {
  const response = await fetch(`${resolved.url}/auth/v1/admin/users/${user.id}`, {
    method: 'PUT',
    headers: authHeaders(resolved.serviceKey),
    body: JSON.stringify({ user_metadata: metadata }),
  })
  if (!response.ok) return null
  const updated = (await response.json()) as AuthUser
  return updated.id ? updated : null
}

export async function saveTravelerProfile(
  env: Env,
  email: string,
  input: Partial<Omit<TravelerProfile, 'email' | 'verified' | 'isDemo' | 'passport'>> & { passport?: unknown },
): Promise<TravelerAccountData | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Profile updates are not available yet.' }
  const user = await ensureTravelerUser(resolved, email)
  if (!user) {
    return {
      ok: false,
      status: 404,
      error: 'Create an account with this email to save profile preferences.',
    }
  }
  const current = profileFromUser(user, email)
  const name = input.name !== undefined ? clip(input.name, 80) : current.name
  const split = splitName(name)
  const nextProfile = {
    name,
    firstName: input.firstName !== undefined ? clip(input.firstName, 40) : split.firstName,
    lastName: input.lastName !== undefined ? clip(input.lastName, 40) : split.lastName,
    phone: input.phone !== undefined ? clip(input.phone, 40) : current.phone,
    departureCity: input.departureCity !== undefined ? clip(input.departureCity, 80) : current.departureCity,
    meal: input.meal !== undefined ? clip(input.meal, 80) : current.meal,
    room: input.room !== undefined ? clip(input.room, 80) : current.room,
    emergencyName: input.emergencyName !== undefined ? clip(input.emergencyName, 80) : current.emergencyName,
    emergencyPhone: input.emergencyPhone !== undefined ? clip(input.emergencyPhone, 40) : current.emergencyPhone,
    passport: input.passport !== undefined ? readPassport(input.passport) : current.passport,
  }
  const metadata = { ...(user.user_metadata ?? {}), traveler_profile: nextProfile }
  const updated = await saveUserMetadata(resolved, user, metadata)
  if (!updated) return { ok: false, status: 502, error: 'Your profile did not save.' }
  return {
    profile: profileFromUser(updated, email),
    saved: savedFromUser(updated),
    recent: recentFromUser(updated),
    companions: companionsFromUser(updated),
    documents: documentsFromUser(updated),
  }
}

export async function saveTravelerCompanions(
  env: Env,
  email: string,
  input: unknown,
): Promise<TravelerAccountData | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Traveler roster is not available yet.' }
  const user = await ensureTravelerUser(resolved, email)
  if (!user) {
    return { ok: false, status: 404, error: 'Create an account with this email to save companions.' }
  }
  if (!Array.isArray(input)) {
    return { ok: false, status: 400, error: 'Travelers list could not be read.' }
  }
  const companions = input.slice(0, 20).flatMap((entry) => readCompanion(entry) ?? [])
  const metadata = { ...(user.user_metadata ?? {}), traveler_companions: companions }
  const updated = await saveUserMetadata(resolved, user, metadata)
  if (!updated) return { ok: false, status: 502, error: 'Your saved travelers did not save.' }
  return {
    profile: profileFromUser(updated, email),
    saved: savedFromUser(updated),
    recent: recentFromUser(updated),
    companions: companionsFromUser(updated),
    documents: documentsFromUser(updated),
  }
}

export async function toggleTravelerSaved(
  env: Env,
  email: string,
  item: { kind: 'package' | 'destination'; slug: string },
): Promise<{ saved: SavedItem[]; active: boolean } | TravelerFailure> {
  const resolved = config(env)
  if (!resolved) return { ok: false, status: 503, error: 'Saved trips are not available yet.' }
  const user = await ensureTravelerUser(resolved, email)
  if (!user) return { ok: false, status: 404, error: 'Sign in with a registered account to save trips.' }

  const slug = clip(item.slug, 120)
  if (!slug) return { ok: false, status: 400, error: 'A trip or destination is required.' }
  const existing = savedFromUser(user)
  const found = existing.some((entry) => entry.kind === item.kind && entry.slug === slug)
  const next = found
    ? existing.filter((entry) => !(entry.kind === item.kind && entry.slug === slug))
    : [{ kind: item.kind, slug, addedAt: new Date().toISOString() }, ...existing].slice(0, 60)

  const metadata = { ...(user.user_metadata ?? {}), saved_items: next }
  const updated = await saveUserMetadata(resolved, user, metadata)
  if (!updated) return { ok: false, status: 502, error: 'Could not update saved items.' }
  return { saved: savedFromUser(updated), active: !found }
}

export async function recordTravelerRecent(
  env: Env,
  email: string,
  item: { kind: 'package' | 'destination'; slug: string },
): Promise<RecentItem[] | null> {
  const resolved = config(env)
  if (!resolved) return null
  const user = await ensureTravelerUser(resolved, email)
  if (!user) return null
  const slug = clip(item.slug, 120)
  if (!slug) return null
  const existing = recentFromUser(user)
  const next = [
    { kind: item.kind, slug, viewedAt: new Date().toISOString() },
    ...existing.filter((entry) => !(entry.kind === item.kind && entry.slug === slug)),
  ].slice(0, 12)
  const metadata = { ...(user.user_metadata ?? {}), recent_items: next }
  const updated = await saveUserMetadata(resolved, user, metadata)
  return updated ? recentFromUser(updated) : null
}

function stageLabelFor(status: string): string {
  switch (status) {
    case 'New':
      return 'Received by the desk'
    case 'Contacted':
      return 'In conversation'
    case 'Qualifying':
      return 'Planning your route'
    case 'Quoted':
      return 'Quote sent'
    case 'Holding':
      return 'On option'
    case 'Booked':
      return 'Confirmed'
    case 'Traveling':
      return 'Traveling'
    case 'Completed':
      return 'Completed'
    case 'Lost':
      return 'Closed'
    case 'Cancelled':
      return 'Cancelled'
    default:
      return status
  }
}

export function toTravelerEnquiry(row: LeadRow): TravelerEnquiry {
  const extra =
    row.additional_data && typeof row.additional_data === 'object' && !Array.isArray(row.additional_data)
      ? (row.additional_data as Record<string, unknown>)
      : {}
  const journey = readJourney(row.additional_data)
  const status = clip(row.status, 40) || 'New'
  const destination = clip(extra.destination, 120) || null
  const title =
    journey.trip?.title ||
    clip(extra.package_title, 160) ||
    destination ||
    clip(row.service_need, 120) ||
    'Holiday enquiry'
  const party = clip(extra.travelers, 60) || clip(extra.group_size, 60) || null
  return {
    id: row.id,
    status,
    stageLabel: stageLabelFor(status),
    title,
    destination: journey.trip?.destination ?? destination,
    month: clip(extra.preferred_month, 60) || null,
    party,
    budget: clip(extra.budget_per_head, 80) || null,
    message: clip(row.message, 2000) || null,
    hasTrip: Boolean(journey.trip),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** Everyone on a customer's account who can be picked for a trip: the account holder first, then saved companions. */
export type AccountTraveler = {
  ref: string
  name: string
  relation: string
  email: string
  phone: string
  meal: string
  passport: PassportDetails
  passportLast4: string
}

export function accountTravelers(account: { email: string; profile: TravelerProfile; companions: SavedCompanion[] }): AccountTraveler[] {
  const self = account.profile
  return [
    {
      ref: 'self',
      name: self.name || [self.firstName, self.lastName].filter(Boolean).join(' ') || account.email,
      relation: 'Account holder',
      email: account.email,
      phone: self.phone,
      meal: self.meal,
      passport: self.passport,
      passportLast4: self.passport.passportNumber.slice(-4),
    },
    ...account.companions.map((person) => ({
      ref: person.id,
      name: person.name,
      relation: person.relation,
      email: person.email,
      phone: person.phone,
      meal: person.meal,
      passport: readPassport(person),
      passportLast4: person.passportLast4,
    })),
  ]
}

const sameName = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * The traveler picks who is on a trip from their saved list. Room choices and ids the desk set are kept,
 * and anyone the desk added by hand (not from the saved list) stays on the trip.
 */
export function choosePartyFromAccount(
  journey: Journey,
  travelers: AccountTraveler[],
  refs: string[],
  leadRef: string,
): { journey: Journey } | { error: string } {
  const picked = [...new Set(refs)].slice(0, 30)
  if (picked.length === 0) return { error: 'Choose at least one traveler.' }
  if (!picked.includes(leadRef)) return { error: 'The lead traveler must be one of the people travelling.' }
  const people = picked.map((ref) => travelers.find((item) => item.ref === ref))
  if (people.some((person) => !person)) return { error: 'One of those travelers is no longer saved on your account.' }

  const used = new Set<string>()
  const chosen: PartyMember[] = (people as AccountTraveler[]).map((person) => {
    const existing =
      journey.party.find((member) => member.ref === person.ref) ??
      journey.party.find((member) => !member.ref && !used.has(member.id) && sameName(member.name, person.name))
    if (existing) used.add(existing.id)
    return cleanMember({
      id: existing?.id ?? crypto.randomUUID(),
      name: person.name,
      email: person.email || existing?.email || null,
      phone: person.phone || existing?.phone || null,
      role: person.ref === leadRef ? 'organizer' : 'traveler',
      meal: person.meal || existing?.meal || null,
      room: existing?.room ?? null,
      ref: person.ref,
    })
  })
  const handAdded = journey.party
    .filter((member) => !member.ref && !used.has(member.id))
    .map((member) => ({ ...member, role: 'traveler' as const }))
  return { journey: { ...journey, party: [...chosen, ...handAdded].slice(0, 30) } }
}
