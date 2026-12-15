import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from '../portal/Link'
import { fetchLeads, saveLead } from '../../lib/crmClient'
import { navigate, useLocation } from '../../lib/navigate'
import {
  CLOSED_STAGES,
  PRIORITIES,
  STAGES,
  isPriority,
  isStage,
  stageHint,
  type CrmLead,
  type PriorityId,
} from '../../../shared/crm'

const fieldClass =
  'mt-1 min-h-10 w-full rounded-xl border border-primary/10 bg-background px-3 text-sm text-primary'

function todayInKolkata(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatStamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

function formatDay(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number)
  if (!year || !month || !day) return ymd
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(
    new Date(year, month - 1, day),
  )
}

function fullName(lead: CrmLead): string {
  return `${lead.firstName} ${lead.lastName}`.trim() || 'Unnamed traveler'
}

function whatsappHref(phone: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10) digits = `91${digits}`
  if (digits.length < 11 || digits.length > 15) return null
  return `https://wa.me/${digits}`
}

function isOverdue(lead: CrmLead, today: string): boolean {
  if (!lead.desk.followUpOn || lead.desk.followUpOn > today) return false
  return !CLOSED_STAGES.includes(lead.status as (typeof CLOSED_STAGES)[number])
}

function haystack(lead: CrmLead): string {
  return [
    fullName(lead),
    lead.email,
    lead.phone,
    lead.company,
    lead.message,
    lead.notes,
    lead.trip.title,
    lead.trip.destination,
    lead.trip.offer,
    lead.trip.groupType,
    lead.trip.ask,
    lead.status,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

type DeskQuery = { stage: string; q: string; id: string; due: boolean }

function readQuery(search: string): DeskQuery {
  const params = new URLSearchParams(search)
  return {
    stage: params.get('stage') ?? '',
    q: params.get('q') ?? '',
    id: params.get('id') ?? '',
    due: params.get('due') === '1',
  }
}

function writeQuery(current: DeskQuery, patch: Partial<DeskQuery>): string {
  const next = { ...current, ...patch }
  const params = new URLSearchParams()
  if (next.stage) params.set('stage', next.stage)
  if (next.q) params.set('q', next.q)
  if (next.id) params.set('id', next.id)
  if (next.due) params.set('due', '1')
  const query = params.toString()
  return query ? `/crm?${query}` : '/crm'
}

export function CrmDesk() {
  const loc = useLocation()
  const url = new URL(loc, 'http://journeycook.local')
  const query = readQuery(url.search)

  const [leads, setLeads] = useState<CrmLead[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetchLeads()
      .then((rows) => {
        if (cancelled) return
        setLeads(rows)
        setError(null)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setError(reason instanceof Error ? reason.message : 'The desk could not load enquiries.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function reload() {
    setLoading(true)
    setError(null)
    fetchLeads()
      .then((rows) => {
        setLeads(rows)
        setError(null)
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'The desk could not load enquiries.')
      })
      .finally(() => setLoading(false))
  }

  const today = todayInKolkata()
  const counts = useMemo(() => {
    const tally = new Map<string, number>()
    for (const stage of STAGES) tally.set(stage.id, 0)
    let due = 0
    for (const lead of leads ?? []) {
      tally.set(lead.status, (tally.get(lead.status) ?? 0) + 1)
      if (isOverdue(lead, today)) due += 1
    }
    return { tally, due }
  }, [leads, today])

  const visible = useMemo(() => {
    const needle = query.q.trim().toLowerCase()
    return (leads ?? []).filter((lead) => {
      if (query.stage && lead.status !== query.stage) return false
      if (query.due && !isOverdue(lead, today)) return false
      if (needle && !haystack(lead).includes(needle)) return false
      return true
    })
  }, [leads, query.due, query.q, query.stage, today])

  const selected = (leads ?? []).find((lead) => lead.id === query.id) ?? null
  const showDetail = Boolean(query.id)

  function go(patch: Partial<DeskQuery>, replace = false) {
    navigate(writeQuery(query, patch), { replace })
  }

  return (
    <div className="min-h-screen bg-background text-primary">
      <header className="sticky top-0 z-20 border-b border-black/8 bg-background">
        <div className="mx-auto flex max-w-[90rem] items-center gap-4 px-4 py-3 md:px-8">
          <Link href="/" className="font-display text-2xl leading-none">
            JourneyCook
          </Link>
          <p className="text-sm text-secondary">Desk</p>
          <form
            className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 sm:max-w-sm"
            onSubmit={(event) => event.preventDefault()}
          >
            <label className="sr-only" htmlFor="desk-search">
              Search enquiries
            </label>
            <input
              id="desk-search"
              value={query.q}
              placeholder="Search traveler, trip, phone"
              onChange={(event) => go({ q: event.target.value }, true)}
              className="min-h-10 w-full rounded-full border border-primary/10 bg-white px-4 text-sm"
            />
            <button
              type="button"
              onClick={reload}
              className="min-h-10 shrink-0 rounded-full px-3 text-sm text-navy"
            >
              Refresh
            </button>
          </form>
        </div>
        <div className="mx-auto flex max-w-[90rem] gap-2 overflow-x-auto px-4 pb-3 md:px-8">
          <StageButton
            pressed={!query.stage && !query.due}
            label="All"
            count={leads?.length ?? 0}
            onClick={() => go({ stage: '', due: false, id: '' })}
          />
          {STAGES.map((stage) => (
            <StageButton
              key={stage.id}
              pressed={query.stage === stage.id && !query.due}
              label={stage.id}
              count={counts.tally.get(stage.id) ?? 0}
              onClick={() => go({ stage: stage.id, due: false, id: '' })}
            />
          ))}
          <StageButton
            pressed={query.due}
            label="Follow-ups due"
            count={counts.due}
            onClick={() => go({ due: !query.due, stage: '', id: '' })}
          />
        </div>
      </header>

      <div className="mx-auto grid max-w-[90rem] items-start gap-6 px-4 py-6 md:px-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section className={showDetail ? 'hidden lg:block' : ''} aria-busy={loading}>
          {error && leads ? <p className="mb-3 text-sm text-accent-dark">{error}</p> : null}
          {loading && leads === null ? (
            <LoadingRows />
          ) : error && !leads ? (
            <div className="rounded-3xl bg-white px-6 py-10">
              <h1 className="font-display text-3xl">The desk could not load</h1>
              <p className="mt-3 max-w-prose text-sm text-secondary">{error}</p>
              <button
                type="button"
                onClick={reload}
                className="mt-6 inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-sm font-semibold text-white"
              >
                Try again
              </button>
            </div>
          ) : visible.length === 0 ? (
            <EmptyDesk filtered={Boolean(query.stage || query.q || query.due)} />
          ) : (
            <LeadList
              leads={visible}
              selectedId={query.id}
              today={today}
              onSelect={(id) => go({ id })}
            />
          )}
        </section>

        <aside className={showDetail ? 'lg:sticky lg:top-28' : 'hidden lg:block lg:sticky lg:top-28'}>
          {selected ? (
            <LeadDetail
              key={selected.id}
              lead={selected}
              today={today}
              onBack={() => go({ id: '' })}
              onSaved={(lead) => {
                setLeads((current) => (current ?? []).map((item) => (item.id === lead.id ? lead : item)))
              }}
            />
          ) : query.id && !loading ? (
            <div className="rounded-3xl bg-white p-6">
              <h1 className="font-display text-3xl">That enquiry is not here</h1>
              <p className="mt-3 text-sm text-secondary">It may belong to another desk, or the link is old.</p>
              <button
                type="button"
                onClick={() => go({ id: '' })}
                className="mt-6 inline-flex min-h-11 items-center text-sm text-navy"
              >
                Back to the queue
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-white p-6">
              <h1 className="font-display text-3xl">The queue</h1>
              <p className="mt-3 text-sm text-secondary">
                Select an enquiry to set the stage, the next follow-up, and who on the desk is holding it.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

function StageButton({
  pressed,
  label,
  count,
  onClick,
}: {
  pressed: boolean
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-3 text-sm ${
        pressed ? 'bg-navy text-white' : 'bg-white text-secondary'
      }`}
    >
      {label}
      <span className="tabular-nums">{count}</span>
    </button>
  )
}

function LoadingRows() {
  return (
    <div className="grid gap-2" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-2xl bg-white motion-reduce:animate-none" />
      ))}
    </div>
  )
}

function EmptyDesk({ filtered }: { filtered: boolean }) {
  return (
    <div className="rounded-3xl bg-white px-6 py-10">
      <h1 className="font-display text-3xl">{filtered ? 'Nothing in this view' : 'No enquiries yet'}</h1>
      <p className="mt-3 max-w-prose text-sm text-secondary">
        {filtered
          ? 'Clear the stage or the search to see the rest of the queue.'
          : 'Package and group forms on the site land here, marked for JourneyCook.'}
      </p>
      {filtered ? null : (
        <Link href="/enquire" className="mt-6 inline-flex min-h-11 items-center text-sm text-navy">
          Open the enquiry form
        </Link>
      )}
    </div>
  )
}

function LeadList({
  leads,
  selectedId,
  today,
  onSelect,
}: {
  leads: CrmLead[]
  selectedId: string
  today: string
  onSelect: (id: string) => void
}) {
  return (
    <div>
      <div className="mb-2 hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_4.5rem_6.5rem_6.5rem] gap-3 px-4 text-sm text-secondary md:grid">
        <span>Traveler</span>
        <span>Trip</span>
        <span>When</span>
        <span>Party</span>
        <span>Stage</span>
        <span>Follow-up</span>
      </div>
      <ul className="grid gap-2">
        {leads.map((lead) => {
          const overdue = isOverdue(lead, today)
          const selected = lead.id === selectedId
          return (
            <li key={lead.id}>
              <button
                type="button"
                onClick={() => onSelect(lead.id)}
                aria-current={selected ? 'true' : undefined}
                className={`grid w-full gap-1 rounded-2xl px-4 py-3 text-left md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_4.5rem_6.5rem_6.5rem] md:items-center md:gap-3 ${
                  selected ? 'bg-white shadow-[0_8px_24px_rgba(11,20,38,0.06)]' : 'bg-white/60 hover:bg-white'
                }`}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{fullName(lead)}</span>
                  <span className="block truncate text-sm text-secondary md:hidden">
                    {lead.trip.title ?? lead.trip.ask ?? 'Enquiry'}
                  </span>
                </span>
                <span className="hidden truncate text-sm md:block">
                  {lead.trip.title ?? lead.trip.ask ?? 'Enquiry'}
                </span>
                <span className="hidden truncate text-sm text-secondary md:block">{lead.trip.month ?? '—'}</span>
                <span className="hidden text-sm tabular-nums text-secondary md:block">{lead.trip.party ?? '—'}</span>
                <span className="hidden text-sm md:block">{lead.status}</span>
                <span className={`hidden text-sm md:block ${overdue ? 'text-accent-dark' : 'text-secondary'}`}>
                  {lead.desk.followUpOn ? formatDay(lead.desk.followUpOn) : '—'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function LeadDetail({
  lead,
  today,
  onBack,
  onSaved,
}: {
  lead: CrmLead
  today: string
  onBack: () => void
  onSaved: (lead: CrmLead) => void
}) {
  const [status, setStatus] = useState(lead.status)
  const [notes, setNotes] = useState(lead.notes ?? '')
  const [followUpOn, setFollowUpOn] = useState(lead.desk.followUpOn ?? '')
  const [priority, setPriority] = useState<PriorityId>(lead.desk.priority)
  const [owner, setOwner] = useState(lead.desk.owner ?? '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty =
    status !== lead.status ||
    (notes.trim() || null) !== lead.notes ||
    (followUpOn || null) !== lead.desk.followUpOn ||
    priority !== lead.desk.priority ||
    (owner.trim() || null) !== lead.desk.owner

  const whatsapp = lead.phone ? whatsappHref(lead.phone) : null
  const hint = stageHint(status)
  const overdue = isOverdue({ ...lead, desk: { ...lead.desk, followUpOn: followUpOn || null }, status }, today)
  const statusOptions = isStage(lead.status) ? STAGES : [{ id: lead.status, hint: '' }, ...STAGES]

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      const next = await saveLead({
        id: lead.id,
        status,
        notes: notes.trim() || null,
        followUpOn: followUpOn || null,
        priority,
        owner: owner.trim() || null,
      })
      onSaved(next)
      setSaved(true)
    } catch (reason: unknown) {
      setSaveError(reason instanceof Error ? reason.message : 'The enquiry did not save.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="rounded-3xl bg-white p-5 sm:p-6">
      <button type="button" onClick={onBack} className="mb-4 inline-flex min-h-11 items-center text-sm text-navy lg:hidden">
        Back to the queue
      </button>
      <h1 className="font-display text-4xl leading-none">{fullName(lead)}</h1>
      {lead.company ? <p className="mt-2 text-sm text-secondary">{lead.company}</p> : null}
      <p className="mt-2 text-sm text-secondary">Arrived {formatStamp(lead.createdAt)}</p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {lead.email ? (
          <a className="text-navy" href={`mailto:${lead.email}`}>
            {lead.email}
          </a>
        ) : null}
        {lead.phone ? (
          <a className="text-navy" href={`tel:${lead.phone}`}>
            {lead.phone}
          </a>
        ) : null}
        {whatsapp ? (
          <a className="text-navy" href={whatsapp} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        ) : null}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Fact label="Ask" value={lead.trip.ask} />
        <Fact label="Trip" value={lead.trip.title} />
        <Fact label="When" value={lead.trip.month} />
        <Fact label="Party" value={lead.trip.party} />
        <Fact label="Group" value={lead.trip.groupType} />
        <Fact label="Budget per head" value={lead.trip.budget} />
        <Fact label="Offer" value={lead.trip.offer} />
      </dl>

      {lead.message ? <p className="mt-5 whitespace-pre-wrap text-sm">{lead.message}</p> : null}

      <div className="mt-6 grid gap-4">
        <label className="text-sm text-secondary" htmlFor="desk-stage">
          Stage
          <select
            id="desk-stage"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          >
            {statusOptions.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.id}
              </option>
            ))}
          </select>
        </label>
        {hint ? <p className="-mt-2 text-sm text-secondary">{hint}</p> : null}

        <label className="text-sm text-secondary" htmlFor="desk-follow">
          Follow-up
          <input
            id="desk-follow"
            type="date"
            value={followUpOn}
            onChange={(event) => {
              setFollowUpOn(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          />
        </label>
        {overdue ? (
          <p className="-mt-2 text-sm text-accent-dark">
            {followUpOn < today
              ? `Follow-up was due ${formatDay(followUpOn)}.`
              : 'Follow-up is due today.'}
          </p>
        ) : null}

        <label className="text-sm text-secondary" htmlFor="desk-priority">
          Priority
          <select
            id="desk-priority"
            value={priority}
            onChange={(event) => {
              if (isPriority(event.target.value)) setPriority(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          >
            {PRIORITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-secondary" htmlFor="desk-owner">
          Holding
          <input
            id="desk-owner"
            value={owner}
            maxLength={80}
            placeholder="Who on the desk"
            onChange={(event) => {
              setOwner(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          />
        </label>

        <label className="text-sm text-secondary" htmlFor="desk-notes">
          Desk notes
          <textarea
            id="desk-notes"
            value={notes}
            rows={5}
            maxLength={4000}
            onChange={(event) => {
              setNotes(event.target.value)
              setSaved(false)
            }}
            className={`${fieldClass} py-2`}
          />
        </label>
      </div>

      {saveError ? <p className="mt-4 text-sm text-accent-dark">{saveError}</p> : null}
      {saved && !dirty ? <p className="mt-4 text-sm text-secondary">Saved.</p> : null}

      <button
        type="submit"
        disabled={saving || !dirty}
        className="mt-5 inline-flex min-h-11 items-center rounded-full bg-navy px-5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
      >
        {saving ? 'Saving' : 'Save'}
      </button>

      {lead.desk.touches.length > 0 ? (
        <ol className="mt-8 grid gap-3">
          {[...lead.desk.touches].reverse().map((touch) => (
            <li key={touch.at} className="text-sm">
              <p>
                <span className="text-secondary">{formatStamp(touch.at)}</span> {touch.status}
                {touch.owner ? `, ${touch.owner}` : ''}
              </p>
              {touch.note ? <p className="mt-1 text-secondary">{touch.note}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </form>
  )
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="min-w-0">
      <dt className="text-secondary">{label}</dt>
      <dd className="truncate">{value}</dd>
    </div>
  )
}
