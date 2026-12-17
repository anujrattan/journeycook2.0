import { useState } from 'react'
import type { CrmLead } from '../../../shared/crm'
import { buildContacts, leadForNewTrip, tripsFor, type DeskContact } from '../../../shared/contacts'
import { TRIP_STATUSES } from '../../../shared/journey'
import { DeskMustChangePassword, DeskSignedOut } from '../../lib/crmClient'
import { openTrip } from '../../lib/journeyClient'
import { DeskModal } from './DeskModal'

const panel =
  'rounded-[1.75rem] bg-white shadow-[0_16px_40px_rgba(11,20,38,0.07)] ring-1 ring-primary/[0.05]'

const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40'

function statusLabel(status: string): string {
  return TRIP_STATUSES.find((item) => item.id === status)?.label ?? status
}

export function ContactsDesk({
  leads,
  query,
  selectedEmail,
  onSelect,
  onOpenEnquiry,
  onLead,
  onLocked,
}: {
  leads: CrmLead[]
  query: string
  selectedEmail: string
  onSelect: (email: string) => void
  onOpenEnquiry: (id: string) => void
  onLead: (lead: CrmLead) => void
  onLocked?: (kind: 'signed-out' | 'password') => void
}) {
  const contacts = buildContacts(leads)
  const needle = query.trim().toLowerCase()
  const visible = contacts.filter((contact) => {
    if (!needle) return true
    return `${contact.name} ${contact.email} ${contact.phone} ${contact.company ?? ''}`.toLowerCase().includes(needle)
  })
  const selected = contacts.find((contact) => contact.email === selectedEmail.toLowerCase()) ?? null

  return (
    <div className="mt-8">
      <section>
        {visible.length === 0 ? (
          <div className={`${panel} px-8 py-12`}>
            <h2 className="font-display text-4xl text-primary">{needle ? 'Nothing in this view' : 'No contacts yet'}</h2>
            <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">
              A contact is someone who left a name, a phone number, and an email. Enquiries that are missing one of those stay in the queue.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3">
            {visible.map((contact) => {
              const trips = tripsFor(leads, contact.email)
              const pressed = contact.email === selected?.email
              return (
                <li key={contact.email}>
                  <button
                    type="button"
                    onClick={() => onSelect(contact.email)}
                    className={`grid w-full cursor-pointer gap-1 rounded-[1.25rem] border px-5 py-4 text-left transition-colors duration-200 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_8rem_5rem] md:items-center md:gap-3 ${
                      pressed
                        ? 'border-navy/30 bg-white shadow-[0_16px_40px_rgba(11,20,38,0.08)] ring-1 ring-navy/20'
                        : 'border-primary/[0.06] bg-white shadow-[0_2px_6px_rgba(11,20,38,0.03)] hover:border-primary/20'
                    }`}
                  >
                    <span className="block truncate text-[15px] font-semibold text-primary">{contact.name}</span>
                    <span className="block truncate text-sm text-secondary">{contact.email}</span>
                    <span className="text-sm text-secondary">{contact.phone}</span>
                    <span className="text-sm text-secondary">{trips.length === 1 ? '1 trip' : `${trips.length} trips`}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      {selected ? (
        <DeskModal title={selected.name} onClose={() => onSelect('')}>
          <ContactDetail
            contact={selected}
            leads={leads}
            onOpenEnquiry={onOpenEnquiry}
            onLead={onLead}
            onLocked={onLocked}
          />
        </DeskModal>
      ) : null}
    </div>
  )
}

function ContactDetail({
  contact,
  leads,
  onOpenEnquiry,
  onLead,
  onLocked,
}: {
  contact: DeskContact
  leads: CrmLead[]
  onOpenEnquiry: (id: string) => void
  onLead: (lead: CrmLead) => void
  onLocked?: (kind: 'signed-out' | 'password') => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const trips = tripsFor(leads, contact.email)
  const enquiries = leads.filter((lead) => (lead.email ?? '').trim().toLowerCase() === contact.email)
  const target = leadForNewTrip(leads, contact.email)

  async function createTrip() {
    if (!target) return
    setPending(true)
    setError(null)
    try {
      const lead = await openTrip({
        id: target.id,
        contactEmail: contact.email,
        title: target.trip.title || `${contact.name}'s trip`,
        destination: target.trip.destination,
      })
      onLead(lead)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) {
        onLocked?.('signed-out')
        return
      }
      if (reason instanceof DeskMustChangePassword) {
        onLocked?.('password')
        return
      }
      setError(reason instanceof Error ? reason.message : 'The trip did not open.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={`${panel} p-7`}>
      <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Contact</p>
      <h2 className="mt-3 font-display text-4xl leading-none text-primary">{contact.name}</h2>
      {contact.company ? <p className="mt-2 text-sm text-secondary">{contact.company}</p> : null}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        <a className="text-navy" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
        <a className="text-navy" href={`tel:${contact.phone}`}>
          {contact.phone}
        </a>
      </div>

      <div className="mt-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Trips</p>
        {trips.length === 0 ? (
          <p className="mt-3 text-sm leading-relaxed text-secondary">No trip for {contact.name} yet.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {trips.map(({ lead, booking }) => (
              <li key={lead.id} className="rounded-2xl border border-primary/[0.06] px-4 py-3">
                <p className="font-semibold text-primary">{booking.title}</p>
                <p className="mt-1 text-sm text-secondary">
                  {statusLabel(booking.status)}
                  {booking.destination ? ` · ${booking.destination}` : ''}
                </p>
                {lead.desk.owner ? <p className="mt-1 text-sm text-secondary">Assignee {lead.desk.owner}</p> : null}
              </li>
            ))}
          </ul>
        )}
        <button type="button" disabled={pending || !target} onClick={() => void createTrip()} className={`${cta} mt-4`}>
          {pending ? 'Opening…' : 'Create a trip'}
        </button>
        {!target ? (
          <p className="mt-3 text-sm text-secondary">Every enquiry for this contact already has a trip.</p>
        ) : (
          <p className="mt-3 text-sm text-secondary">The trip is opened for {contact.name}.</p>
        )}
        {error ? <p className="mt-3 text-sm text-accent-dark">{error}</p> : null}
      </div>

      <div className="mt-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Enquiries</p>
        <ul className="mt-3 grid gap-2">
          {enquiries.map((lead) => (
            <li key={lead.id}>
              <button type="button" onClick={() => onOpenEnquiry(lead.id)} className="text-left text-sm text-navy">
                {lead.trip.title || lead.trip.ask || 'Enquiry'} · {lead.status}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
