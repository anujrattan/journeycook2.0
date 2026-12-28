import { buildLeadPayload } from './buildLeadPayload'
import { visitorOrigin } from './attribution'
import { clearHeroIntake } from './heroIntake'
import type { IntakeFormData } from '../types'
import type { LeadPayload, LeadSubmitResult } from '../types/lead'

const SUBMIT_PATH = '/api/leads'

export async function postLead(payload: LeadPayload, website = ''): Promise<LeadSubmitResult> {
  try {
    const res = await fetch(SUBMIT_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        additional_data: { ...payload.additional_data, origin: visitorOrigin() },
        website,
        elapsed: Math.round(performance.now()),
      }),
    })

    const body = (await res.json().catch(() => ({}))) as {
      error?: string
      message?: string
      hint?: string
      missing?: string[]
    }

    if (!res.ok) {
      let error = body.error ?? body.message ?? `Submission failed (${res.status})`
      if (body.hint) error = `${error} ${body.hint}`
      if (body.missing?.length) {
        error = `${error} (missing: ${body.missing.join(', ')})`
      }
      return { ok: false, error }
    }

    return { ok: true }
  } catch {
    return { ok: false, error: 'Network error. Please check your connection and try again.' }
  }
}

export async function submitLead(formData: IntakeFormData): Promise<LeadSubmitResult> {
  const result = await postLead(buildLeadPayload(formData))
  if (result.ok) clearHeroIntake()
  return result
}
