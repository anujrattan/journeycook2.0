import type { CrmLead, LeadBooking } from './crm'
import { normalizeEmail } from './journey'

/** A customer the desk can book for: a name, a phone number, and an email. */
export type DeskContact = {
  email: string
  name: string
  phone: string
  company: string | null
  leadIds: string[]
  latestLeadId: string
}

export function buildContacts(leads: CrmLead[]): DeskContact[] {
  const groups = new Map<string, CrmLead[]>()
  for (const lead of leads) {
    const email = normalizeEmail(lead.email)
    const name = `${lead.firstName} ${lead.lastName}`.trim()
    if (!email.includes('@') || !name || !lead.phone?.trim()) continue
    const rows = groups.get(email) ?? []
    rows.push(lead)
    groups.set(email, rows)
  }

  return [...groups.values()]
    .map((rows) => {
      const sorted = [...rows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      const latest = sorted[0]!
      return {
        email: normalizeEmail(latest.email),
        name: `${latest.firstName} ${latest.lastName}`.trim(),
        phone: latest.phone!.trim(),
        company: sorted.find((row) => row.company)?.company ?? null,
        leadIds: sorted.map((row) => row.id),
        latestLeadId: latest.id,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function tripsFor(leads: CrmLead[], email: string): { lead: CrmLead; booking: LeadBooking }[] {
  const needle = normalizeEmail(email)
  return leads.flatMap((lead) =>
    lead.booking && normalizeEmail(lead.booking.contactEmail) === needle ? [{ lead, booking: lead.booking }] : [],
  )
}

/** The enquiry a new trip should be written on: one of theirs that does not have a trip yet. */
export function leadForNewTrip(leads: CrmLead[], email: string): CrmLead | null {
  const needle = normalizeEmail(email)
  const own = leads.filter((lead) => normalizeEmail(lead.email) === needle)
  return own.find((lead) => !lead.booking) ?? null
}
