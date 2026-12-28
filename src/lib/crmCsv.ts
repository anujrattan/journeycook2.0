import type { DeskContact } from '../../shared/contacts'
import { tripsFor } from '../../shared/contacts'
import { LEAD_TYPES, leadCode, leadType, type CrmLead } from '../../shared/crm'
import { fullName, sourceLabel, tripName } from './crmFormat'

/** Neutralize spreadsheet formula injection and RFC-4180 quote a single CSV cell. */
function cell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  if (/[",\r\n]/.test(safe)) return `"${safe.replaceAll('"', '""')}"`
  return safe
}

function triggerDownload(csv: string, filename: string) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadLeadsCsv(leads: CrmLead[], filename: string) {
  const header = [
    'Number',
    'Name',
    'Email',
    'Phone',
    'Company',
    'Type',
    'Stage',
    'Priority',
    'Assignee',
    'Trip',
    'Destination',
    'Travel month',
    'Travelers',
    'Budget per person',
    'Follow-up',
    'Quote amount',
    'Supplier cost',
    'Total',
    'Paid',
    'Balance',
    'Departure',
    'Outcome reason',
    'Created',
    'Source',
    'Campaign',
  ]
  // Agents do not get totals or payments, so those columns are left out of their file.
  const finance = leads.some((lead) => lead.booking?.finance)
  const money = new Set(['Total', 'Paid', 'Balance'])
  const keep = header.map((name) => finance || !money.has(name))
  const rows = leads.map((lead) => {
    const b = lead.booking
    const total = b?.total ?? b?.quoteAmount ?? null
    const paid = b?.paid ?? null
    const balance = total !== null ? total - (paid ?? 0) : null
    return [
      leadCode(lead),
      fullName(lead),
      lead.email,
      lead.phone,
      lead.company,
      LEAD_TYPES.find((type) => type.id === leadType(lead))!.label,
      lead.status,
      lead.desk.priority,
      lead.desk.owner,
      tripName(lead),
      b?.destination ?? lead.trip.destination,
      lead.trip.month,
      lead.trip.party,
      lead.trip.budget,
      lead.desk.followUpOn,
      b?.quoteAmount,
      b?.dmcAmount,
      total,
      paid,
      balance,
      b?.start,
      lead.desk.outcomeReason,
      lead.createdAt.slice(0, 10),
      sourceLabel(lead),
      lead.origin?.campaign,
    ]
  })
  const csv = [header, ...rows].map((row) => row.filter((_, index) => keep[index]).map(cell).join(',')).join('\r\n')
  triggerDownload(csv, filename)
}

/** Any table, such as invoices or payments. */
export function downloadTable(rows: (string | number | null | undefined)[][], filename: string) {
  triggerDownload(rows.map((row) => row.map(cell).join(',')).join('\r\n'), filename)
}

export function downloadContactsCsv(contacts: DeskContact[], leads: CrmLead[], filename: string) {
  const header = ['Name', 'Company', 'Email', 'Phone', 'Enquiries', 'Trips']
  const rows = contacts.map((contact) => [
    contact.name,
    contact.company,
    contact.email,
    contact.phone,
    contact.leadIds.length,
    tripsFor(leads, contact.email).length,
  ])
  const csv = [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
  triggerDownload(csv, filename)
}
