import { useEffect, useSyncExternalStore } from 'react'
import type { TravelerTrip } from '../../shared/journey'
import {
  CUSTOMER_DOC_KINDS,
  type CustomerDocKind,
  type CustomerDocument,
  type RecentItem,
  type SavedCompanion,
  type SavedItem,
  type TravelerEnquiry,
  type TravelerProfile,
} from '../../shared/travelerAccount'

export { CUSTOMER_DOC_KINDS }
export type { CustomerDocKind, CustomerDocument, RecentItem, SavedCompanion, SavedItem, TravelerEnquiry, TravelerProfile }

export class TravelerSignedOut extends Error {
  constructor() {
    super('Sign in to continue.')
    this.name = 'TravelerSignedOut'
  }
}

export class TravelerAuthError extends Error {
  code?: string
  constructor(message: string, code?: string) {
    super(message)
    this.name = 'TravelerAuthError'
    this.code = code
  }
}

export type TravelerAccountState = {
  ready: boolean
  email: string | null
  profile: TravelerProfile | null
  saved: SavedItem[]
  recent: RecentItem[]
  companions: SavedCompanion[]
  documents: CustomerDocument[]
}

let state: TravelerAccountState = {
  ready: false,
  email: null,
  profile: null,
  saved: [],
  recent: [],
  companions: [],
  documents: [],
}
let initPromise: Promise<unknown> | null = null
const listeners = new Set<() => void>()

function emit(next: TravelerAccountState) {
  state = next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  try {
    return (await response.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

function applyAccountPayload(body: Record<string, unknown>) {
  const email = typeof body.email === 'string' ? body.email : null
  const profile = (body.profile as TravelerProfile | null | undefined) ?? null
  const saved = Array.isArray(body.saved) ? (body.saved as SavedItem[]) : []
  const recent = Array.isArray(body.recent) ? (body.recent as RecentItem[]) : []
  const companions = Array.isArray(body.companions) ? (body.companions as SavedCompanion[]) : []
  const documents = Array.isArray(body.documents) ? (body.documents as CustomerDocument[]) : []
  emit({ ready: true, email, profile, saved, recent, companions, documents })
  return { email, profile, saved, recent, companions, documents }
}

export function clearTravelerState() {
  emit({ ready: true, email: null, profile: null, saved: [], recent: [], companions: [], documents: [] })
}

export async function refreshTravelerSession(): Promise<TravelerAccountState> {
  try {
    const response = await fetch('/api/traveler/session')
    if (!response.ok) {
      clearTravelerState()
      return state
    }
    const body = await readJson(response)
    applyAccountPayload(body)
    return state
  } catch {
    clearTravelerState()
    return state
  }
}

export function useTravelerAuth(): TravelerAccountState {
  useEffect(() => {
    if (!state.ready && !initPromise) {
      initPromise = refreshTravelerSession().finally(() => {
        initPromise = null
      })
    }
  }, [])
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export async function travelerSession(): Promise<string> {
  const response = await fetch('/api/traveler/session')
  const body = await readJson(response)
  if (!response.ok || typeof body.email !== 'string') throw new TravelerSignedOut()
  applyAccountPayload(body)
  return body.email
}

export async function openTripLink(token: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }),
  })
  const body = await readJson(response)
  if (!response.ok || typeof body.email !== 'string') {
    throw new TravelerAuthError(
      typeof body.error === 'string' ? body.error : 'That link has expired. Sign in or ask for another.',
    )
  }
  applyAccountPayload(body)
  return body.email
}

export async function signInTraveler(email: string, password: string): Promise<TravelerAccountState> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'login', email, password }),
  })
  const body = await readJson(response)
  if (!response.ok || typeof body.email !== 'string') {
    throw new TravelerAuthError(
      typeof body.error === 'string' ? body.error : 'Those details do not match.',
      typeof body.code === 'string' ? body.code : undefined,
    )
  }
  applyAccountPayload(body)
  return state
}

