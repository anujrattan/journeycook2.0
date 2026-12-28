/**
 * Desk passwords live in Supabase Auth.
 * desk@journeycook.com, and the CRM_EMAIL secret when it is different, stay admins.
 * CRM_PASSWORD is only the first sign-in for that admin. Every other person is
 * created from the desk with their own random temporary password, which they must replace.
 * It is shown once to the admin. Supabase keeps only a scrambled form of it.
 */

import { passwordMatches, readDeskSession, readEnv, viewedAs } from './deskGate'

type Env = Record<string, string | undefined>

const OWNER_EMAIL = 'desk@journeycook.com'

type AuthUser = {
  id: string
  email?: string
  banned_until?: string | null
  app_metadata?: Record<string, unknown>
  user_metadata?: Record<string, unknown>
}

export type DeskRole = 'admin' | 'desk'

export type DeskFailure = {
  ok: false
  status: number
  error: string
  missing?: string[]
  code?: string
}

export type DeskLogin = {
  ok: true
  email: string
  role: DeskRole
  mustChangePassword: boolean
  name: string
  designation: string
}

export type DeskActor = {
  email: string
  userId: string
  /** What this request may do. An admin looking at the CRM as a team member is held to that role. */
  role: DeskRole
  /** What the person really is. */
  ownRole: DeskRole
  mustChangePassword: boolean
  name: string
  designation: string
  /** Whose records to show. It is the person themself, unless an admin is looking at a member's view. */
  person: { name: string; email: string }
}

export type DeskPerson = {
  id: string
  email: string
  name: string
  firstName: string
  lastName: string
  designation: string
  role: DeskRole
  disabled: boolean
  mustChangePassword: boolean
  protected: boolean
}

export type DeskProfile = {
  email: string
  name: string
  designation: string
  phone: string
  emergencyName: string
  emergencyPhone: string
  hasPhoto: boolean
  photoVersion: string
}

export type DeskResult = { ok: true } | DeskFailure

function config(env: Env): { url: string; serviceKey: string; anonKey: string } | { missing: string[] } {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const serviceKey = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  const anonKey = readEnv(env, 'SUPABASE_ANON_KEY')
  const missing: string[] = []
  if (!url) missing.push('SUPABASE_URL')
  if (!serviceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  if (!anonKey) missing.push('SUPABASE_ANON_KEY')
  if (missing.length > 0) return { missing }
  return { url: url!, serviceKey: serviceKey!, anonKey: anonKey! }
}

function authHeaders(key: string): HeadersInit {
  return { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
}

function isDesk(user: AuthUser): boolean {
  return user.app_metadata?.journeycook_desk === true
}

function normalize(email: string): string {
  return email.trim().toLowerCase()
}

function isOwner(env: Env, email: string): boolean {
  const target = normalize(email)
  if (target === OWNER_EMAIL) return true
  const configured = readEnv(env, 'CRM_EMAIL')
  return configured ? target === normalize(configured) : false
}

function roleOf(env: Env, user: AuthUser): DeskRole {
  if (isOwner(env, user.email ?? '')) return 'admin'
  return user.app_metadata?.desk_role === 'admin' ? 'admin' : 'desk'
}

function mustChange(user: AuthUser): boolean {
  return user.app_metadata?.must_change_password === true
}

function isDisabled(user: AuthUser): boolean {
  if (user.app_metadata?.desk_disabled === true) return true
  if (!user.banned_until) return false
  const until = Date.parse(user.banned_until)
  return Number.isFinite(until) && until > Date.now()
}

/** Four groups of four, from letters and numbers that are hard to misread. About 80 bits of chance. */
function temporaryPassword(): string {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789'
  const picked: string[] = []
  while (picked.length < 16) {
    for (const byte of crypto.getRandomValues(new Uint8Array(24))) {
      // Skipping the uneven tail keeps every letter equally likely.
      if (byte < 248 && picked.length < 16) picked.push(letters[byte % 31]!)
    }
  }
  return picked.join('').match(/.{4}/g)!.join('-')
}

function sessionInfo(env: Env, user: AuthUser, email: string): DeskLogin {
  const names = namesFrom(user)
  return {
    ok: true,
    email: normalize(email),
    role: roleOf(env, user),
    mustChangePassword: mustChange(user),
    name: names.name,
    designation: names.designation,
  }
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

async function signOut(url: string, anonKey: string, accessToken: string): Promise<void> {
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
  const target = normalize(email)
  return users.find((user) => user.email && normalize(user.email) === target) ?? null
}

async function readAuthError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { msg?: string; message?: string; error_description?: string }
    return body.msg || body.message || body.error_description || ''
  } catch {
    return ''
  }
}

async function createDeskUser(
  url: string,
  serviceKey: string,
  email: string,
  password: string,
  access: { role: DeskRole; mustChangePassword: boolean; profile?: Record<string, string> },
): Promise<{ user: AuthUser } | { error: string }> {
  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: authHeaders(serviceKey),
    body: JSON.stringify({
      email: normalize(email),
      password,
      email_confirm: true,
      app_metadata: {
        journeycook_desk: true,
        desk_role: access.role,
        must_change_password: access.mustChangePassword,
        desk_disabled: false,
      },
      user_metadata: access.profile ? { desk_profile: access.profile } : undefined,
    }),
  })
  if (!response.ok) {
    const message = await readAuthError(response)
    if (/already|registered|exists/i.test(message)) return { error: 'That email already has a login.' }
    return { error: 'The login could not be created.' }
  }
  const user = (await response.json()) as AuthUser
  if (!user.id) return { error: 'The login could not be created.' }
  return { user }
}

