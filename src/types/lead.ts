/** Payload expected by the Supabase edge function (camelCase). */
export type LeadPayload = {
  firstName: string
  lastName: string

  email?: string | null
  phone?: string | null
  message?: string | null

  service_need?: string
  whatsapp_same?: boolean
  source?: string
  client_id?: string

  company?: string | null
  company_name?: string | null
  notes?: string | null

  additional_data?: Record<string, unknown>
}

export type LeadSubmitResult =
  | { ok: true }
  | { ok: false; error: string }
