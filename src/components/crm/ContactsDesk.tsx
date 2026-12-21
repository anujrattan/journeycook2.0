import { ChevronRight, Download, FilePlus2, Mail, MessageCircle, Phone, SearchX, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import type { CrmLead } from '../../../shared/crm'
import { buildContacts, leadForNewTrip, tripsFor, type DeskContact } from '../../../shared/contacts'
import { TRIP_STATUSES } from '../../../shared/journey'
import { CUSTOMER_DOC_KINDS } from '../../../shared/travelerAccount'
import {
  copyContactDocumentToTrip,
  DeskMustChangePassword,
  DeskSignedOut,
  fetchContactDocuments,
  type CustomerDocument,
  type PortalContact,
} from '../../lib/crmClient'
import { downloadContactsCsv } from '../../lib/crmCsv'
import { todayYmd, whatsappHref } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { openTrip } from '../../lib/journeyClient'
import { Drawer, Modal } from './DeskModal'
import { FilterBar } from './FilterBar'
import { Avatar, Badge, Button, ButtonLink, EmptyState, Field, Input, Notice, PageHead, Panel, Select, StageBadge } from './ui'

const PAGE = 50

export function ContactsDesk({
  leads,
  portalAccounts = [],
  query,
  loading,
  onQuery,
  onReload,
  onSelect,
  onOpenEnquiry,
  onOpenTrip,
  onLead,
  onLocked,
}: {
  leads: CrmLead[]
  portalAccounts?: PortalContact[]
  query: CrmQuery
  loading: boolean
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onSelect: (email: string) => void
  onOpenEnquiry: (id: string) => void
  onOpenTrip: (id: string) => void
  onLead: (lead: CrmLead) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [limit, setLimit] = useState(PAGE)
  const contacts = buildContacts(leads, portalAccounts)
  const needle = query.q.trim().toLowerCase()
  const visible = contacts.filter(
    (contact) => !needle || `${contact.name} ${contact.email} ${contact.phone} ${contact.company ?? ''}`.toLowerCase().includes(needle),
  )
  const selected = contacts.find((contact) => contact.email === query.contact.toLowerCase()) ?? null

  return (
    <>
      <PageHead title="Contacts" hint="Customers from enquiries and website portal sign-ups.">
        <FilterBar query={query} placeholder="Search name, email or phone" loading={loading} onQuery={onQuery} onReload={onReload} />
        {visible.length > 0 ? (
          <Button onClick={() => downloadContactsCsv(visible, leads, `contacts-${todayYmd()}.csv`)}>
            <Download className="size-4" aria-hidden />
            Export CSV
          </Button>
        ) : null}
      </PageHead>

      <Panel className="mt-6 overflow-hidden">
        {visible.length === 0 ? (
          <EmptyState
            icon={needle ? <SearchX aria-hidden /> : <Users aria-hidden />}
            title={needle ? 'No matches' : 'No contacts yet'}
            body={needle ? 'Try a different name, email or phone number.' : 'A contact is added when an enquiry has a name, phone and email. Enquiries missing one of those stay in Enquiries.'}
          >
            {needle ? <Button onClick={() => onQuery({ q: '' })}>Clear search</Button> : null}
          </EmptyState>
        ) : (
          <>
            <table className="hidden w-full table-fixed text-left text-sm md:table">
              <caption className="sr-only">Contacts</caption>
              <thead className="h-10 border-b border-crm-line bg-crm-canvas text-[13px] text-crm-soft">
                <tr>
                  <th scope="col" className="w-[32%] pl-5 font-semibold">Name</th>
                  <th scope="col" className="px-3 font-semibold">Email</th>
                  <th scope="col" className="w-44 px-3 font-semibold">Phone</th>
                  <th scope="col" className="w-28 px-3 font-semibold">Enquiries</th>
                  <th scope="col" className="w-24 px-3 font-semibold">Trips</th>
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((contact) => (
                  <tr key={contact.email} onClick={() => onSelect(contact.email)} className="cursor-pointer border-b border-crm-line transition-colors duration-100 last:border-b-0 hover:bg-crm-canvas">
                    <td className="py-3 pr-3 pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar name={contact.name} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="button" className="block max-w-full cursor-pointer truncate font-semibold hover:text-crm-accent" onClick={(event) => {
                              event.stopPropagation()
                              onSelect(contact.email)
                            }}>
                              {contact.name}
                            </button>
                            {contact.hasAccount ? <Badge tone="accent">{contact.isDemo ? 'Demo' : 'Portal'}</Badge> : null}
                          </div>
                          {contact.company ? <p className="truncate text-[13px] text-crm-faint">{contact.company}</p> : null}
                        </div>
                      </div>
                    </td>
                    <td className="truncate px-3 py-3 text-crm-soft">{contact.email}</td>
                    <td className="truncate px-3 py-3 text-crm-soft">{contact.phone || '—'}</td>
                    <td className="px-3 py-3 tabular-nums">{contact.leadIds.length}</td>
                    <td className="px-3 py-3 tabular-nums">{tripsFor(leads, contact.email).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden">
              {visible.slice(0, limit).map((contact) => (
                <li key={contact.email} className="border-b border-crm-line last:border-b-0">
                  <button type="button" onClick={() => onSelect(contact.email)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left active:bg-crm-sunken">
                    <Avatar name={contact.name} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="block truncate text-[15px] font-bold">{contact.name}</span>
                        {contact.hasAccount ? <Badge tone="accent">{contact.isDemo ? 'Demo' : 'Portal'}</Badge> : null}
                      </span>
                      <span className="block truncate text-sm text-crm-soft">{contact.phone || contact.email}</span>
                    </span>
                    <ChevronRight className="size-4 text-crm-faint" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      {visible.length > 0 ? (
        <div className="mt-4 flex items-center justify-between gap-4 text-[13px] text-crm-soft">
          <p>
            Showing {Math.min(limit, visible.length)} of {visible.length}
          </p>
          {visible.length > limit ? <Button onClick={() => setLimit(limit + PAGE)}>Show more</Button> : null}
        </div>
      ) : null}

      {selected ? (
        <ContactDrawer
          key={selected.email}
          contact={selected}
          leads={leads}
          onClose={() => onSelect('')}
          onOpenEnquiry={onOpenEnquiry}
          onOpenTrip={onOpenTrip}
          onLead={onLead}
          onLocked={onLocked}
        />
      ) : null}
    </>
  )
}

function ContactDrawer({
  contact,
  leads,
  onClose,
  onOpenEnquiry,
  onOpenTrip,
  onLead,
  onLocked,
}: {
  contact: DeskContact
  leads: CrmLead[]
  onClose: () => void
  onOpenEnquiry: (id: string) => void
  onOpenTrip: (id: string) => void
  onLead: (lead: CrmLead) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [repeatOpen, setRepeatOpen] = useState(false)
  const [repeatTitle, setRepeatTitle] = useState('')
  const [repeatDestination, setRepeatDestination] = useState('')
  const [vaultDocs, setVaultDocs] = useState<CustomerDocument[] | null>(null)
  const [vaultError, setVaultError] = useState<string | null>(null)
  const [vaultNotice, setVaultNotice] = useState<string | null>(null)
  const [attachingDoc, setAttachingDoc] = useState<string | null>(null)
  const [targetTripId, setTargetTripId] = useState('')
  const trips = tripsFor(leads, contact.email)
  const enquiries = leads.filter((lead) => (lead.email ?? '').trim().toLowerCase() === contact.email)
  const target = leadForNewTrip(leads, contact.email)
  const firstWord = contact.name.split(' ')[0] || contact.name
  const whatsapp = contact.phone ? whatsappHref(contact.phone, `Hi ${firstWord}, reaching out from JourneyCook regarding your trip.`) : null
  const activeTripId = targetTripId || trips[0]?.lead.id || ''

  useEffect(() => {
    if (!contact.hasAccount) return
    let cancelled = false
    fetchContactDocuments(contact.email)
      .then((docs) => {
        if (!cancelled) setVaultDocs(docs)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof DeskSignedOut) return onLocked('signed-out')
        if (reason instanceof DeskMustChangePassword) return onLocked('password')
        setVaultError(reason instanceof Error ? reason.message : 'Saved documents could not be loaded.')
        setVaultDocs([])
      })
    return () => {
      cancelled = true
    }
  }, [contact.email, contact.hasAccount, onLocked])

  async function attachToTrip(doc: CustomerDocument) {
    if (!activeTripId) return
    setAttachingDoc(doc.id)
    setVaultError(null)
    setVaultNotice(null)
    try {
      const updatedLead = await copyContactDocumentToTrip(contact.email, doc.id, activeTripId)
      onLead(updatedLead)
      setVaultNotice(`${doc.name} attached to trip.`)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) return onLocked('signed-out')
      if (reason instanceof DeskMustChangePassword) return onLocked('password')
      setVaultError(reason instanceof Error ? reason.message : 'Could not attach that document.')
    } finally {
      setAttachingDoc(null)
    }
  }

  async function createTrip() {
    if (!target) {
      setRepeatTitle(`${contact.name}'s trip`)
      setRepeatDestination('')
      setRepeatOpen(true)
      return
    }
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
      onOpenTrip(lead.id)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) return onLocked('signed-out')
      if (reason instanceof DeskMustChangePassword) return onLocked('password')
      setError(reason instanceof Error ? reason.message : 'The trip could not be created.')
      setPending(false)
    }
  }

  async function createRepeatTrip(event: FormEvent) {
    event.preventDefault()
    if (!repeatTitle.trim()) return
    setPending(true)
    setError(null)
    try {
      const lead = await openTrip({
        contactEmail: contact.email,
        title: repeatTitle.trim(),
        destination: repeatDestination.trim() || null,
      })
      setRepeatOpen(false)
      onLead(lead)
      onOpenTrip(lead.id)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) return onLocked('signed-out')
      if (reason instanceof DeskMustChangePassword) return onLocked('password')
      setError(reason instanceof Error ? reason.message : 'The trip could not be created.')
      setPending(false)
    }
  }

  return (
    <Drawer
      title={contact.name}
      subtitle={
        contact.hasAccount || contact.company ? (
          <span className="flex flex-wrap items-center gap-2">
            {contact.company ? <span>{contact.company}</span> : null}
            {contact.hasAccount ? <Badge tone="accent">{contact.isDemo ? 'Demo portal account' : 'Portal account'}</Badge> : null}
          </span>
        ) : undefined
      }
      onClose={onClose}
    >
      <div className="flex flex-wrap gap-2">
        {whatsapp ? (
          <ButtonLink href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </ButtonLink>
        ) : null}
        {contact.phone ? (
          <ButtonLink href={`tel:${contact.phone}`}>
            <Phone className="size-4" aria-hidden />
            Call
          </ButtonLink>
        ) : null}
        <ButtonLink href={`mailto:${contact.email}`}>
          <Mail className="size-4" aria-hidden />
          Email
        </ButtonLink>
      </div>
      <p className="mt-4 text-sm break-words text-crm-soft">
        {[contact.phone, contact.email].filter(Boolean).join(' · ')}
      </p>

      <section className="mt-7 border-t border-crm-line pt-6">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-[15px] font-bold">Trips</h3>
          <Button busy={pending} onClick={() => void createTrip()}>
            Create trip
          </Button>
        </div>
        {error ? (
          <div className="mt-3">
            <Notice tone="bad">{error}</Notice>
          </div>
        ) : null}
        {trips.length === 0 ? (
          <p className="mt-3 text-sm text-crm-soft">No trips yet. Create one to build an itinerary and quote.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {trips.map(({ lead, booking }) => (
              <li key={lead.id}>
                <button type="button" onClick={() => onOpenTrip(lead.id)} className="flex w-full cursor-pointer items-center gap-3 rounded-lg border border-crm-line px-4 py-3 text-left transition-colors duration-150 hover:border-crm-control">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{booking.title}</span>
                    <span className="block truncate text-[13px] text-crm-faint">{[booking.destination, lead.desk.owner].filter(Boolean).join(' · ') || 'No destination yet'}</span>
                  </span>
                  <Badge>{TRIP_STATUSES.find((item) => item.id === booking.status)?.label ?? booking.status}</Badge>
                  <ChevronRight className="size-4 shrink-0 text-crm-faint" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {contact.hasAccount ? (
        <section className="mt-7 border-t border-crm-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[15px] font-bold">Saved documents</h3>
            <Badge>{vaultDocs ? vaultDocs.length : contact.documentCount}</Badge>
          </div>
          {vaultError ? (
            <div className="mt-3">
              <Notice tone="bad">{vaultError}</Notice>
            </div>
          ) : null}
          {vaultNotice ? (
            <div className="mt-3">
              <Notice tone="ok">{vaultNotice}</Notice>
            </div>
          ) : null}
          {vaultDocs === null ? (
            <p className="mt-3 text-sm text-crm-soft">Loading saved documents…</p>
          ) : vaultDocs.length === 0 ? (
            <p className="mt-3 text-sm text-crm-soft">No documents uploaded by this traveler yet. Files they add in /dashboard → Documents appear here.</p>
          ) : (
            <div className="mt-3 grid gap-2">
              {trips.length > 1 ? (
                <Field label="Attach documents to trip" htmlFor="vault-target-trip">
                  <Select
                    id="vault-target-trip"
                    value={activeTripId}
                    onChange={(event) => setTargetTripId(event.target.value)}
                  >
                    {trips.map(({ lead, booking }) => (
                      <option key={lead.id} value={lead.id}>
                        {booking.title}
                      </option>
                    ))}
                  </Select>
                </Field>
              ) : null}
              <ul className="grid gap-2">
                {vaultDocs.map((doc) => {
                  const label = CUSTOMER_DOC_KINDS.find((k) => k.id === doc.kind)?.label ?? doc.kind
                  return (
                    <li key={doc.id} className="grid gap-2 rounded-lg border border-crm-line px-3.5 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{label}</p>
                        <p className="truncate text-[13px] text-crm-faint">
                          {[doc.name, doc.holderName, doc.expiresOn ? `Exp ${doc.expiresOn}` : ''].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <ButtonLink href={`/api/crm/contact-file?email=${encodeURIComponent(contact.email)}&doc=${encodeURIComponent(doc.id)}`}>
                          <Download className="size-3.5" aria-hidden />
                          Download
                        </ButtonLink>
                        {activeTripId ? (
                          <Button busy={attachingDoc === doc.id} onClick={() => void attachToTrip(doc)}>
                            <FilePlus2 className="size-3.5" aria-hidden />
                            Attach to trip
                          </Button>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </section>
      ) : null}

      <section className="mt-7 border-t border-crm-line pt-6">
        <h3 className="text-[15px] font-bold">Enquiries</h3>
        {enquiries.length === 0 ? (
          <p className="mt-3 text-sm text-crm-soft">No website enquiries yet. Trips created here appear live in their /dashboard.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {enquiries.map((lead) => (
              <li key={lead.id}>
                <button type="button" onClick={() => onOpenEnquiry(lead.id)} className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-crm-line px-4 py-2 text-left text-sm font-semibold transition-colors duration-150 hover:border-crm-control">
                  <span className="truncate">{lead.trip.title || lead.trip.ask || 'General enquiry'}</span>
                  <StageBadge status={lead.status} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {repeatOpen ? (
        <Modal
          title={`New trip for ${contact.name}`}
          onClose={() => setRepeatOpen(false)}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setRepeatOpen(false)} disabled={pending}>
                Cancel
              </Button>
              <Button type="submit" form="repeat-trip-form" variant="primary" busy={pending}>
                Create trip
              </Button>
            </div>
          }
        >
          <form id="repeat-trip-form" onSubmit={createRepeatTrip} className="grid gap-4">
            <Field label="Trip title" htmlFor="repeat-trip-title">
              <Input id="repeat-trip-title" required maxLength={160} value={repeatTitle} onChange={(event) => setRepeatTitle(event.target.value)} />
            </Field>
            <Field label="Destination" htmlFor="repeat-trip-destination">
              <Input id="repeat-trip-destination" maxLength={120} placeholder="Optional" value={repeatDestination} onChange={(event) => setRepeatDestination(event.target.value)} />
            </Field>
            {error ? <Notice tone="bad">{error}</Notice> : null}
          </form>
        </Modal>
      ) : null}
    </Drawer>
  )
}