async function patchUser(
  url: string,
  serviceKey: string,
  id: string,
  body: Record<string, unknown>,
): Promise<AuthUser | null> {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, {
    method: 'PUT',
    headers: authHeaders(serviceKey),
    body: JSON.stringify(body),
  })
  if (!response.ok) return null
  const user = (await response.json()) as AuthUser
  return user.id ? user : null
}

async function ensureOwner(env: Env, url: string, serviceKey: string, user: AuthUser): Promise<AuthUser> {
  if (!isOwner(env, user.email ?? '')) return user
  const meta = user.app_metadata ?? {}
  const clean =
    meta.journeycook_desk === true && meta.desk_role === 'admin' && meta.desk_disabled !== true && !isDisabled(user)
  if (clean) return user
  const app_metadata = { ...meta, journeycook_desk: true, desk_role: 'admin', desk_disabled: false }
  const patched = await patchUser(url, serviceKey, user.id, { app_metadata, ban_duration: 'none' })
  return patched ?? { ...user, app_metadata, banned_until: null }
}

async function dashboardMatch(env: Env, email: string, password: string): Promise<boolean> {
  const matched = await passwordMatches(env, email, password)
  return matched === true
}

export async function loginDesk(env: Env, email: string, password: string): Promise<DeskLogin | DeskFailure> {
  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }

  const account = normalize(email)
  const grant = await passwordGrant(resolved.url, resolved.anonKey, account, password)
  if (grant?.user && isDesk(grant.user)) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    if (isDisabled(grant.user) && !isOwner(env, grant.user.email ?? account)) {
      return { ok: false, status: 401, error: 'Those details do not match.' }
    }
    const user = await ensureOwner(env, resolved.url, resolved.serviceKey, grant.user)
    return sessionInfo(env, user, account)
  }
  if (grant?.user) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    return { ok: false, status: 401, error: 'Those details do not match.' }
  }

  if (!(await dashboardMatch(env, account, password))) {
    return { ok: false, status: 401, error: 'Those details do not match.' }
  }

  const existing = await findByEmail(resolved.url, resolved.serviceKey, account)
  if (existing) return { ok: false, status: 401, error: 'Those details do not match.' }

  const created = await createDeskUser(resolved.url, resolved.serviceKey, account, password, {
    role: 'admin',
    mustChangePassword: false,
  })
  if ('error' in created) return { ok: false, status: 502, error: 'The account could not be saved.' }
  return sessionInfo(env, created.user, account)
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

