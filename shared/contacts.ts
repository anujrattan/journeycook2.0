import type { CrmLead, LeadBooking } from './crm'
import { normalizeEmail } from './journey'
import type { PortalContact } from './travelerAccount'

/** A customer the desk can book for: from enquiries, portal sign-ups, or both. */
export type DeskContact = {
  email: string
  name: string
  phone: string
  meal: string | null
  company: string | null
  leadIds: string[]
  latestLeadId: string | null
  /** True when the customer has a registered traveler account on /login. */
  hasAccount: boolean
  verified: boolean
  isDemo: boolean
  documentCount: number
}

export function buildContacts(leads: CrmLead[], portalAccounts: PortalContact[] = []): DeskContact[] {
  const groups = new Map<string, CrmLead[]>()
  for (const lead of leads) {
    const email = normalizeEmail(lead.email)
    const name = `${lead.firstName} ${lead.lastName}`.trim()
    if (!email.includes('@') || !name) continue
    const rows = groups.get(email) ?? []
    rows.push(lead)
    groups.set(email, rows)
  }

  const accountMap = new Map<string, PortalContact>()
  for (const account of portalAccounts) {
    const email = normalizeEmail(account.email)
    if (email.includes('@')) accountMap.set(email, { ...account, email })
  }

  const allEmails = new Set<string>([...groups.keys(), ...accountMap.keys()])
  const contacts: DeskContact[] = []

  for (const email of allEmails) {
    const rows = groups.get(email) ?? []
    const account = accountMap.get(email)
    // Keep existing rule for enquiry-only contacts (require phone unless they signed up on the portal).
    if (!account && !rows.some((row) => Boolean(row.phone?.trim()))) continue

    const sorted = [...rows].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    const latest = sorted[0]
    const leadName = latest ? `${latest.firstName} ${latest.lastName}`.trim() : ''
    const leadPhone = sorted.find((row) => row.phone?.trim())?.phone?.trim() ?? ''

    // An account without a name comes with the first part of its email. The enquiry knows better.
    const accountName = account && account.name !== email.split('@')[0] ? account.name : ''

    contacts.push({
      email,
      name: accountName || leadName || account?.name || email,
      phone: account?.phone || leadPhone,
      meal: account?.meal || null,
      company: sorted.find((row) => row.company)?.company ?? null,
      leadIds: sorted.map((row) => row.id),
      latestLeadId: latest?.id ?? null,
      hasAccount: Boolean(account),
      verified: Boolean(account?.verified),
      isDemo: Boolean(account?.isDemo),
      documentCount: account?.documentCount ?? 0,
    })
  }

  return contacts.sort((a, b) => a.name.localeCompare(b.name))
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
