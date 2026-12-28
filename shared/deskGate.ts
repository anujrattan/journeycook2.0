/**
 * Desk sign-in. CRM_SESSION_SECRET signs the cookie. CRM_EMAIL and CRM_PASSWORD
 * belong to the admin. Other people are created in Supabase from the desk.
 * The browser never receives those secrets. A customer Google session does not satisfy this.
 */

const COOKIE = 'jc_desk'
const MAX_AGE_SECONDS = 60 * 60 * 12

type Env = Record<string, string | undefined>

export function readEnv(env: Env, name: string): string | undefined {
  const key = Object.keys(env).find((candidate) => candidate.toUpperCase() === name)
  const value = key ? env[key] : undefined
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

export function deskSecrets(env: Env): { email: string; password: string; sessionSecret: string } | { missing: string[] } {
  const email = readEnv(env, 'CRM_EMAIL')
  const password = readEnv(env, 'CRM_PASSWORD')
  const sessionSecret = readEnv(env, 'CRM_SESSION_SECRET')
  const missing: string[] = []
  if (!email) missing.push('CRM_EMAIL')
  if (!password) missing.push('CRM_PASSWORD')
  if (!sessionSecret) missing.push('CRM_SESSION_SECRET')
  if (missing.length > 0) return { missing }
  return { email: email!, password: password!, sessionSecret: sessionSecret! }
}

async function sha256(value: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
}

async function fixedEqual(left: ArrayBufferLike, right: ArrayBufferLike): Promise<boolean> {
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', left as ArrayBuffer),
    crypto.subtle.digest('SHA-256', right as ArrayBuffer),
  ])
  const a = new Uint8Array(leftHash)
  const b = new Uint8Array(rightHash)
  const subtle = crypto.subtle as SubtleCrypto & {
    timingSafeEqual?: (x: BufferSource, y: BufferSource) => boolean
  }
  if (typeof subtle.timingSafeEqual === 'function') return subtle.timingSafeEqual(a, b)
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}

async function sameSecret(provided: string, expected: string): Promise<boolean> {
  const [providedHash, expectedHash] = await Promise.all([sha256(provided), sha256(expected)])
  return fixedEqual(providedHash, expectedHash)
}

export async function passwordMatches(
  env: Env,
  email: string,
  password: string,
): Promise<boolean | { missing: string[] }> {
  const secrets = deskSecrets(env)
  if ('missing' in secrets) return secrets
  const emailOk = await sameSecret(email.trim().toLowerCase(), secrets.email.trim().toLowerCase())
  const passwordOk = await sameSecret(password, secrets.password)
  return emailOk && passwordOk
}

function cookieFlags(secure: boolean, maxAge: number): string {
  const parts = [`Path=/api/crm`, 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAge}`]
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

async function importKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
}

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let binary = ''
  for (const byte of view) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function fromBase64Url(value: string): Uint8Array | null {
  const padded = value.replaceAll('-', '+').replaceAll('_', '/')
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
  try {
    const binary = atob(padded + pad)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes
  } catch {
    return null
  }
}

export async function sessionCookie(secret: string, email: string, secure: boolean): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS
  const body = new TextEncoder().encode(JSON.stringify({ email: email.trim().toLowerCase(), exp }))
  const payload = toBase64Url(body)
  const key = await importKey(secret)
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload))
  const token = `${payload}.${toBase64Url(signature)}`
  return `${COOKIE}=${token}; ${cookieFlags(secure, MAX_AGE_SECONDS)}`
}

export function clearSessionCookie(secure: boolean): string {
  return `${COOKIE}=; ${cookieFlags(secure, 0)}`
}

/**
 * An admin is looking at the CRM the way a team member sees it. The browser sets this cookie itself.
 * It holds that member's email, or `desk` for the role in general. Null when nobody is being viewed.
 */
export function viewedAs(request: Request): string | null {
  const part = (request.headers.get('Cookie') ?? '').split(';').map((item) => item.trim()).find((item) => item.startsWith('crm_view='))
  if (!part) return null
  try {
    return decodeURIComponent(part.slice('crm_view='.length)).trim().toLowerCase() || null
  } catch {
    return 'desk'
  }
}

export async function readDeskSession(request: Request, secret: string | undefined): Promise<string | null> {
  if (!secret) return null
  const header = request.headers.get('Cookie') ?? ''
  const pair = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))
  if (!pair) return null
  const token = pair.slice(COOKIE.length + 1)
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return null
  const payload = token.slice(0, dot)
  const signature = fromBase64Url(token.slice(dot + 1))
  const raw = payload ? fromBase64Url(payload) : null
  if (!signature || !raw) return null
  let email: string
  let exp: number
  try {
    const parsed = JSON.parse(new TextDecoder().decode(raw)) as { email?: unknown; exp?: unknown }
    if (typeof parsed.email !== 'string' || typeof parsed.exp !== 'number') return null
    email = parsed.email.trim().toLowerCase()
    exp = parsed.exp
  } catch {
    return null
  }
  if (!email || !email.includes('@') || exp <= Math.floor(Date.now() / 1000)) return null
  const key = await importKey(secret)
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
  const valid = await fixedEqual(expected.buffer, signature.buffer)
  return valid ? email : null
}

export async function hasDeskSession(request: Request, secret: string | undefined): Promise<boolean> {
  return (await readDeskSession(request, secret)) !== null
}
