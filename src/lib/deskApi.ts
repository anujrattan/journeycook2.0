import { DeskConflict, DeskMustChangePassword, DeskSignedOut } from './crmClient'

/** One request to the CRM server. Sign-in problems and edit conflicts come back as their own errors. */
export async function deskApi<T>(path: string, fallback: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string }
  if (response.ok) return data as T
  if (response.status === 401) throw new DeskSignedOut()
  if (data.code === 'must_change_password') throw new DeskMustChangePassword()
  if (response.status === 409 && data.code === 'conflict') throw new DeskConflict(data.error || fallback)
  throw new Error(data.error || fallback)
}
