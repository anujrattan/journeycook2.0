import { CheckCircle2, FileText, Plus, Trash2, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { DeskContact } from '../../../shared/contacts'
import type { PartyMember, PartyRole } from '../../../shared/journey'
import { CUSTOMER_DOC_KINDS, GENDERS, type AccountTraveler, type CustomerDocument } from '../../../shared/travelerAccount'
import { fetchContactFile } from '../../lib/crmClient'
import { formatDay } from '../../lib/crmFormat'
import { travelReadiness } from '../../lib/travelReady'
import { Badge, Button, EmptyState, IconButton, Input, Panel, PanelHead, Select } from './ui'

const MAX_PARTY = 30

export function TripPartyPanel({
  members,
  contactEmail,
  contacts = [],
  dirty,
  busy,
  onChange,
  onSave,
}: {
  members: PartyMember[]
  /** The customer the trip is booked under. Their saved travelers and documents are offered here. */
  contactEmail?: string | null
  contacts?: DeskContact[]
  dirty: boolean
  busy: boolean
  onChange: (next: PartyMember[]) => void
  onSave: () => void
}) {
  const [newRole, setNewRole] = useState<PartyRole>('traveler')
  const [account, setAccount] = useState<{ email: string; documents: CustomerDocument[]; travelers: AccountTraveler[] } | null>(null)

  useEffect(() => {
    if (!contactEmail) return
    let gone = false
    fetchContactFile(contactEmail)
      .then((file) => {
        if (!gone) setAccount({ email: contactEmail, ...file })
      })
      .catch(() => undefined)
    return () => {
      gone = true
    }
  }, [contactEmail])

  const saved = account?.travelers ?? []
  const unpicked = saved.filter((person) => !members.some((member) => member.ref === person.ref))

  function addSaved(ref: string) {
    const person = saved.find((item) => item.ref === ref)
    if (!person) return
    onChange([
      ...members,
      {
        id: crypto.randomUUID(),
        name: person.name,
        email: person.email || null,
        phone: person.phone || null,
        role: members.length === 0 ? 'organizer' : newRole,
        meal: person.meal || null,
        room: null,
        ref: person.ref,
      },
    ])
  }

  const availableContacts = contacts.filter(
    (contact) => !members.some((member) => (member.email ?? '').trim().toLowerCase() === contact.email.toLowerCase()),
  )

  function addMember() {
    onChange([
      ...members,
      {
        id: crypto.randomUUID(),
        name: '',
        email: null,
        phone: null,
        role: newRole,
        meal: null,
        room: null,
        ref: null,
      },
    ])
  }

  function addFromContact(email: string) {
    if (!email) return
    const contact = contacts.find((item) => item.email === email)
    if (!contact) return
    onChange([
      ...members,
      {
        id: crypto.randomUUID(),
        name: contact.name,
        email: contact.email,
        phone: contact.phone || null,
        role: newRole,
        meal: contact.meal || null,
        room: null,
        ref: null,
      },
    ])
  }

  function patchMember(id: string, patch: Partial<PartyMember>) {
    onChange(members.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function removeMember(id: string) {
    onChange(members.filter((item) => item.id !== id))
  }

  return (
    <Panel aria-label="Travelers">
      <PanelHead
        title="Travelers"
        count={members.length}
        hint="Anyone with an email sees this trip on their dashboard."
      >
        <div className="flex flex-wrap items-center gap-2">
          {unpicked.length > 0 && members.length < MAX_PARTY ? (
            <Select aria-label="Add from the customer's saved travelers" value="" onChange={(event) => addSaved(event.target.value)} className="w-auto! min-h-11! sm:min-h-9! max-w-[16rem]">
              <option value="">Add from saved travelers…</option>
              {unpicked.map((person) => (
                <option key={person.ref} value={person.ref}>
                  {person.name}
                  {person.relation ? ` (${person.relation})` : ''}
                </option>
              ))}
            </Select>
          ) : null}
          {availableContacts.length > 0 && members.length < MAX_PARTY ? (
            <Select
              aria-label="Add traveler from contacts"
              value=""
              onChange={(event) => addFromContact(event.target.value)}
              className="w-auto! min-h-11! sm:min-h-9! max-w-[14rem]"
            >
              <option value="">Add from contacts…</option>
              {availableContacts.map((contact) => (
                <option key={contact.email} value={contact.email}>
                  {contact.name}
                  {contact.hasAccount ? ' (Portal)' : ''}
                </option>
              ))}
            </Select>
          ) : null}
          <Select aria-label="Default role for new traveler" value={newRole} onChange={(event) => setNewRole(event.target.value as PartyRole)} className="w-auto! min-h-11! sm:min-h-9!">
            <option value="traveler">Traveler</option>
            <option value="organizer">Lead traveler</option>
          </Select>
          <Button disabled={members.length >= MAX_PARTY} onClick={addMember}>
            <Plus className="size-4" aria-hidden />
            Add traveler
          </Button>
        </div>
      </PanelHead>
      {members.length === 0 ? (
        <EmptyState icon={<Users aria-hidden />} title="No travelers listed yet" body="Add everyone on the trip with room and meal preferences." />
      ) : (
        <ul className="divide-y divide-crm-line">
          {members.map((member, index) => (
            <li key={member.id} className="grid grid-cols-1 gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_9.5rem_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] lg:items-center">
              <Input
                quiet
                aria-label={`Traveler ${index + 1} name`}
                placeholder="Full name"
                maxLength={120}
                value={member.name}
                onChange={(event) => patchMember(member.id, { name: event.target.value })}
              />
              <Input
                quiet
                aria-label={`Traveler ${index + 1} email`}
                type="email"
                placeholder="Email (optional)"
                maxLength={180}
                value={member.email ?? ''}
                onChange={(event) => patchMember(member.id, { email: event.target.value || null })}
              />
              <Input
                quiet
                aria-label={`Traveler ${index + 1} phone`}
                type="tel"
                placeholder="Phone"
                maxLength={40}
                value={member.phone ?? ''}
                onChange={(event) => patchMember(member.id, { phone: event.target.value || null })}
              />
              <Select
                quiet
                aria-label={`Traveler ${index + 1} role`}
                value={member.role}
                onChange={(event) => patchMember(member.id, { role: event.target.value === 'organizer' ? 'organizer' : 'traveler' })}
              >
                <option value="traveler">Traveler</option>
                <option value="organizer">Lead traveler</option>
              </Select>
              <Input
                quiet
                aria-label={`Traveler ${index + 1} meal preference`}
                placeholder="Meal"
                maxLength={80}
                value={member.meal ?? ''}
                onChange={(event) => patchMember(member.id, { meal: event.target.value || null })}
              />
              <Input
                quiet
                aria-label={`Traveler ${index + 1} room`}
                placeholder="Room"
                maxLength={80}
                value={member.room ?? ''}
                onChange={(event) => patchMember(member.id, { room: event.target.value || null })}
              />
              <IconButton label={`Remove traveler ${index + 1}`} className="justify-self-end hover:text-crm-bad!" onClick={() => removeMember(member.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
              {account && member.ref ? <SavedDetails member={member} account={account} /> : null}
            </li>
          ))}
        </ul>
      )}
      {dirty ? (
        <div className="flex items-center justify-between gap-3 border-t border-crm-line px-5 py-3">
          <p className="text-[13px] text-crm-soft">Unsaved traveler changes</p>
          <Button variant="primary" busy={busy} onClick={onSave}>
            Save travelers
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}

/** Passport details and documents for a traveler who was picked from the customer's saved list. */
function SavedDetails({
  member,
  account,
}: {
  member: PartyMember
  account: { email: string; documents: CustomerDocument[]; travelers: AccountTraveler[] }
}) {
  const person = account.travelers.find((item) => item.ref === member.ref)
  if (!person) {
    return (
      <p className="text-[13px] text-crm-faint lg:col-span-full">
        {member.ref === 'self' ? 'No passport details yet. They can add them on their dashboard.' : "No longer on the customer's saved travelers."}
      </p>
    )
  }
  const passport = person.passport
  const readiness = travelReadiness(passport, account.documents, person.ref)
  const docs = account.documents.filter((doc) => (doc.holderId || 'self') === person.ref)
  const gender = GENDERS.find((item) => item.id === passport.gender)?.label
  const facts = [
    ['Passport', passport.passportNumber],
    ['Issued', [passport.passportIssuePlace, passport.passportIssueDate ? formatDay(passport.passportIssueDate, true) : ''].filter(Boolean).join(', ')],
    ['Expires', passport.passportExpiry ? formatDay(passport.passportExpiry, true) : ''],
    ['Born', passport.dob ? formatDay(passport.dob, true) : ''],
    ['Nationality', passport.nationality],
    ['Gender', gender ?? ''],
  ] as const
  return (
    <div className="rounded-xl bg-crm-sunken px-4 py-3.5 lg:col-span-full">
      <div className="flex flex-wrap items-center gap-2">
        {readiness.ready ? (
          <Badge tone="ok">
            <CheckCircle2 className="size-3" aria-hidden />
            Ready for international travel
          </Badge>
        ) : (
          <span className="rounded-lg bg-crm-warn-soft px-2.5 py-1 text-xs font-medium text-crm-warn">Missing: {readiness.missing.join(', ')}</span>
        )}
        <span className="text-[13px] text-crm-faint">{member.ref === 'self' ? 'Account holder' : person.relation || 'Saved traveler'}</span>
      </div>
      <dl className="mt-2.5 grid grid-cols-2 gap-x-5 gap-y-2 text-[13px] sm:grid-cols-3 lg:grid-cols-6">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-crm-faint">{label}</dt>
            <dd className={value ? 'truncate font-medium text-crm-ink' : 'text-crm-faint'}>{value || '—'}</dd>
          </div>
        ))}
      </dl>
      {docs.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {docs.map((doc) => (
            <li key={doc.id}>
              <a
                href={`/api/crm/contact-file?email=${encodeURIComponent(account.email)}&doc=${encodeURIComponent(doc.id)}`}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-crm-panel px-3 text-xs font-medium text-crm-ink shadow-crm-card transition-colors hover:text-crm-accent-strong"
              >
                <FileText className="size-3.5 text-crm-soft" aria-hidden />
                {CUSTOMER_DOC_KINDS.find((item) => item.id === doc.kind)?.label ?? doc.name}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
