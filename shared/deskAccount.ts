/**
 * Desk passwords live in Supabase Auth after the first sign-in.
 * CRM_EMAIL and CRM_PASSWORD remain the first password, and the reset if that
 * password is changed in the Cloudflare dashboard.
 */

import { passwordMatches, readEnv } from './deskGate'

type Env = Record<string, string | undefined>

type AuthUser = {
  id: string
  email?: string
  app_metadata?: Record<string, unknown>
  user_metadata?: Record<string, unknown>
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

export type DeskResult =
  | { ok: true }
  | { ok: false; status: number; error: string; missing?: string[] }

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

async function findByEmail(url: string, serviceKey: string, email: string): Promise<AuthUser | null> {
  const target = normalize(email)
  for (let page = 1; page <= 10; page++) {
    const endpoint = new URL(`${url}/auth/v1/admin/users`)
    endpoint.searchParams.set('page', String(page))
    endpoint.searchParams.set('per_page', '200')
    const response = await fetch(endpoint, { headers: authHeaders(serviceKey) })
    if (!response.ok) return null
    const body = (await response.json()) as { users?: AuthUser[] } | AuthUser[]
    const users = Array.isArray(body) ? body : body.users ?? []
    const found = users.find((user) => user.email && normalize(user.email) === target)
    if (found) return found
    if (users.length < 200) return null
  }
  return null
}

async function createDeskUser(url: string, serviceKey: string, email: string, password: string): Promise<boolean> {
  const response = await fetch(`${url}/auth/v1/admin/users`, {
    method: 'POST',
    headers: authHeaders(serviceKey),
    body: JSON.stringify({
      email: normalize(email),
      password,
      email_confirm: true,
      app_metadata: { journeycook_desk: true },
    }),
  })
  return response.ok
}

async function updatePassword(url: string, serviceKey: string, id: string, password: string): Promise<boolean> {
  const response = await fetch(`${url}/auth/v1/admin/users/${id}`, {
    method: 'PUT',
    headers: authHeaders(serviceKey),
    body: JSON.stringify({ password }),
  })
  return response.ok
}

async function dashboardMatch(env: Env, email: string, password: string): Promise<boolean> {
  const matched = await passwordMatches(env, email, password)
  return matched === true
}

export async function loginDesk(env: Env, email: string, password: string): Promise<DeskResult> {
  const resolved = config(env)
  if ('missing' in resolved) {
    return { ok: false, status: 503, error: 'The desk sign-in is not configured yet.', missing: resolved.missing }
  }

  const grant = await passwordGrant(resolved.url, resolved.anonKey, normalize(email), password)
  if (grant?.user && isDesk(grant.user)) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    return { ok: true }
  }
  if (grant?.user) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    return { ok: false, status: 401, error: 'Those details do not match.' }
  }

  if (!(await dashboardMatch(env, email, password))) {
    return { ok: false, status: 401, error: 'Those details do not match.' }
  }

  const existing = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (existing) return { ok: false, status: 401, error: 'Those details do not match.' }

  const created = await createDeskUser(resolved.url, resolved.serviceKey, email, password)
  if (!created) return { ok: false, status: 502, error: 'The desk account could not be saved.' }
  return { ok: true }
}

function clip(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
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

export async function loadDeskProfile(env: Env, email: string): Promise<{ profile: DeskProfile; userId: string } | DeskResult> {
  const resolved = config(env)
  if ('missing' in resolved) return { ok: false, status: 503, error: 'The desk profile is not available yet.', missing: resolved.missing }
  const found = await findByEmail(resolved.url, resolved.serviceKey, email)
  if (!found || !isDesk(found)) return { ok: false, status: 404, error: 'The desk profile is not available yet.' }
  const user = (await userById(resolved.url, resolved.serviceKey, found.id)) ?? found
  return { profile: profileFrom(user, normalize(email)), userId: found.id }
}

export async function saveDeskProfile(
  env: Env,
  email: string,
  input: Omit<DeskProfile, 'email' | 'hasPhoto' | 'photoVersion'>,
): Promise<DeskResult> {
  const resolved = config(env)
  if ('missing' in resolved) return { ok: false, status: 503, error: 'The desk profile is not available yet.', missing: resolved.missing }
  const current = await loadDeskProfile(env, email)
  if ('ok' in current) return current
  const user = await userById(resolved.url, resolved.serviceKey, current.userId)
  const metadata = { ...(user?.user_metadata ?? {}) }
  metadata.desk_profile = {
    ...(typeof metadata.desk_profile === 'object' && metadata.desk_profile ? metadata.desk_profile : {}),
    name: clip(input.name, 80),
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
  if ('missing' in resolved) return { ok: false, status: 503, error: 'The desk profile is not available yet.', missing: resolved.missing }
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
    return { ok: false, status: 503, error: 'The desk sign-in is not configured yet.', missing: resolved.missing }
  }

  const account = normalize(email)
  const grant = await passwordGrant(resolved.url, resolved.anonKey, account, currentPassword)
  if (grant?.user && isDesk(grant.user) && grant.user.email && normalize(grant.user.email) === account) {
    await signOut(resolved.url, resolved.anonKey, grant.accessToken)
    const saved = await updatePassword(resolved.url, resolved.serviceKey, grant.user.id, newPassword)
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

  const created = await createDeskUser(resolved.url, resolved.serviceKey, account, newPassword)
  if (!created) return { ok: false, status: 502, error: 'The new password could not be saved.' }
  return { ok: true }
}