function namesFrom(user: AuthUser): { firstName: string; lastName: string; name: string; designation: string } {
  const raw = user.user_metadata?.desk_profile
  const profile = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  const firstName = clip(profile.firstName, 40)
  const lastName = clip(profile.lastName, 40)
  const stored = clip(profile.name, 80)
  return {
    firstName,
    lastName,
    name: stored || `${firstName} ${lastName}`.trim(),
    designation: clip(profile.designation, 80),
  }
}

function profileFrom(user: AuthUser, email: string): DeskProfile {
  const raw = user.user_metadata?.desk_profile
  const profile = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
  return {
    email,
    name: clip(profile.name, 80),
    designation: clip(profile.designation, 80),
    phone: clip(profile.phone, 40),
    emergencyName: clip(profile.emergencyName, 80),
    emergencyPhone: clip(profile.emergencyPhone, 40),
    hasPhoto: profile.hasPhoto === true,
    photoVersion: clip(profile.photoVersion, 40),
  }
}

async function userById(url: string, serviceKey: string, id: string): Promise<AuthUser | null> {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, { headers: authHeaders(serviceKey) })
  if (!response.ok) return null
  const body = (await response.json()) as AuthUser
  return body.id ? body : null
}

export async function loadDeskProfile(env: Env, email: string): Promise<{ profile: DeskProfile; userId: string } | DeskFailure> {
  const resolved = config(env)
  if ('missing' in resolved) return { ok: false, status: 503, error: 'Your profile is not available yet.', missing: resolved.missing }
  const found = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (!found || !isDesk(found)) return { ok: false, status: 404, error: 'Your profile is not available yet.' }
  const user = (await userById(resolved.url, resolved.serviceKey, found.id)) ?? found
  return { profile: profileFrom(user, normalize(email)), userId: found.id }
}

export async function saveDeskProfile(
  env: Env,
  email: string,
  input: Omit<DeskProfile, 'email' | 'hasPhoto' | 'photoVersion'>,
): Promise<DeskResult> {
  const resolved = config(env)
  if ('missing' in resolved) return { ok: false, status: 503, error: 'Your profile is not available yet.', missing: resolved.missing }
  const current = await loadDeskProfile(env, email)
  if ('ok' in current) return current
  const user = await userById(resolved.url, resolved.serviceKey, current.userId)
  const metadata = { ...(user?.user_metadata ?? {}) }
  const nextName = clip(input.name, 80)
  if (nextName && nextName.toLowerCase() !== current.profile.name.toLowerCase() && (await nameTaken(resolved.url, resolved.serviceKey, nextName, current.userId))) {
    return { ok: false, status: 409, error: NAME_TAKEN }
  }
  const parts = nextName ? nextName.split(/\s+/) : []
  const nextFirst = clip(parts[0] ?? '', 40)
  const nextLast = clip(parts.slice(1).join(' '), 40)
  metadata.desk_profile = {
    ...(typeof metadata.desk_profile === 'object' && metadata.desk_profile ? metadata.desk_profile : {}),
    name: nextName,
    ...(nextName ? { firstName: nextFirst, lastName: nextLast } : {}),
    designation: clip(input.designation, 80),
    phone: clip(input.phone, 40),
    emergencyName: clip(input.emergencyName, 80),
    emergencyPhone: clip(input.emergencyPhone, 40),
  }
  const response = await fetch(`${resolved.url}/auth/v1/admin/users/${current.userId}`, {
    method: 'PUT',
    headers: authHeaders(resolved.serviceKey),
    body: JSON.stringify({ user_metadata: metadata }),
  })
  if (!response.ok) return { ok: false, status: 502, error: 'The profile did not save.' }
  return { ok: true }
}