export async function signUpTraveler(
  name: string,
  email: string,
  password: string,
): Promise<{ needsVerification: boolean; message?: string; email: string }> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'signup', name, email, password }),
  })
  const body = await readJson(response)
  if (!response.ok) {
    throw new TravelerAuthError(
      typeof body.error === 'string' ? body.error : 'Could not create your account.',
      typeof body.code === 'string' ? body.code : undefined,
    )
  }
  const needsVerification = body.needsVerification !== false
  if (!needsVerification && typeof body.email === 'string') {
    applyAccountPayload(body)
  }
  return {
    needsVerification,
    message: typeof body.message === 'string' ? body.message : undefined,
    email: typeof body.email === 'string' ? body.email : email,
  }
}

export async function resendTravelerVerification(email: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'resend', email }),
  })
  const body = await readJson(response)
  if (!response.ok) throw new TravelerAuthError(typeof body.error === 'string' ? body.error : 'The email could not be sent. Please try again.')
  return typeof body.message === 'string' ? body.message : 'If that account needs verification, a link has been sent.'
}

export async function requestTravelerPasswordReset(email: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'reset', email }),
  })
  const body = await readJson(response)
  if (!response.ok) throw new TravelerAuthError(typeof body.error === 'string' ? body.error : 'The email could not be sent. Please try again.')
  return typeof body.message === 'string' ? body.message : 'If an account exists for that email, a reset link is on its way.'
}

/** Uses the one-time link from the reset email. Signs the traveler in. */
export async function finishPasswordReset(resetToken: string, password: string): Promise<void> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'set_password', resetToken, password }),
  })
  const body = await readJson(response)
  if (!response.ok) {
    throw new TravelerAuthError(
      typeof body.error === 'string' ? body.error : 'Your password did not change. Please try again.',
      typeof body.code === 'string' ? body.code : undefined,
    )
  }
  applyAccountPayload(body)
}

export async function changePassword(current: string, password: string): Promise<void> {
  const response = await fetch('/api/traveler/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ current, password }),
  })
  const body = await readJson(response)
  if (response.ok) return
  if (response.status === 401 && typeof body.code !== 'string' && body.error === 'Sign in to continue.') throw new TravelerSignedOut()
  throw new Error(typeof body.error === 'string' ? body.error : 'Your password did not change.')
}

export async function requestTripLink(email: string): Promise<string> {
  const response = await fetch('/api/traveler/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  })
  const body = await readJson(response)
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'The link could not be sent.')
  return typeof body.message === 'string' ? body.message : 'If that email has a trip with us, the link is on its way.'
}

export async function travelerSignOut(): Promise<void> {
  await fetch('/api/traveler/session', { method: 'DELETE' }).catch(() => undefined)
  clearTravelerState()
}

export async function loadDashboardData(): Promise<{ trips: TravelerTrip[]; enquiries: TravelerEnquiry[] }> {
  const response = await fetch('/api/traveler/trips')
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Your trips could not be loaded.')
  return {
    trips: Array.isArray(body.trips) ? (body.trips as TravelerTrip[]) : [],
    enquiries: Array.isArray(body.enquiries) ? (body.enquiries as TravelerEnquiry[]) : [],
  }
}

export async function loadTrips(): Promise<TravelerTrip[]> {
  return (await loadDashboardData()).trips
}

