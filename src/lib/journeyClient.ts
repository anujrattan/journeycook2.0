import type { CrmLead } from '../../shared/crm'
import type { TravelerPhase, Journey } from '../../shared/journey'
import type { DayDraft, QuoteDraft } from '../../shared/itinerary'
import { DeskMustChangePassword, DeskSignedOut } from './crmClient'

export type DeskTrip = {
  lead: CrmLead
  journey: Journey
  phase: TravelerPhase
  next: string
}

export async function openTrip(input: {
  id: string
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
  let body: { error?: string; missing?: string[]; code?: string; lead?: CrmLead; journey?: Journey; phase?: TravelerPhase; next?: string } = {}
  try {
    body = (await response.json()) as typeof body
  } catch {
    body = {}
  }
  if (response.status === 401) throw new DeskSignedOut()
  if (body.code === 'must_change_password') throw new DeskMustChangePassword()
  if (!response.ok || !body.lead || !body.journey || !body.phase || !body.next) {
    if (body.missing?.length) throw new Error(`${body.error ?? fallback} Missing ${body.missing.join(', ')}.`)
    throw new Error(body.error || fallback)
  }
  return { lead: body.lead, journey: body.journey, phase: body.phase, next: body.next }
}

export async function loadTrip(id: string): Promise<DeskTrip> {
  const response = await fetch(`/api/crm/journey?id=${encodeURIComponent(id)}`)
  return readTrip(response, 'The itinerary did not load.')
}

export async function updateTrip(id: string, action: string, extra: Record<string, unknown>): Promise<DeskTrip> {
  const response = await fetch('/api/crm/journey', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, action, ...extra }),
  })
  return readTrip(response, 'The itinerary did not save.')
}

export async function saveItinerary(id: string, days: DayDraft[], send: boolean): Promise<DeskTrip> {
  return updateTrip(id, send ? 'propose' : 'save_days', { days })
}

export async function saveTripQuote(id: string, quote: QuoteDraft, publish: boolean): Promise<DeskTrip> {
  return updateTrip(id, publish ? 'publish_quote' : 'save_quote', { quote })
}

export async function dateTrip(id: string, start: string): Promise<DeskTrip> {
  return updateTrip(id, 'set_start', { start })
}

export async function uploadVoucher(id: string, kind: string, file: File): Promise<DeskTrip> {
  const body = new FormData()
  body.set('lead', id)
  body.set('kind', kind)
  body.set('file', file)
  const response = await fetch('/api/crm/journey/file', { method: 'POST', body })
  return readTrip(response, 'The file did not save.')
}
