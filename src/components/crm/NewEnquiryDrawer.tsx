import { useState, type FormEvent } from 'react'
import { FOUND_VIA, GROUP_KINDS, LEAD_TYPES, PRIORITIES, type CrmLead, type LeadType, type PriorityId } from '../../../shared/crm'
import { createLead, DeskMustChangePassword, DeskSignedOut } from '../../lib/crmClient'
import { Drawer } from './DeskModal'
import { Button, Field, Input, Notice, Select, Textarea } from './ui'

export function NewEnquiryDrawer({
  me,
  owners,
  onClose,
  onCreated,
  onLocked,
}: {
  me: string
  owners: string[]
  onClose: () => void
  onCreated: (lead: CrmLead) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [whatsappSame, setWhatsappSame] = useState(true)
  const [company, setCompany] = useState('')
  const [type, setType] = useState<LeadType>('individual')
  const [groupType, setGroupType] = useState('')
  const [foundVia, setFoundVia] = useState('')
  const [destination, setDestination] = useState('')
  const [title, setTitle] = useState('')
  const [month, setMonth] = useState('')
  const [party, setParty] = useState('')
  const [budget, setBudget] = useState('')
  const [owner, setOwner] = useState(me)
  const [followUpOn, setFollowUpOn] = useState('')
  const [priority, setPriority] = useState<PriorityId>('routine')
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!firstName.trim()) {
      setError('Enter a first name.')
      return
    }
    if (!phone.trim() && !email.trim()) {
      setError('Add a phone number or an email address.')
      return
    }
    if (!foundVia) {
      setError('Choose how they found us.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const lead = await createLead({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || null,
        email: email.trim() || null,
        whatsappSame: Boolean(phone.trim()) && whatsappSame,
        company: company.trim() || null,
        message: message.trim() || null,
        ask: 'Manual enquiry',
        notes: notes.trim() || null,
        followUpOn: followUpOn || null,
        priority,
        owner: owner.trim() || null,
        trip: {
          title: title.trim() || null,
          destination: destination.trim() || null,
          month: month.trim() || null,
          party: party.trim() || null,
          budget: budget.trim() || null,
          type,
          groupType: type === 'group' ? groupType || null : null,
          foundVia,
        },
      })
      onCreated(lead)
      onClose()
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) return onLocked('signed-out')
      if (reason instanceof DeskMustChangePassword) return onLocked('password')
      setError(reason instanceof Error ? reason.message : 'The enquiry could not be created.')
      setSaving(false)
    }
  }

  return (
    <Drawer
      title="New enquiry"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="new-enquiry-form" variant="primary" busy={saving}>
            Create enquiry
          </Button>
        </div>
      }
    >
      <form id="new-enquiry-form" onSubmit={onSubmit} className="grid gap-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="new-first">
            <Input id="new-first" data-first-field value={firstName} maxLength={80} required onChange={(event) => setFirstName(event.target.value)} />
          </Field>
          <Field label="Last name" htmlFor="new-last">
            <Input id="new-last" value={lastName} maxLength={80} onChange={(event) => setLastName(event.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Phone" htmlFor="new-phone" hint="Phone or email is required.">
            <Input id="new-phone" type="tel" value={phone} maxLength={40} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label="Email" htmlFor="new-email" hint="Needed to create a trip later.">
            <Input id="new-email" type="email" value={email} maxLength={180} onChange={(event) => setEmail(event.target.value)} />
          </Field>
        </div>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-sm font-medium text-crm-soft">
          <input type="checkbox" className="size-4 accent-crm-accent-strong" checked={whatsappSame} onChange={(event) => setWhatsappSame(event.target.checked)} />
          WhatsApp on this phone number
        </label>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Enquiry type" htmlFor="new-type" hint={LEAD_TYPES.find((item) => item.id === type)!.hint}>
            <Select id="new-type" value={type} onChange={(event) => setType(event.target.value as LeadType)}>
              {LEAD_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="How did they find us?" htmlFor="new-found">
            <Select id="new-found" value={foundVia} required onChange={(event) => setFoundVia(event.target.value)}>
              <option value="">Choose one</option>
              {FOUND_VIA.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
          </Field>
        </div>
        {type === 'group' ? (
          <Field label="Kind of group" htmlFor="new-group-kind">
            <Select id="new-group-kind" value={groupType} onChange={(event) => setGroupType(event.target.value)}>
              <option value="">Not sure yet</option>
              {GROUP_KINDS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </Select>
          </Field>
        ) : null}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Destination" htmlFor="new-destination">
            <Input id="new-destination" value={destination} maxLength={120} placeholder="e.g. Bali" onChange={(event) => setDestination(event.target.value)} />
          </Field>
          <Field label="Trip title" htmlFor="new-title">
            <Input id="new-title" value={title} maxLength={160} placeholder="Optional" onChange={(event) => setTitle(event.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Field label="Travel month" htmlFor="new-month">
            <Input id="new-month" value={month} maxLength={60} placeholder="e.g. May 2027" onChange={(event) => setMonth(event.target.value)} />
          </Field>
          <Field label="Travelers" htmlFor="new-party">
            <Input id="new-party" value={party} maxLength={60} placeholder="e.g. 2 adults" onChange={(event) => setParty(event.target.value)} />
          </Field>
          <Field label="Budget / person" htmlFor="new-budget">
            <Input id="new-budget" value={budget} maxLength={80} placeholder="Optional" onChange={(event) => setBudget(event.target.value)} />
          </Field>
        </div>
        <Field label="Company" htmlFor="new-company">
          <Input id="new-company" value={company} maxLength={120} placeholder="Optional" onChange={(event) => setCompany(event.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <Field label="Assignee" htmlFor="new-owner">
            <Select id="new-owner" value={owner} onChange={(event) => setOwner(event.target.value)}>
                  <option value="">Unassigned</option>
                  {(owner && !owners.includes(owner) ? [owner, ...owners] : owners).map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
          </Field>
          <Field label="Follow-up" htmlFor="new-follow">
            <Input id="new-follow" type="date" value={followUpOn} onChange={(event) => setFollowUpOn(event.target.value)} />
          </Field>
          <Field label="Priority" htmlFor="new-priority">
            <Select id="new-priority" value={priority} onChange={(event) => setPriority(event.target.value as PriorityId)}>
              {PRIORITIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Customer note" htmlFor="new-message">
          <Textarea id="new-message" rows={3} value={message} maxLength={4000} onChange={(event) => setMessage(event.target.value)} />
        </Field>
        <Field label="Internal notes" htmlFor="new-notes" hint="Only your team sees these.">
          <Textarea id="new-notes" rows={2} value={notes} maxLength={4000} onChange={(event) => setNotes(event.target.value)} />
        </Field>
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </form>
    </Drawer>
  )
}