export async function actOnTrip(id: string, action: string, note?: string): Promise<TravelerTrip> {
  const response = await fetch('/api/traveler/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, note }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !body.trip) throw new Error(typeof body.error === 'string' ? body.error : 'That did not save.')
  return body.trip as TravelerTrip
}

export async function updateTripSelfProfile(id: string, phone: string, meal: string): Promise<TravelerTrip> {
  const response = await fetch('/api/traveler/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action: 'update_profile', phone, meal }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !body.trip) throw new Error(typeof body.error === 'string' ? body.error : 'That did not save.')
  return body.trip as TravelerTrip
}

/** Sets who is on a trip from the saved travelers. `lead` is one of `travelers`: 'self' or a saved companion id. */
export async function setTripTravelers(id: string, travelers: string[], lead: string): Promise<TravelerTrip> {
  const response = await fetch('/api/traveler/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action: 'set_travelers', travelers, lead }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !body.trip) throw new Error(typeof body.error === 'string' ? body.error : 'The travelers did not save.')
  return body.trip as TravelerTrip
}

export async function sendTravelerTripMessage(id: string, text: string): Promise<TravelerTrip> {
  const response = await fetch('/api/traveler/trips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action: 'send_message', text }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok || !body.trip) throw new Error(typeof body.error === 'string' ? body.error : 'Your message could not be sent.')
  return body.trip as TravelerTrip
}

export async function saveTravelerCompanions(companions: SavedCompanion[]): Promise<TravelerAccountState> {
  const response = await fetch('/api/traveler/companions', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ companions }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not save travelers.')
  applyAccountPayload({ ...body, email: state.email })
  return state
}

export async function uploadCustomerDocument(input: {
  file: File
  kind: CustomerDocKind
  holderId?: string
  expiresOn?: string
  note?: string
  replaceId?: string
}): Promise<CustomerDocument> {
  const form = new FormData()
  form.set('file', input.file)
  form.set('kind', input.kind)
  if (input.holderId) form.set('holderId', input.holderId)
  if (input.expiresOn !== undefined) form.set('expiresOn', input.expiresOn)
  if (input.note !== undefined) form.set('note', input.note)
  if (input.replaceId) form.set('replaceId', input.replaceId)
  const response = await fetch('/api/traveler/documents', { method: 'POST', body: form })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not upload the document.')
  applyAccountPayload({ ...body, email: state.email })
  return body.document as CustomerDocument
}

export async function updateCustomerDocument(patch: {
  id: string
  kind?: CustomerDocKind
  holderId?: string
  expiresOn?: string
  note?: string
}): Promise<CustomerDocument> {
  const response = await fetch('/api/traveler/documents', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not update the document.')
  applyAccountPayload({ ...body, email: state.email })
  return body.document as CustomerDocument
}

export async function deleteCustomerDocument(docId: string): Promise<TravelerAccountState> {
  const response = await fetch(`/api/traveler/documents?doc=${encodeURIComponent(docId)}`, { method: 'DELETE' })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not delete the document.')
  applyAccountPayload({ ...body, email: state.email })
  return state
}

export async function saveTravelerProfile(
  patch: Partial<Pick<TravelerProfile, 'name' | 'phone' | 'departureCity' | 'meal' | 'room' | 'emergencyName' | 'emergencyPhone' | 'passport'>>,
): Promise<TravelerAccountState> {
  const response = await fetch('/api/traveler/account', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Your profile did not save.')
  applyAccountPayload({ ...body, email: state.email })
  return state
}

export async function toggleSavedItem(kind: 'package' | 'destination', slug: string): Promise<boolean> {
  const response = await fetch('/api/traveler/saved', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, slug }),
  })
  const body = await readJson(response)
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(typeof body.error === 'string' ? body.error : 'Could not update saved items.')
  const saved = Array.isArray(body.saved) ? (body.saved as SavedItem[]) : state.saved
  emit({ ...state, saved })
  return body.active === true
}

export function trackRecentView(kind: 'package' | 'destination', slug: string): void {
  if (!state.email) return
  void fetch('/api/traveler/recent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind, slug }),
    keepalive: true,
  })
    .then(async (response) => {
      if (!response.ok) return
      const body = await readJson(response)
      if (Array.isArray(body.recent)) {
        emit({ ...state, recent: body.recent as RecentItem[] })
      }
    })
    .catch(() => undefined)
}
