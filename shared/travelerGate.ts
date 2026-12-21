const COOKIE = 'jc_trip'
const SESSION_SECONDS = 60 * 60 * 24 * 14
const LINK_SECONDS = 60 * 30

type TokenBody = { email: string; exp: number; purpose: 'trip' | 'link' }

export function travelerSessionCookie(email: string, secret: string, secure: boolean): Promise<string> {
  return signedCookie(email, secret, secure, SESSION_SECONDS)
}

export function clearTravelerCookie(secure: boolean): string {
  return `${COOKIE}=; Path=/api/traveler; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`
}

export async function travelerLink(email: string, secret: string): Promise<string> {
  return signToken({ email: email.trim().toLowerCase(), exp: expiry(LINK_SECONDS), purpose: 'link' }, secret)
}

export async function readTravelerLink(token: string, secret: string | undefined): Promise<string | null> {
  return readToken(token, secret, 'link')
}

export async function readTravelerSession(request: Request, secret: string | undefined): Promise<string | null> {
  if (!secret) return null
  const header = request.headers.get('Cookie') ?? ''
  const pair = header.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))
  if (!pair) return null
  return readToken(pair.slice(COOKIE.length + 1), secret, 'trip')
}

async function signedCookie(email: string, secret: string, secure: boolean, seconds: number): Promise<string> {
  const token = await signToken({ email: email.trim().toLowerCase(), exp: expiry(seconds), purpose: 'trip' }, secret)
  return `${COOKIE}=${token}; Path=/api/traveler; HttpOnly; SameSite=Lax; Max-Age=${seconds}${secure ? '; Secure' : ''}`
}

async function signToken(body: TokenBody, secret: string): Promise<string> {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify(body)))
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
  return `${payload}.${toBase64Url(signature)}`
}

async function readToken(token: string, secret: string | undefined, purpose: TokenBody['purpose']): Promise<string | null> {
  if (!secret) return null
  const dot = token.lastIndexOf('.')
  if (dot <= 0) return null
  const payload = token.slice(0, dot)
  const signature = fromBase64Url(token.slice(dot + 1))
  const raw = fromBase64Url(payload)
  if (!signature || !raw) return null
  let body: TokenBody
  try {
    const parsed = JSON.parse(new TextDecoder().decode(raw)) as Partial<TokenBody>
    if (typeof parsed.email !== 'string' || typeof parsed.exp !== 'number' || parsed.purpose !== purpose) return null
    body = { email: parsed.email.trim().toLowerCase(), exp: parsed.exp, purpose }
  } catch {
    return null
  }
  if (!body.email.includes('@') || body.exp <= Math.floor(Date.now() / 1000)) return null
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)))
  const valid = await fixedEqual(expected.buffer, signature.buffer)
  return valid ? body.email : null
}

function expiry(seconds: number): number {
  return Math.floor(Date.now() / 1000) + seconds
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/g, '')
}

function fromBase64Url(value: string): Uint8Array | null {
  try {
    const padded = value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - (value.length % 4)) % 4)
    const binary = atob(padded)
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}

async function fixedEqual(left: ArrayBufferLike, right: ArrayBufferLike): Promise<boolean> {
  const [leftHash, rightHash] = await Promise.all([
    crypto.subtle.digest('SHA-256', left as ArrayBuffer),
    crypto.subtle.digest('SHA-256', right as ArrayBuffer),
  ])
  const a = new Uint8Array(leftHash)
  const b = new Uint8Array(rightHash)
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i]! ^ b[i]!
  return diff === 0
}