export async function markDeskPhoto(env: Env, email: string): Promise<DeskResult> {
  const resolved = config(env)
  if ('missing' in resolved) return { ok: false, status: 503, error: 'Your profile is not available yet.', missing: resolved.missing }
  const current = await loadDeskProfile(env, email)
  if ('ok' in current) return current
  const user = await userById(resolved.url, resolved.serviceKey, current.userId)
  const metadata = { ...(user?.user_metadata ?? {}) }
  const previous = typeof metadata.desk_profile === 'object' && metadata.desk_profile ? metadata.desk_profile : {}
  metadata.desk_profile = { ...previous, hasPhoto: true, photoVersion: new Date().toISOString() }
  const response = await fetch(`${resolved.url}/auth/v1/admin/users/${current.userId}`, {
    method: 'PUT',
    headers: authHeaders(resolved.serviceKey),
    body: JSON.stringify({ user_metadata: metadata }),
  })
  if (!response.ok) return { ok: false, status: 502, error: 'The picture did not save.' }
  return { ok: true }
}

export async function changeDeskPassword(
  env: Env,
  email: string,
  currentPassword: string,
  newPassword: string,
): Promise<DeskResult> {
  if (newPassword.length < 10 || newPassword.length > 200) {
    return { ok: false, status: 400, error: 'Use at least 10 characters.' }
  }
  if (newPassword === currentPassword) {
    return { ok: false, status: 400, error: 'Choose a different password.' }
  }

  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }

  const account = normalize(email)
  const grant = await passwordGrant(resolved.url, resolved.anonKey, account, currentPassword)
  if (grant?.user && isDesk(grant.user) && grant.user.email && normalize(grant.user.email) === account) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    if (isDisabled(grant.user) && !isOwner(env, account)) {
      return { ok: false, status: 401, error: 'The current password does not match.' }
    }
    const saved = await patchUser(resolved.url, resolved.serviceKey, grant.user.id, {
      password: newPassword,
      app_metadata: {
        ...(grant.user.app_metadata ?? {}),
        journeycook_desk: true,
        desk_role: roleOf(env, grant.user),
        must_change_password: false,
      },
    })
    if (!saved) return { ok: false, status: 502, error: 'The new password could not be saved.' }
    return { ok: true }
  }
  if (grant?.user) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    return { ok: false, status: 401, error: 'The current password does not match.' }
  }

  if (!(await dashboardMatch(env, account, currentPassword))) {
    return { ok: false, status: 401, error: 'The current password does not match.' }
  }

  const existing = await findByEmail(resolved.url, resolved.serviceKey, account)
  if (existing) return { ok: false, status: 401, error: 'The current password does not match.' }

  const created = await createDeskUser(resolved.url, resolved.serviceKey, account, newPassword, {
    role: 'admin',
    mustChangePassword: false,
  })
  if ('error' in created) return { ok: false, status: 502, error: 'The new password could not be saved.' }
  return { ok: true }
}

export function deskFailureResponse(failure: DeskFailure): Response {
  return Response.json(
    { error: failure.error, missing: failure.missing, code: failure.code },
    { status: failure.status, headers: { 'Cache-Control': 'private, no-store' } },
  )
}

export async function authorizeDesk(
  env: Env,
  request: Request,
  options?: { allowPasswordChange?: boolean },
): Promise<DeskActor | DeskFailure> {
  const email = await readDeskSession(request, readEnv(env, 'CRM_SESSION_SECRET'))
  if (!email) return { ok: false, status: 401, error: 'Sign in to continue.' }

  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }

  const users = await listUsers(resolved.url, resolved.serviceKey)
  const withEmail = (address: string) => users?.find((item) => item.email && normalize(item.email) === normalize(address))
  const found = withEmail(email)
  if (!found || !isDesk(found)) return { ok: false, status: 401, error: 'Sign in to continue.' }

  const user = await ensureOwner(env, resolved.url, resolved.serviceKey, found)
  if (isDisabled(user) && !isOwner(env, user.email ?? email)) {
    return { ok: false, status: 401, error: 'Sign in to continue.' }
  }
  if (mustChange(user) && !options?.allowPasswordChange) {
    return {
      ok: false,
      status: 403,
      error: 'Choose a new password to continue.',
      code: 'must_change_password',
    }
  }

  const names = namesFrom(user)
  const ownRole = roleOf(env, user)
  const self = { name: names.name, email: normalize(user.email ?? email) }
  // The browser may only ask for less than the person has, never for more.
  const viewed = ownRole === 'admin' ? viewedAs(request) : null
  const member = viewed ? withEmail(viewed) : undefined
  return {
    email: normalize(user.email ?? email),
    userId: user.id,
    role: viewed ? 'desk' : ownRole,
    ownRole,
    mustChangePassword: mustChange(user),
    name: names.name,
    designation: names.designation,
    person: member && isDesk(member) ? { name: namesFrom(member).name, email: normalize(member.email ?? '') } : self,
  }
}

