import type { TravelerTrip } from '../../shared/journey'

export class TravelerSignedOut extends Error {
  constructor() {
    super('Sign in to see your trips.')
    this.name = 'TravelerSignedOut'
  }
}

async function read(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

function message(body: Record<string, unknown>, fallback: string): string {
  return typeof body.error === 'string' && body.error ? body.error : fallback
}

export async function travelerSession(): Promise<string | null> {
  const response = await fetch('/api/traveler/session')
  if (response.status === 401) return null
  const body = await read(response)
  if (!response.ok || typeof body.email !== 'string') throw new Error(message(body, 'Your trips could not be opened.'))
  return body.email
}

export async function requestTripLink(email: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  const body = await read(response)
  if (!response.ok) throw new Error(message(body, 'The link could not be sent.'))
  return typeof body.message === 'string' ? body.message : 'If that email has a trip with us, the link is on its way.'
}

export async function openTripLink(token: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  const body = await read(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || typeof body.email !== 'string') throw new Error(message(body, 'That link has expired. Ask for another.'))
  return body.email
}

export async function travelerSignOut(): Promise<void> {
  await fetch('/api/traveler/session', { method: 'DELETE' })
}

export async function loadTrips(): Promise<TravelerTrip[]> {
  const response = await fetch('/api/traveler/trips')
  const body = await read(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !Array.isArray(body.trips)) throw new Error(message(body, 'Your trips could not be loaded.'))
  return body.trips as TravelerTrip[]
}

export async function actOnTrip(id: string, action: string, note?: string): Promise<TravelerTrip> {
  const response = await fetch('/api/traveler/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, note: note ?? '' }),
  })
  const body = await read(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !body.trip || typeof body.trip !== 'object') throw new Error(message(body, 'That did not save.'))
  return body.trip as TravelerTrip
}
