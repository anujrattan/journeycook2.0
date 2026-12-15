import type { CrmLead, PriorityId, StageId } from '../../shared/crm'

export type DeskPatch = {
  id: string
  status: StageId | string
  notes: string | null
  followUpOn: string | null
  priority: PriorityId
  owner: string | null
}

async function readBody(response: Response): Promise<{ error?: string; missing?: string[] }> {
  try {
    return (await response.json()) as { error?: string; missing?: string[] }
  } catch {
    return {}
  }
}

function failure(body: { error?: string; missing?: string[] }, fallback: string): string {
  if (body.missing?.length) {
    return `${body.error ?? fallback} Missing ${body.missing.join(', ')} on the server.`
  }
  return body.error || fallback
}

export async function fetchLeads(): Promise<CrmLead[]> {
  const response = await fetch('/api/crm')
  const body = await readBody(response)
  if (!response.ok) throw new Error(failure(body, 'The desk could not load enquiries.'))
  const leads = (body as { leads?: CrmLead[] }).leads
  return Array.isArray(leads) ? leads : []
}

export async function saveLead(patch: DeskPatch): Promise<CrmLead> {
  const response = await fetch('/api/crm', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  const body = await readBody(response)
  if (!response.ok) throw new Error(failure(body, 'The enquiry did not save.'))
  const lead = (body as { lead?: CrmLead }).lead
  if (!lead) throw new Error('The enquiry did not save.')
  return lead
}
