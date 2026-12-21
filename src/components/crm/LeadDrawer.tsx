import { Mail, MessageCircle, Phone, Route } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { PRIORITIES, STAGES, isStage, stageHint, type CrmLead, type PriorityId } from '../../../shared/crm'
import { DeskMustChangePassword, DeskSignedOut, saveLead } from '../../lib/crmClient'
import { openTrip } from '../../lib/journeyClient'
import { cx, dueLabel, formatStamp, fullName, shiftYmd, whatsappHref } from '../../lib/crmFormat'
import { ConfirmDialog, Drawer } from './DeskModal'
import { Button, ButtonLink, Fact, Field, Input, Select, StageBadge, Textarea } from './ui'

export function LeadDrawer({
  lead,
  today,
  me,
  owners,
  onClose,
  onLead,
  onOpenTrip,
  onLocked,
}: {
  lead: CrmLead
  today: string
  /** The signed-in person, for "Assign to me". */
  me: string
  owners: string[]
  onClose: () => void
  onLead: (lead: CrmLead) => void
  onOpenTrip: (id: string) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [status, setStatus] = useState(lead.status)
  const [notes, setNotes] = useState(lead.notes ?? '')
  const [followUpOn, setFollowUpOn] = useState(lead.desk.followUpOn ?? '')
  const [priority, setPriority] = useState<PriorityId>(lead.desk.priority)
  const [owner, setOwner] = useState(lead.desk.owner ?? '')
  const [saving, setSaving] = useState(false)
  const [opening, setOpening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [leaving, setLeaving] = useState<(() => void) | null>(null)

  const dirty =
    status !== lead.status ||
    (notes.trim() || null) !== lead.notes ||
    (followUpOn || null) !== lead.desk.followUpOn ||
    priority !== lead.desk.priority ||
    (owner.trim() || null) !== lead.desk.owner

  const name = fullName(lead)
  const whatsapp = lead.phone ? whatsappHref(lead.phone) : null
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
    else setError(reason instanceof Error ? reason.message : fallback)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      onLead(
        await saveLead({
          id: lead.id,
          status,
          notes: notes.trim() || null,
          followUpOn: followUpOn || null,
          priority,
          owner: owner.trim() || null,
        }),
      )
      setSaved(true)
    } catch (reason: unknown) {
      caught(reason, 'The changes did not save.')
    } finally {
      setSaving(false)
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
          <span>
            {lead.company ? `${lead.company} · ` : ''}Received {formatStamp(lead.createdAt)}
          </span>
        </span>
      }
      onClose={() => leave(onClose)}
      footer={
        <div className="flex items-center justify-between gap-4">
          <p role="status" className={cx('min-w-0 text-sm', error ? 'text-crm-bad' : saved && !dirty ? 'text-crm-ok' : 'text-crm-soft')}>
            {error ?? (dirty ? 'Unsaved changes' : saved ? 'Saved' : '')}
          </p>
          <Button type="submit" form="lead-form" variant="primary" busy={saving} disabled={!dirty}>
            Save changes
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2">
        {whatsapp ? (
          <ButtonLink href={whatsapp} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" aria-hidden />
            WhatsApp
          </ButtonLink>
        ) : null}
        {lead.phone ? (
          <ButtonLink href={`tel:${lead.phone}`}>
            <Phone className="size-4" aria-hidden />
            Call
          </ButtonLink>
        ) : null}
        {lead.email ? (
          <ButtonLink href={`mailto:${lead.email}`}>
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
          <Button busy={opening} disabled={!canOpenTrip} onClick={() => leave(() => void createTrip())}>
            <Route className="size-4" aria-hidden />
            Create itinerary
          </Button>
        )}
      </div>
      {!lead.booking && !canOpenTrip ? (
        <p className="mt-2 text-[13px] text-crm-faint">An itinerary needs the customer’s name, phone and email.</p>
      ) : null}

      <Block title="Request">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          <Fact label="Trip">{lead.trip.title}</Fact>
          <Fact label="Asked for">{lead.trip.ask}</Fact>
          <Fact label="Travel month">{lead.trip.month}</Fact>
          <Fact label="Travelers">{lead.trip.party}</Fact>
          <Fact label="Budget per person">{lead.trip.budget}</Fact>
          <Fact label="Group type">{lead.trip.groupType}</Fact>
          <Fact label="Offer">{lead.trip.offer}</Fact>
          <Fact label="Phone">{lead.phone}</Fact>
          <Fact label="Email">{lead.email}</Fact>
        </dl>
        {lead.message ? (
          <blockquote className="mt-5 rounded-lg bg-crm-sunken px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-crm-ink">{lead.message}</blockquote>
        ) : null}
      </Block>

      <Block title="Manage">
        <form id="lead-form" onSubmit={onSubmit} className="grid gap-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Stage" htmlFor="lead-stage" hint={stageHint(status)}>
              <Select id="lead-stage" value={status} onChange={(event) => setStatus(event.target.value)}>
                {statusOptions.map((stage) => (
                  <option key={stage.id}>{stage.id}</option>
                ))}
              </Select>
            </Field>
            <div>
              <Field label="Assignee" htmlFor="lead-owner">
                <Input id="lead-owner" list="lead-owners" value={owner} maxLength={80} placeholder="Unassigned" autoComplete="off" onChange={(event) => setOwner(event.target.value)} />
              </Field>
              <datalist id="lead-owners">
                {owners.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
              {me && owner.trim() !== me ? (
                <button type="button" className="min-h-11 cursor-pointer text-[13px] font-semibold text-crm-accent underline-offset-4 hover:underline sm:mt-1.5 sm:min-h-0" onClick={() => setOwner(me)}>
                  Assign to me
                </button>
              ) : null}
            </div>
          </div>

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
            <legend className="mb-1.5 text-[13px] font-semibold">Priority</legend>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-crm-sunken p-1">
              {PRIORITIES.map((item) => (
                <label
                  key={item.id}
                  className={cx(
                    'flex min-h-10 cursor-pointer items-center justify-center rounded-md text-sm has-focus-visible:outline-2 has-focus-visible:outline-crm-accent sm:min-h-8',
                    priority === item.id
                      ? cx('bg-crm-panel font-bold shadow-[0_1px_3px_rgb(20_27_43/0.14)]', item.id === 'urgent' ? 'text-crm-bad' : 'text-crm-ink')
                      : 'font-medium text-crm-soft hover:text-crm-ink',
                  )}
                >
                  <input type="radio" name="lead-priority" className="sr-only" checked={priority === item.id} onChange={() => setPriority(item.id)} />
                  {item.label}
                </label>
              ))}
            </div>
          </fieldset>

          <Field label="Internal notes" htmlFor="lead-notes" hint="Only your team sees these.">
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
                <span className="absolute top-1.5 left-0 size-2 rounded-full bg-crm-control" aria-hidden />
                <p className="text-sm font-semibold">
                  {touch.status}
                  {touch.owner ? <span className="font-normal text-crm-soft"> · {touch.owner}</span> : null}
                </p>
                {touch.note ? <p className="mt-0.5 text-sm text-crm-soft">{touch.note}</p> : null}
                <p className="mt-0.5 text-[13px] text-crm-faint">{formatStamp(touch.at)}</p>
              </li>
            ))}
          </ol>
        </Block>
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

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-7 border-t border-crm-line pt-6">
      <h3 className="mb-4 text-[15px] font-bold">{title}</h3>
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
        'min-h-11 cursor-pointer rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150 sm:min-h-7',
        pressed ? 'bg-crm-accent-soft text-crm-accent-strong' : 'bg-crm-sunken text-crm-soft hover:text-crm-ink',
      )}
    >
      {children}
    </button>
  )
}