function personFrom(env: Env, user: AuthUser): DeskPerson {
  const names = namesFrom(user)
  return {
    id: user.id,
    email: normalize(user.email ?? ''),
    name: names.name || normalize(user.email ?? ''),
    firstName: names.firstName,
    lastName: names.lastName,
    designation: names.designation,
    role: roleOf(env, user),
    disabled: isDisabled(user) && !isOwner(env, user.email ?? ''),
    mustChangePassword: mustChange(user),
    protected: isOwner(env, user.email ?? ''),
  }
}

function sortPeople(people: DeskPerson[]): DeskPerson[] {
  return [...people].sort((left, right) => {
    if (left.disabled !== right.disabled) return left.disabled ? 1 : -1
    if (left.role !== right.role) return left.role === 'admin' ? -1 : 1
    return left.name.localeCompare(right.name)
  })
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code >= 0 && code <= 0x1f) return true
  }
  return false
}

function personName(value: unknown): string {
  if (typeof value !== 'string') return ''
  const name = value.trim().replace(/\s+/g, ' ')
  if (!name || name.length > 40 || hasControlChar(name)) return ''
  return name
}

/** Two people with one name could be taken for each other, so a name belongs to one login. */
async function nameTaken(url: string, serviceKey: string, name: string, exceptId?: string): Promise<boolean> {
  const users = await listUsers(url, serviceKey)
  return Boolean(users?.some((user) => isDesk(user) && user.id !== exceptId && namesFrom(user).name.toLowerCase() === name.toLowerCase()))
}
const NAME_TAKEN = 'Someone on the team already has that name. Add a middle name or an initial.'

export type DeskAssignee = {
  email: string
  name: string
  designation: string
  role: DeskRole
}

/** Active desk members for assignment dropdowns (safe for everyone on the team). */
export async function listDeskAssignees(env: Env): Promise<{ team: DeskAssignee[] } | DeskFailure> {
  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }
  const users = await listUsers(resolved.url, resolved.serviceKey)
  if (!users) return { ok: false, status: 502, error: 'The team could not be loaded.' }
  const team = users
    .filter((user) => isDesk(user) && user.email && !(isDisabled(user) && !isOwner(env, user.email)))
    .map((user) => {
      const names = namesFrom(user)
      const email = normalize(user.email ?? '')
      return { email, name: names.name || email, designation: names.designation, role: roleOf(env, user) }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
  return { team }
}

export async function listDeskStaff(env: Env): Promise<{ people: DeskPerson[] } | DeskFailure> {
  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }
  const users = await listUsers(resolved.url, resolved.serviceKey)
  if (!users) return { ok: false, status: 502, error: 'The team could not be loaded.' }
  const people = sortPeople(users.filter((user) => isDesk(user) && user.email).map((user) => personFrom(env, user)))
  return { people }
}

export async function createDeskStaff(
  env: Env,
  input: { firstName?: unknown; lastName?: unknown; email?: unknown; designation?: unknown; role?: unknown },
): Promise<{ person: DeskPerson; temporaryPassword: string } | DeskFailure> {
  const firstName = personName(input.firstName)
  const lastName = personName(input.lastName)
  const email = normalize(typeof input.email === 'string' ? input.email : '')
  const designation = clip(input.designation, 80)
  if (!firstName) return { ok: false, status: 400, error: 'Enter a first name.' }
  if (!lastName) return { ok: false, status: 400, error: 'Enter a last name.' }
  if (!EMAIL.test(email) || email.length > 200) return { ok: false, status: 400, error: 'Enter a work email.' }
  if (!designation) return { ok: false, status: 400, error: 'Enter a designation.' }
  const role = input.role === 'admin' || input.role === 'desk' ? input.role : null
  if (!role) return { ok: false, status: 400, error: 'Choose Admin or Team member.' }

  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }

  const existing = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (existing) return { ok: false, status: 409, error: 'That email already has a login.' }
  if (await nameTaken(resolved.url, resolved.serviceKey, `${firstName} ${lastName}`)) return { ok: false, status: 409, error: NAME_TAKEN }

  const password = temporaryPassword()
  const created = await createDeskUser(resolved.url, resolved.serviceKey, email, password, {
    role,
    mustChangePassword: true,
    profile: { firstName, lastName, name: `${firstName} ${lastName}`, designation },
  })
  if ('error' in created) return { ok: false, status: 502, error: created.error }
  return { person: personFrom(env, created.user), temporaryPassword: password }
}

