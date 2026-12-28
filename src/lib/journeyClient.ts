import type { CrmLead } from '../../shared/crm'
import type { DayDraft, QuoteDraft } from '../../shared/itinerary'
import type { Journey, JourneyPayment, PartyMember, TravelerPhase, TripStatus } from '../../shared/journey'
import { DeskConflict, DeskMustChangePassword, DeskSignedOut } from './crmClient'

export type DeskTrip = {
  lead: CrmLead
  journey: Journey
  phase: TravelerPhase
  next: string
  mailSent?: boolean
  mailError?: string
}

export async function openTrip(input: {
  id?: string
  contactEmail: string
  title: string
  destination: string | null
}): Promise<CrmLead> {
  const response = await fetch('/api/crm/journey', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
  let body: { error?: string; missing?: string[]; code?: string; lead?: CrmLead } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    body = {}
  }
  if (response.status === 401) throw new DeskSignedOut()
  if (body.code === 'must_change_password') throw new DeskMustChangePassword()
  if (!response.ok || !body.lead) {
    if (body.missing?.length) throw new Error(`${body.error ?? 'The trip did not open.'} Missing ${body.missing.join(', ')}.`)
    throw new Error(body.error || 'The trip did not open.')
  }
  return body.lead
}

async function readTrip(response: Response, fallback: string): Promise<DeskTrip> {
  let body: {
    error?: string
    missing?: string[]
    code?: string
    lead?: CrmLead
    journey?: Journey
    phase?: TravelerPhase
    next?: string
    mailSent?: boolean
    mailError?: string
  } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    body = {}
  }
  if (response.status === 401) throw new DeskSignedOut()
  if (body.code === 'must_change_password') throw new DeskMustChangePassword()
  if (response.status === 409 && body.code === 'conflict') {
    throw new DeskConflict(body.error || 'Someone else updated this trip. Refresh to load the latest version.')
  }
  if (!response.ok || !body.lead || !body.journey || !body.phase || !body.next) {
    if (body.missing?.length) throw new Error(`${body.error ?? fallback} Missing ${body.missing.join(', ')}.`)
    throw new Error(body.error || fallback)
  }
  return {
    lead: body.lead,
    journey: body.journey,
    phase: body.phase,
    next: body.next,
    mailSent: body.mailSent,
    mailError: body.mailError,
  }
}

export async function loadTrip(id: string): Promise<DeskTrip> {
  const response = await fetch(`/api/crm/journey?id=${encodeURIComponent(id)}`)
  return readTrip(response, 'The itinerary did not load.')
}

export async function updateTrip(
  id: string,
  action: string,
  extra: Record<string, unknown>,
  expectedUpdatedAt?: string,
): Promise<DeskTrip> {
  const response = await fetch('/api/crm/journey', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, expectedUpdatedAt, ...extra }),
  })
  return readTrip(response, 'The itinerary did not save.')
}

export async function saveItinerary(id: string, days: DayDraft[], send: boolean, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, send ? 'propose' : 'save_days', { days }, expectedUpdatedAt)
}

export async function saveTripQuote(id: string, quote: QuoteDraft, publish: boolean, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, publish ? 'publish_quote' : 'save_quote', { quote }, expectedUpdatedAt)
}

export async function dateTrip(id: string, start: string, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, 'set_start', { start }, expectedUpdatedAt)
}

export async function reviseTripItinerary(id: string, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, 'revise_plan', {}, expectedUpdatedAt)
}

export async function reviseTripQuote(id: string, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, 'revise_quote', {}, expectedUpdatedAt)
}

export async function updateTripMeta(
  id: string,
  patch: { status?: TripStatus; title?: string; destination?: string | null },
  expectedUpdatedAt?: string,
): Promise<DeskTrip> {
  return updateTrip(id, 'update_trip', patch, expectedUpdatedAt)
}

export async function saveTripParty(id: string, party: PartyMember[], expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, 'save_party', { party }, expectedUpdatedAt)
}

export async function saveTripPayments(
  id: string,
  input: { total: number | null; paid: number | null; payments: JourneyPayment[] },
  expectedUpdatedAt?: string,
): Promise<DeskTrip> {
  return updateTrip(id, 'save_payments', input, expectedUpdatedAt)
}

export async function sendDeskTripMessage(id: string, text: string, expectedUpdatedAt?: string): Promise<DeskTrip> {
  return updateTrip(id, 'send_message', { text }, expectedUpdatedAt)
}

export async function createTripPortalLink(id: string): Promise<{ url: string; email: string; expiresInMinutes: number }> {
  const response = await fetch('/api/crm/journey/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  })
  let body: { error?: string; code?: string; url?: string; email?: string; expiresInMinutes?: number } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    body = {}
  }
  if (response.status === 401) throw new DeskSignedOut()
  if (body.code === 'must_change_password') throw new DeskMustChangePassword()
  if (!response.ok || !body.url || !body.email) {
    throw new Error(body.error || 'The link could not be created.')
  }
  return { url: body.url, email: body.email, expiresInMinutes: body.expiresInMinutes ?? 30 }
}

export async function uploadVoucher(id: string, kind: string, file: File, shared: boolean, email: { send: boolean; also: number }): Promise<DeskTrip> {
  const body = new FormData()
  body.set('lead', id)
  body.set('kind', kind)
  body.set('shared', String(shared))
  body.set('quiet', String(!email.send))
  body.set('also', String(email.also))
  body.set('file', file)
  const response = await fetch('/api/crm/journey/file', { method: 'POST', body })
  return readTrip(response, 'The file did not save.')
}

export async function toggleDocumentShare(leadId: string, docId: string, shared: boolean): Promise<DeskTrip> {
  const response = await fetch('/api/crm/journey/file', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lead: leadId, doc: docId, shared }),
  })
  return readTrip(response, 'The sharing setting did not save.')
}

/** Why a document is kept back. Only the team sees it. */
export async function saveDocumentNote(leadId: string, docId: string, note: string): Promise<DeskTrip> {
  const response = await fetch('/api/crm/journey/file', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lead: leadId, doc: docId, note }),
  })
  return readTrip(response, 'The reason did not save.')
}

export async function deleteDocument(leadId: string, docId: string): Promise<DeskTrip> {
  const params = new URLSearchParams({ lead: leadId, doc: docId })
  const response = await fetch(`/api/crm/journey/file?${params.toString()}`, { method: 'DELETE' })
  return readTrip(response, 'The file could not be removed.')
}
