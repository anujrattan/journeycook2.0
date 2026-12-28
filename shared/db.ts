/** Server access to the JourneyCook database. The service key never leaves the server. */

import { readEnv } from './deskGate'

export type Env = Record<string, string | undefined>
export type Service = { url: string; key: string }

export function service(env: Env): Service | null {
  const url = readEnv(env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  return url && key ? { url, key } : null
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const NOT_READY = 'This is not set up on the server yet.'
export const UNREACHABLE = 'The database could not be reached. Try again.'

export class DbError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'DbError'
    this.status = status
  }
}

type Query = Record<string, string>

async function call<T>(db: Service, path: string, method: string, query: Query, body?: unknown, prefer?: string): Promise<T> {
  const endpoint = new URL(`${db.url}/rest/v1/${path}`)
  for (const [key, value] of Object.entries(query)) endpoint.searchParams.set(key, value)
  const headers: Record<string, string> = { apikey: db.key, Authorization: `Bearer ${db.key}`, Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (prefer) headers.Prefer = prefer
  const response = await fetch(endpoint, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) })
  const text = await response.text()
  if (!response.ok) {
    let message = `Database error (${response.status})`
    try {
      message = (JSON.parse(text) as { message?: string }).message || message
    } catch {
      /* keep the plain message */
    }
    throw new DbError(message, response.status)
  }
  return (text ? JSON.parse(text) : null) as T
}

export function select<T>(db: Service, table: string, query: Query): Promise<T[]> {
  return call<T[]>(db, table, 'GET', { select: '*', ...query })
}

export function insert<T>(db: Service, table: string, row: unknown, query: Query = {}, prefer = 'return=representation'): Promise<T[]> {
  return call<T[]>(db, table, 'POST', query, row, prefer)
}

export function update<T>(db: Service, table: string, query: Query, patch: unknown): Promise<T[]> {
  return call<T[]>(db, table, 'PATCH', { select: '*', ...query }, patch, 'return=representation')
}

export function remove<T>(db: Service, table: string, query: Query): Promise<T[]> {
  return call<T[]>(db, table, 'DELETE', { select: '*', ...query }, undefined, 'return=representation')
}

export function rpc<T>(db: Service, name: string, args: unknown): Promise<T> {
  return call<T>(db, `rpc/${name}`, 'POST', {}, args)
}

/** Every row of a table, a page at a time. */
export async function selectAll<T>(db: Service, table: string, query: Query, pages = 10): Promise<T[]> {
  const all: T[] = []
  for (let page = 0; page < pages; page++) {
    const rows = await select<T>(db, table, { ...query, limit: '500', offset: String(page * 500) })
    all.push(...rows)
    if (rows.length < 500) break
  }
  return all
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null
  } catch {
    return null
  }
}