export async function updateDeskStaff(
  env: Env,
  actor: DeskActor,
  input: { id?: unknown; role?: unknown; disabled?: unknown; resetPassword?: unknown },
): Promise<{ person: DeskPerson; temporaryPassword?: string } | DeskFailure> {
  const id = typeof input.id === 'string' ? input.id.trim() : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, status: 400, error: 'A login id is required.' }
  }
  const nextRole = input.role === 'admin' || input.role === 'desk' ? input.role : undefined
  if (input.role !== undefined && !nextRole) return { ok: false, status: 400, error: 'Choose Admin or Team member.' }
  const wantsDisable = input.disabled === true
  const wantsEnable = input.disabled === false
  const reset = input.resetPassword === true
  if (!nextRole && !wantsDisable && !wantsEnable && !reset) {
    return { ok: false, status: 400, error: 'Nothing to change.' }
  }

  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'Sign-in is not set up on the server yet.', missing: resolved.missing }
  }
  const user = await userById(resolved.url, resolved.serviceKey, id)
  if (!user || !isDesk(user) || !user.email) return { ok: false, status: 404, error: 'That team member no longer exists.' }

  const target = normalize(user.email)
  const self = target === normalize(actor.email)
  const owner = isOwner(env, target)
  if (self && (wantsDisable || nextRole === 'desk' || reset)) {
    return { ok: false, status: 400, error: 'You cannot change your own access.' }
  }
  if (owner && (wantsDisable || nextRole === 'desk' || reset)) {
    return { ok: false, status: 400, error: 'desk@journeycook.com keeps admin access.' }
  }

  const removingAdmin = roleOf(env, user) === 'admin' && !isDisabled(user) && (wantsDisable || nextRole === 'desk')
  if (removingAdmin) {
    const users = await listUsers(resolved.url, resolved.serviceKey)
    if (!users) return { ok: false, status: 502, error: 'The team could not be loaded.' }
    const admins = users.filter((item) => item.email && isDesk(item) && !isDisabled(item) && roleOf(env, item) === 'admin')
    if (admins.length <= 1) return { ok: false, status: 400, error: 'Keep at least one admin.' }
  }

  const metadata: Record<string, unknown> = { ...(user.app_metadata ?? {}), journeycook_desk: true }
  if (nextRole) metadata.desk_role = nextRole
  if (wantsDisable) metadata.desk_disabled = true
  if (wantsEnable) metadata.desk_disabled = false
  if (reset) metadata.must_change_password = true

  const body: Record<string, unknown> = { app_metadata: metadata }
  if (wantsDisable) body.ban_duration = '876000h'
  if (wantsEnable) body.ban_duration = 'none'
  const password = reset ? temporaryPassword() : undefined
  if (password) body.password = password

  const patched = await patchUser(resolved.url, resolved.serviceKey, user.id, body)
  if (!patched) return { ok: false, status: 502, error: 'The login did not update.' }
  const merged: AuthUser = {
    ...user,
    ...patched,
    email: patched.email || user.email,
    app_metadata: { ...metadata, ...(patched.app_metadata ?? {}) },
    user_metadata: patched.user_metadata ?? user.user_metadata,
    banned_until: wantsEnable ? null : wantsDisable ? (patched.banned_until ?? user.banned_until ?? '9999-01-01T00:00:00Z') : patched.banned_until,
  }
  return { person: personFrom(env, merged), temporaryPassword: password }
}
