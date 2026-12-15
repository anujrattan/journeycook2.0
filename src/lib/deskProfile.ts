import type { DeskProfile } from '../../shared/deskAccount'
import { DeskSignedOut } from './crmClient'

export type { DeskProfile }

async function read(response: Response): Promise<{ error?: string; profile?: DeskProfile }> {
  try {
    return (await response.json()) as { error?: string; profile?: DeskProfile }
  } catch {
    return {}
  }
}

function fail(response: Response, body: { error?: string }, fallback: string): Error {
  if (response.status === 401) return new DeskSignedOut()
  return new Error(body.error || fallback)
}

export async function fetchProfile(): Promise<DeskProfile> {
  const response = await fetch('/api/crm/profile')
  const body = await read(response)
  if (!response.ok || !body.profile) throw fail(response, body, 'The profile could not load.')
  return body.profile
}

export async function saveProfile(profile: Pick<DeskProfile, 'name' | 'designation' | 'phone' | 'emergencyName' | 'emergencyPhone'>): Promise<DeskProfile> {
  const response = await fetch('/api/crm/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  })
  const body = await read(response)
  if (!response.ok || !body.profile) throw fail(response, body, 'The profile did not save.')
  return body.profile
}

export async function uploadProfilePhoto(file: File): Promise<DeskProfile> {
  const form = new FormData()
  form.set('photo', file)
  const response = await fetch('/api/crm/profile/photo', { method: 'POST', body: form })
  const body = await read(response)
  if (!response.ok || !body.profile) throw fail(response, body, 'The picture did not save.')
  return body.profile
}

export function profilePhotoSrc(profile: DeskProfile): string | null {
  if (!profile.hasPhoto) return null
  return `/api/crm/profile/photo?v=${encodeURIComponent(profile.photoVersion)}`
}
