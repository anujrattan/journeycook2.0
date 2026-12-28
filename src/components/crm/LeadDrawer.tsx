import { Archive, ArchiveRestore, Mail, MessageCircle, Pencil, Quote, Route, Trash2 } from 'lucide-react'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { FOUND_VIA, LEAD_TYPES, PRIORITIES, STAGES, archiveReason, isStage, leadCode, leadType, type CrmLead, type LeadType, type PriorityId } from '../../../shared/crm'
import type { DeskRules } from '../../../shared/settings'
import { brand } from '../../config/brand'
import { DeskConflict, DeskMustChangePassword, DeskSignedOut, saveLead } from '../../lib/crmClient'
import { openTrip } from '../../lib/journeyClient'
import { cx, dueLabel, formatStamp, fullName, shiftYmd, sourceLabel, whatsappHref } from '../../lib/crmFormat'
import { changeRecord, type RecordAction } from '../../lib/recordClient'
import { ConfirmDialog, Drawer } from './DeskModal'
import { Button, ButtonLink, Fact, Field, Highlight, Input, Select, StageBadge, Textarea, TypeTag } from './ui'

export function LeadDrawer({
  lead,
  today,
  me,
  owners,
  rules,
  admin,
  onClose,
  onLead,
  onRemoved,
  onOpenTrip,
  onLocked,
}: {
  lead: CrmLead
  today: string
  /** The signed-in person, for "Assign to me". */
  me: string
  owners: string[]
  rules: DeskRules
  admin: boolean
  onClose: () => void
  onLead: (lead: CrmLead) => void
  onRemoved: (lead: CrmLead) => void
  onOpenTrip: (id: string) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [status, setStatus] = useState(lead.status)
  const [notes, setNotes] = useState(lead.notes ?? '')
  const [followUpOn, setFollowUpOn] = useState(lead.desk.followUpOn ?? '')
  const [priority, setPriority] = useState<PriorityId>(lead.desk.priority)
  const [owner, setOwner] = useState(lead.desk.owner ?? '')
  const [outcomeReason, setOutcomeReason] = useState(lead.desk.outcomeReason ?? '')
  const [type, setType] = useState<LeadType>(leadType(lead))
  const [foundVia, setFoundVia] = useState(lead.origin?.source ?? '')
  const [details, setDetails] = useState(() => detailsOf(lead))
  const [editing, setEditing] = useState(false)
  const phoneInput = useRef<HTMLInputElement>(null)
  const emailInput = useRef<HTMLInputElement>(null)
  const [saving, setSaving] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState<(() => void) | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [moving, setMoving] = useState<RecordAction | null>(null)
  const archived = archiveReason(lead, rules) !== null

  const outcomeStage = status === 'Lost' || status === 'Cancelled'
  const typeChanged = type !== leadType(lead)
  const foundChanged = !lead.fromWebsite && foundVia !== (lead.origin?.source ?? '')
  const kept = detailsOf(lead)
  const changed = (Object.keys(kept) as (keyof LeadDetails)[]).filter((key) => details[key].trim() !== kept[key])
  const dirty =
    changed.length > 0 ||
    typeChanged ||
    foundChanged ||
    status !== lead.status ||
    (notes.trim() || null) !== lead.notes ||
    (followUpOn || null) !== lead.desk.followUpOn ||
    priority !== lead.desk.priority ||
    (owner.trim() || null) !== lead.desk.owner ||
    (outcomeStage && (outcomeReason.trim() || null) !== lead.desk.outcomeReason)

  const name = fullName(lead)
  const tripLabel = lead.booking?.title || lead.trip.title || lead.trip.destination || ''
  const waText = tripLabel
    ? `Hi ${lead.firstName || name}, following up from ${brand.name} regarding your ${tripLabel} enquiry.`
    : `Hi ${lead.firstName || name}, reaching out from ${brand.name} regarding your holiday enquiry.`
  const whatsapp = lead.phone ? whatsappHref(lead.phone, waText) : null
  const statusOptions = isStage(lead.status) ? STAGES : [{ id: lead.status, hint: '' }, ...STAGES]
  // The server needs all three before it will open a trip.
  const canOpenTrip = Boolean(lead.email && lead.phone && `${lead.firstName}${lead.lastName}`.trim())
  const due = followUpOn ? dueLabel(followUpOn, today) : null

  /** Leave the drawer, asking first when something is unsaved. */
  function leave(go: () => void) {
    if (dirty) setLeaving(() => go)
    else go()
  }

  function caught(reason: unknown, fallback: string) {
    if (reason instanceof DeskSignedOut) onLocked('signed-out')
    else if (reason instanceof DeskMustChangePassword) onLocked('password')
    else if (reason instanceof DeskConflict) setError(reason.message)
    else setError(reason instanceof Error ? reason.message : fallback)
  }

  function editDetails(missing?: 'phone' | 'email') {
    setEditing(true)
    if (missing) requestAnimationFrame(() => (missing === 'phone' ? phoneInput : emailInput).current?.focus())
  }

  function set(key: keyof LeadDetails, value: string) {
    setDetails((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (changed.length > 0 && !details.phone.trim() && !details.email.trim()) {
      setError('Keep a phone number or an email address.')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const updated = await saveLead({
        id: lead.id,
        status,
        notes: notes.trim() || null,
        followUpOn: followUpOn || null,
        priority,
        owner: owner.trim() || null,
        ...(outcomeStage ? { outcomeReason: outcomeReason.trim() || null } : {}),
        ...Object.fromEntries(changed.filter((key) => !isTripDetail(key)).map((key) => [key, details[key].trim() || null])),
        ...(typeChanged || foundChanged || changed.some(isTripDetail)
          ? {
              trip: {
                ...(typeChanged ? { type } : {}),
                ...(foundChanged ? { foundVia: foundVia || null } : {}),
                ...Object.fromEntries(changed.filter(isTripDetail).map((key) => [key, details[key].trim() || null])),
              },
            }
          : {}),
        expectedUpdatedAt: lead.updatedAt,
      })
      onLead(updated)
      // With the missing detail in place the next step is the itinerary, so stay here for it.
      if (changed.length > 0) {
        setDetails(detailsOf(updated))
        setEditing(false)
        setSaving(false)
      } else onClose()
    } catch (reason: unknown) {
      caught(reason, 'The changes did not save.')
      setSaving(false)
    }
  }

  async function change(action: RecordAction) {
    setMoving(action)
    setError(null)
    try {
      const next = await changeRecord(lead.id, action)
      if (action === 'delete') onRemoved(next)
      else onLead(next)
      onClose()
    } catch (reason: unknown) {
      caught(reason, 'The record did not change.')
      setMoving(null)
      setDeleting(false)
    }
  }

  async function createTrip() {
    setOpening(true)
    setError(null)
    try {
      const next = await openTrip({
        id: lead.id,
        contactEmail: lead.email ?? '',
        title: lead.trip.title || `${name}'s trip`,
        destination: lead.trip.destination,
      })
      onLead(next)
      onOpenTrip(next.id)
    } catch (reason: unknown) {
      caught(reason, 'The itinerary could not be created.')
      setOpening(false)
    }
  }

  return (
    <Drawer
      title={name}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <StageBadge status={lead.status} />
          <TypeTag lead={lead} />
          <span>
            {leadCode(lead)} · {lead.company ? `${lead.company} · ` : ''}Received {formatStamp(lead.createdAt)}
          </span>
        </span>
      }
      onClose={() => leave(onClose)}
      footer={
        <div className="flex items-center justify-between gap-4">
          <p role="status" className={cx('min-w-0 text-sm', error ? 'text-crm-bad' : 'text-crm-soft')}>
            {error ?? (dirty ? 'Unsaved changes' : '')}
          </p>
          <Button type="submit" form="lead-form" variant="primary" busy={saving} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2">
        {whatsapp ? (
          <ButtonLink href={whatsapp} target="_blank" rel="noreferrer" variant="whatsapp">
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </ButtonLink>
        ) : null}
        {lead.email ? (
          <ButtonLink href={`mailto:${lead.email}`} variant="email">
            <Mail className="size-4" aria-hidden />
            Email
          </ButtonLink>
        ) : null}
        {lead.booking ? (
          <Button variant="primary" onClick={() => leave(() => onOpenTrip(lead.id))}>
            <Route className="size-4" aria-hidden />
            Open itinerary
          </Button>
        ) : (
          <Button variant="primary" busy={opening} disabled={!canOpenTrip} onClick={() => leave(() => void createTrip())}>
            <Route className="size-4" aria-hidden />
            Create itinerary
          </Button>
        )}
      </div>
      {!lead.booking && !canOpenTrip ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-[13px] text-crm-soft">
          An itinerary needs a phone number and an email.
          <button
            type="button"
            className="min-h-11 cursor-pointer font-semibold text-crm-accent-strong underline-offset-4 hover:underline sm:min-h-0"
            onClick={() => editDetails(lead.phone ? 'email' : 'phone')}
          >
            {lead.phone ? 'Add the email' : lead.email ? 'Add the phone number' : 'Add them'}
          </button>
        </p>
      ) : null}

      <section className="mt-6 rounded-2xl bg-crm-sunken p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold">Request</h3>
          {editing ? null : (
            <button
              type="button"
              className="-my-3 inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] font-semibold text-crm-accent-strong underline-offset-4 hover:underline"
              onClick={() => editDetails()}
            >
              <Pencil className="size-3.5" aria-hidden />
              Edit details
            </button>
          )}
        </div>
        {editing ? (
          <div className="crm-in mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="lead-first">
              <Input id="lead-first" form="lead-form" required maxLength={80} value={details.firstName} onChange={(event) => set('firstName', event.target.value)} />
            </Field>
            <Field label="Last name" htmlFor="lead-last">
              <Input id="lead-last" form="lead-form" maxLength={80} value={details.lastName} onChange={(event) => set('lastName', event.target.value)} />
            </Field>
            <Field label="Phone" htmlFor="lead-phone">
              <Input ref={phoneInput} id="lead-phone" form="lead-form" type="tel" maxLength={40} value={details.phone} onChange={(event) => set('phone', event.target.value)} />
            </Field>
            {lead.booking ? null : (
              <Field label="Email" htmlFor="lead-email">
                <Input ref={emailInput} id="lead-email" form="lead-form" type="email" maxLength={160} value={details.email} onChange={(event) => set('email', event.target.value)} />
              </Field>
            )}
            <Field label="Destination" htmlFor="lead-destination">
              <Input id="lead-destination" form="lead-form" maxLength={120} value={details.destination} onChange={(event) => set('destination', event.target.value)} />
            </Field>
            <Field label="Travel month" htmlFor="lead-month">
              <Input id="lead-month" form="lead-form" maxLength={60} value={details.month} onChange={(event) => set('month', event.target.value)} />
            </Field>
            <Field label="Travelers" htmlFor="lead-party">
              <Input id="lead-party" form="lead-form" maxLength={60} value={details.party} onChange={(event) => set('party', event.target.value)} />
            </Field>
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          <Fact label="Trip">{lead.trip.title}</Fact>
          <Fact label="Destination">{editing ? null : lead.trip.destination}</Fact>
          <Fact label="Asked for">{lead.trip.ask}</Fact>
          <Fact label="Travel month">{editing ? null : lead.trip.month}</Fact>
          <Fact label="Travelers">{editing ? null : lead.trip.party}</Fact>
          <Fact label="Budget per person">{lead.trip.budget}</Fact>
          <Fact label="Group type">{lead.trip.groupType}</Fact>
          <Fact label="Offer">{lead.trip.offer}</Fact>
          <Fact label="Phone">{editing ? null : lead.phone}</Fact>
          <Fact label="Email">{editing && !lead.booking ? null : lead.email}</Fact>
          <Fact label="Found us through">{sourceLabel(lead)}</Fact>
          <Fact label="Campaign">{lead.origin?.campaign}</Fact>
          <Fact label="First page">{lead.origin?.landing}</Fact>
          <Fact label={lead.status === 'Cancelled' ? 'Cancel reason' : 'Lost reason'}>{lead.desk.outcomeReason}</Fact>
        </dl>
        {lead.message ? (
          <figure className="mt-5 rounded-xl rounded-tl-sm bg-crm-panel p-4 shadow-crm-card">
            <figcaption className="mb-1.5 flex items-center gap-2 text-xs text-crm-faint">
              <Quote className="size-3.5 text-crm-accent-strong" aria-hidden />
              In their words
            </figcaption>
            <blockquote className="text-sm leading-relaxed whitespace-pre-wrap">{lead.message}</blockquote>
          </figure>
        ) : null}
      </section>

      <Block title="Manage">
        <form id="lead-form" onSubmit={onSubmit} className="grid gap-5">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Stage" htmlFor="lead-stage">
              <Select id="lead-stage" value={status} onChange={(event) => setStatus(event.target.value)}>
                {statusOptions.map((stage) => (
                  <option key={stage.id}>{stage.id}</option>
                ))}
              </Select>
            </Field>
            <div>
              <Field label="Assignee" htmlFor="lead-owner">
                <Select id="lead-owner" value={owner} onChange={(event) => setOwner(event.target.value)}>
                  <option value="">Unassigned</option>
                  {(owner && !owners.includes(owner) ? [owner, ...owners] : owners).map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </Field>
              {me && owner.trim() !== me ? (
                <button type="button" className="min-h-11 cursor-pointer text-[13px] font-semibold text-crm-accent-strong underline-offset-4 hover:underline sm:mt-1.5 sm:min-h-0" onClick={() => setOwner(me)}>
                  Assign to me
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label="Enquiry type" htmlFor="lead-type" hint={LEAD_TYPES.find((item) => item.id === type)!.hint}>
              <Select id="lead-type" value={type} onChange={(event) => setType(event.target.value as LeadType)}>
                {LEAD_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            {lead.fromWebsite ? null : (
              <Field label="How did they find us?" htmlFor="lead-found">
                <Select id="lead-found" value={foundVia} onChange={(event) => setFoundVia(event.target.value)}>
                  <option value="">Not chosen</option>
                  {FOUND_VIA.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </Select>
              </Field>
            )}
          </div>

          {outcomeStage ? (
            <Field label={status === 'Cancelled' ? 'Cancel reason' : 'Lost reason'} htmlFor="lead-outcome-reason" hint="Optional. Only your team sees this.">
              <Textarea
                id="lead-outcome-reason"
                rows={2}
                maxLength={500}
                value={outcomeReason}
                placeholder={status === 'Lost' ? 'e.g. Price too high, chose another agency' : 'e.g. Change of plans, visa refused'}
                onChange={(event) => setOutcomeReason(event.target.value)}
              />
            </Field>
          ) : null}

          <div>
            <Field label="Follow-up" htmlFor="lead-follow">
              <Input id="lead-follow" type="date" value={followUpOn} onChange={(event) => setFollowUpOn(event.target.value)} />
            </Field>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['Today', 0],
                  ['Tomorrow', 1],
                  ['In 3 days', 3],
                  ['Next week', 7],
                ] as const
              ).map(([label, days]) => {
                const date = shiftYmd(today, days)
                return (
                  <Chip key={label} pressed={followUpOn === date} onClick={() => setFollowUpOn(date)}>
                    {label}
                  </Chip>
                )
              })}
              {followUpOn ? <Chip onClick={() => setFollowUpOn('')}>Clear</Chip> : null}
              {due?.tone === 'bad' ? <span className="ml-1 text-[13px] font-semibold text-crm-bad">{due.text}</span> : null}
            </div>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-crm-soft">Priority</legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-crm-shade/6 p-1">
              {PRIORITIES.map((item) => (
                <label
                  key={item.id}
                  className={cx(
                    'relative isolate flex min-h-10 cursor-pointer items-center justify-center rounded-lg text-sm font-medium transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-crm-accent sm:min-h-8',
                    priority === item.id
                      ? item.id === 'urgent' ? 'text-crm-bad' : 'text-crm-ink'
                      : 'text-crm-soft hover:text-crm-ink',
                  )}
                >
                  {priority === item.id ? <Highlight id="lead-priority" className="rounded-lg bg-crm-panel shadow-crm-card" /> : null}
                  <input type="radio" name="lead-priority" className="sr-only" checked={priority === item.id} onChange={() => setPriority(item.id)} />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Internal notes" htmlFor="lead-notes">
            <Textarea id="lead-notes" value={notes} rows={5} maxLength={4000} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </form>
      </Block>

      {lead.desk.touches.length > 0 ? (
        <Block title="Activity">
          <ol>
            {[...lead.desk.touches].reverse().map((touch, index, all) => (
              <li key={`${touch.at}-${index}`} className="relative pb-5 pl-6 last:pb-0">
                {index < all.length - 1 ? <span className="absolute top-3 bottom-0 left-[3.5px] w-px bg-crm-line" aria-hidden /> : null}
                <span className="absolute top-1.5 left-0 size-2 rounded-full bg-crm-accent ring-4 ring-crm-accent-soft" aria-hidden />
                <p className="text-sm font-semibold">
                  {touch.status}
                  {touch.owner ? <span className="font-normal text-crm-soft"> · {touch.owner}</span> : null}
                </p>
                {touch.note ? <p className="mt-0.5 text-sm text-crm-soft">{touch.note}</p> : null}
                <p className="mt-0.5 text-[13px] text-crm-faint">
                  {formatStamp(touch.at)}
                  {touch.by && !touch.note?.endsWith(` by ${touch.by}`) ? ` by ${touch.by}` : ''}
                </p>
              </li>
            ))}
          </ol>
        </Block>
      ) : null}

      <Block title="Put away">
        <div className="flex flex-wrap items-center gap-2">
          <Button busy={moving === 'archive' || moving === 'unarchive'} disabled={moving !== null} onClick={() => leave(() => void change(archived ? 'unarchive' : 'archive'))}>
            {archived ? <ArchiveRestore className="size-4" aria-hidden /> : <Archive className="size-4" aria-hidden />}
            {archived ? 'Move back to the list' : 'Archive'}
          </Button>
          {admin ? (
            <Button disabled={moving !== null} className="text-crm-bad!" onClick={() => setDeleting(true)}>
              <Trash2 className="size-4" aria-hidden />
              Delete
            </Button>
          ) : null}
        </div>
        <p className="mt-2 text-[13px] text-crm-faint">Archived records leave the lists but stay searchable, and the customer still sees their trip.</p>
      </Block>

      {deleting ? (
        <ConfirmDialog
          title={`Delete ${name}?`}
          body={`This ${lead.booking ? 'trip disappears from the CRM and from the customer’s dashboard' : 'enquiry disappears from the CRM'}. An admin can bring it back from Settings.`}
          action="Delete"
          danger
          busy={moving === 'delete'}
          onClose={() => setDeleting(false)}
          onConfirm={() => void change('delete')}
        />
      ) : null}

      {leaving ? (
        <ConfirmDialog
          title="Discard your changes?"
          body={`The changes to ${name} have not been saved.`}
          action="Discard"
          danger
          onClose={() => setLeaving(null)}
          onConfirm={() => {
            setLeaving(null)
            leaving()
          }}
        />
      ) : null}
    </Drawer>
  )
}

type LeadDetails = { firstName: string; lastName: string; phone: string; email: string; destination: string; month: string; party: string }

function detailsOf(lead: CrmLead): LeadDetails {
  return {
    firstName: lead.firstName,
    lastName: lead.lastName,
    phone: lead.phone ?? '',
    email: lead.email ?? '',
    destination: lead.trip.destination ?? '',
    month: lead.trip.month ?? '',
    party: lead.trip.party ?? '',
  }
}

const isTripDetail = (key: keyof LeadDetails) => key === 'destination' || key === 'month' || key === 'party'

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      <h3 className="mb-4 text-[15px] font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function Chip({ pressed, onClick, children }: { pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'min-h-11 cursor-pointer rounded-full px-3 text-[13px] font-medium transition-[background-color,color,transform] duration-200 active:scale-95 motion-reduce:active:scale-100 sm:min-h-7',
        pressed ? 'bg-crm-accent text-crm-on-accent' : 'bg-crm-accent-soft text-crm-accent-strong hover:bg-crm-accent/15',
      )}
    >
      {children}
    </button>
  )
}
