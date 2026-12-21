import { Plus, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import type { DeskContact } from '../../../shared/contacts'
import type { PartyMember, PartyRole } from '../../../shared/journey'
import { Button, EmptyState, IconButton, Input, Panel, PanelHead, Select } from './ui'

const MAX_PARTY = 30

export function TripPartyPanel({
  members,
  contacts = [],
  dirty,
  busy,
  onChange,
  onSave,
}: {
  members: PartyMember[]
  contacts?: DeskContact[]
  dirty: boolean
  busy: boolean
  onChange: (next: PartyMember[]) => void
  onSave: () => void
}) {
  const [newRole, setNewRole] = useState<PartyRole>('traveler')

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
      <PanelHead title={`Travelers (${members.length})`} hint="Anyone added with an email sees this trip live on /dashboard.">
        <div className="flex flex-wrap items-center gap-2">
          {availableContacts.length > 0 && members.length < MAX_PARTY ? (
            <Select
              aria-label="Add traveler from contacts"
              value=""
              onChange={(event) => addFromContact(event.target.value)}
              className="w-auto! min-h-9! max-w-[14rem]"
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
          <Select aria-label="Default role for new traveler" value={newRole} onChange={(event) => setNewRole(event.target.value as PartyRole)} className="w-auto! min-h-9!">
            <option value="traveler">Traveler</option>
            <option value="organizer">Organizer</option>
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
            <li key={member.id} className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_minmax(0,0.9fr)_7.5rem_minmax(0,0.8fr)_minmax(0,0.8fr)_auto] lg:items-center">
              <Input
                aria-label={`Traveler ${index + 1} name`}
                placeholder="Full name"
                maxLength={120}
                value={member.name}
                onChange={(event) => patchMember(member.id, { name: event.target.value })}
              />
              <Input
                aria-label={`Traveler ${index + 1} email`}
                type="email"
                placeholder="Email (optional)"
                maxLength={180}
                value={member.email ?? ''}
                onChange={(event) => patchMember(member.id, { email: event.target.value || null })}
              />
              <Input
                aria-label={`Traveler ${index + 1} phone`}
                type="tel"
                placeholder="Phone"
                maxLength={40}
                value={member.phone ?? ''}
                onChange={(event) => patchMember(member.id, { phone: event.target.value || null })}
              />
              <Select
                aria-label={`Traveler ${index + 1} role`}
                value={member.role}
                onChange={(event) => patchMember(member.id, { role: event.target.value === 'organizer' ? 'organizer' : 'traveler' })}
              >
                <option value="traveler">Traveler</option>
                <option value="organizer">Organizer</option>
              </Select>
              <Input
                aria-label={`Traveler ${index + 1} meal preference`}
                placeholder="Meal"
                maxLength={80}
                value={member.meal ?? ''}
                onChange={(event) => patchMember(member.id, { meal: event.target.value || null })}
              />
              <Input
                aria-label={`Traveler ${index + 1} room`}
                placeholder="Room"
                maxLength={80}
                value={member.room ?? ''}
                onChange={(event) => patchMember(member.id, { room: event.target.value || null })}
              />
              <IconButton label={`Remove traveler ${index + 1}`} className="justify-self-end hover:text-crm-bad!" onClick={() => removeMember(member.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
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
