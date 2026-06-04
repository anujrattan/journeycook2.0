import { buildLeadPayload } from './buildLeadPayload'
import { clearHeroIntake } from './heroIntake'
import type { IntakeFormData } from '../types'
import type { LeadSubmitResult } from '../types/lead'

const SUBMIT_PATH = '/api/leads'

export async function submitLead(formData: IntakeFormData): Promise<LeadSubmitResult> {
  const payload = buildLeadPayload(formData)

  try {
    const res = await fetch(SUBMIT_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })

    const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string }

    if (!res.ok) {
      return {
        ok: false,
        error: body.error ?? body.message ?? `Submission failed (${res.status})`,
      }
    }

    clearHeroIntake()
    return { ok: true }
  } catch {
    return { ok: false, error: 'Network error. Please check your connection and try again.' }
  }
}
