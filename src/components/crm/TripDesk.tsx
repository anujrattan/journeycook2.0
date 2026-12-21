import { ArrowDown, ArrowLeft, ArrowUp, Check, Download, FileText, Lock, Plus, Send, Trash2, Upload } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent, type ReactNode } from 'react'
import type { CrmLead } from '../../../shared/crm'
import type { DayDraft, QuoteDraft } from '../../../shared/itinerary'
import { DOCUMENT_KINDS, type Journey, type JourneyDay } from '../../../shared/journey'
import { DeskMustChangePassword, DeskSignedOut } from '../../lib/crmClient'
import { currencySymbol, cx, formatDay, fullName, money, type Tone } from '../../lib/crmFormat'
import { dateTrip, loadTrip, saveItinerary, saveTripQuote, uploadVoucher } from '../../lib/journeyClient'
import { ConfirmDialog } from './DeskModal'
import { Badge, Button, EmptyState, Fact, Field, IconButton, Input, Notice, Panel, PanelHead, Select, Skeleton, Textarea } from './ui'

type EditorActivity = { id: string; time: string; title: string; note: string }
type EditorDay = { id: string; title: string; activities: EditorActivity[] }
type Step = 'itinerary' | 'quote' | 'dates' | 'documents'

const MAX_DAYS = 21
const MAX_ACTIVITIES = 16
const VOUCHER_KINDS = ['flight', 'hotel', 'activity', 'visa'] as const
const STEPS: { id: Step; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'quote', label: 'Quote' },
  { id: 'dates', label: 'Dates' },
  { id: 'documents', label: 'Documents' },
]

export function TripDesk({
  leadId,
  onBack,
  onLead,
  onLocked,
  onDirty,
  onOpenLead,
}: {
  leadId: string
  onBack: () => void
  onLead: (lead: CrmLead) => void
  onLocked: (kind: 'signed-out' | 'password') => void
  /** Told whenever there is unsaved work, so leaving the page can ask first. */
  onDirty: (dirty: boolean) => void
  onOpenLead: (id: string) => void
}) {
  const [lead, setLead] = useState<CrmLead | null>(null)
  const [journey, setJourney] = useState<Journey | null>(null)
  const [step, setStep] = useState<Step>('itinerary')
  const [days, setDays] = useState<EditorDay[]>([])
  const [quote, setQuote] = useState<QuoteDraft>(() => quoteFrom(null))
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [sending, setSending] = useState<'itinerary' | 'quote' | null>(null)

  const daysDirty = journey !== null && !daysLocked(journey) && JSON.stringify(days) !== JSON.stringify(journey.days.map(toEditor))
  const quoteDirty = journey !== null && quoteOpen(journey) && JSON.stringify(quote) !== JSON.stringify(quoteFrom(journey))
  const dirty = daysDirty || quoteDirty

  const adopt = useEffectEvent((next: { journey: Journey; lead: CrmLead }) => {
    setJourney(next.journey)
    setLead(next.lead)
    setDays(next.journey.days.map(toEditor))
    setQuote(quoteFrom(next.journey))
    setStep(currentStep(next.journey))
    onLead(next.lead)
  })
  const refused = useEffectEvent((reason: unknown) => fail(reason, 'The itinerary could not be loaded.'))
  const tellDirty = useEffectEvent((value: boolean) => onDirty(value))

  useEffect(() => {
    let gone = false
    loadTrip(leadId)
      .then((result) => {
        if (!gone) adopt(result)
      })
      .catch((reason: unknown) => {
        if (!gone) refused(reason)
      })
      .finally(() => {
        if (!gone) setLoading(false)
      })
    return () => {
      gone = true
    }
  }, [leadId])

  useEffect(() => {
    tellDirty(dirty)
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      tellDirty(false)
    }
  }, [dirty])

  function fail(reason: unknown, fallback: string) {
    if (reason instanceof DeskSignedOut) onLocked('signed-out')
    else if (reason instanceof DeskMustChangePassword) onLocked('password')
    else setError(reason instanceof Error ? reason.message : fallback)
  }

  /** Runs one save. Returns true when it worked. */
  async function run(key: string, work: () => Promise<{ journey: Journey; lead: CrmLead }>, done: string): Promise<boolean> {
    setPending(key)
    setError(null)
    setNotice(null)
    try {
      const result = await work()
      setJourney(result.journey)
      setLead(result.lead)
      setDays(result.journey.days.map(toEditor))
      setQuote(quoteFrom(result.journey))
      onLead(result.lead)
      setNotice(done)
      return true
    } catch (reason: unknown) {
      fail(reason, 'The changes did not save.')
      return false
    } finally {
      setPending(null)
    }
  }

  const back = (
    <Button variant="ghost" onClick={onBack} className="-ml-3">
      <ArrowLeft className="size-4" aria-hidden />
      Back
    </Button>
  )

  if (loading) {
    return (
      <div role="status" aria-label="Loading itinerary" className="grid gap-4">
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-16" />
        <Skeleton className="h-96" />
      </div>
    )
  }
  if (!journey?.trip || !lead) {
    return (
      <>
        {back}
        <Panel className="mt-4">
          <EmptyState icon={<FileText aria-hidden />} title="This itinerary is not available" body={error ?? 'Create it from the enquiry or the contact first.'} />
        </Panel>
      </>
    )
  }

  const trip = journey.trip
  const status = tripStatus(journey)
  const customer = fullName(lead)
  const reached = STEPS.findIndex((item) => item.id === currentStep(journey))
  const margin = quote.amount !== null && quote.dmcAmount !== null ? quote.amount - quote.dmcAmount : null

  return (
    <>
      {back}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight">{trip.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-crm-soft">
            <button type="button" onClick={() => onOpenLead(lead.id)} className="min-h-11 cursor-pointer font-semibold text-crm-accent underline-offset-4 hover:underline sm:min-h-0">
              {customer}
            </button>
            {trip.destination ? <span>· {trip.destination}</span> : null}
            {trip.start ? (
              <span>
                · {formatDay(trip.start, !trip.end)}
                {trip.end ? ` to ${formatDay(trip.end, true)}` : ''}
              </span>
            ) : null}
          </p>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>

      <nav aria-label="Trip steps" className="mt-6 grid grid-cols-4 overflow-hidden rounded-xl border border-crm-line bg-crm-panel">
        {STEPS.map((item, index) => {
          const done = stepDone(journey, item.id)
          const active = step === item.id
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'step' : undefined}
              onClick={() => setStep(item.id)}
              className={cx(
                'relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1.5 border-l border-crm-line px-1 text-[13px] transition-colors duration-150 first:border-l-0 sm:flex-row sm:gap-2.5 sm:text-sm',
                active ? 'font-bold text-crm-ink' : 'font-medium text-crm-soft hover:bg-crm-canvas',
              )}
            >
              <span
                className={cx(
                  'inline-flex size-6 items-center justify-center rounded-full text-xs font-bold',
                  done ? 'bg-crm-ok-soft text-crm-ok' : index <= reached ? 'bg-crm-accent text-crm-on-accent' : 'bg-crm-sunken text-crm-faint',
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : index + 1}
              </span>
              {item.label}
              {done ? <span className="sr-only">, done</span> : null}
              {active ? <span className="absolute inset-x-0 bottom-0 h-0.5 bg-crm-accent" aria-hidden /> : null}
            </button>
          )
        })}
      </nav>

      <div className="mt-4 grid gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {notice ? <Notice tone="ok">{notice}</Notice> : null}
        {journey.plan.changeNote ? (
          <Notice tone="warn">
            <span className="font-bold">{customer} asked for changes:</span> {journey.plan.changeNote}
          </Notice>
        ) : null}
        {journey.quote?.responseNote ? (
          <Notice tone="warn">
            <span className="font-bold">{customer} on the quote:</span> {journey.quote.responseNote}
          </Notice>
        ) : null}

        {step === 'itinerary' ? (
          daysLocked(journey) ? (
            <Panel>
              <PanelHead title="Itinerary" hint={journey.plan.status === 'proposed' ? `Waiting for ${customer} to approve it.` : 'Approved by the customer.'}>
                <Badge>
                  <Lock className="size-3" aria-hidden />
                  Read only
                </Badge>
              </PanelHead>
              <DayList days={journey.days} />
            </Panel>
          ) : (
            <ItineraryEditor
              days={days}
              dirty={daysDirty}
              pending={pending}
              onDays={setDays}
              onSave={() => void run('days', () => saveItinerary(leadId, days.map(toDraft), false), 'Itinerary saved.')}
              onSend={() => setSending('itinerary')}
            />
          )
        ) : null}

        {step === 'quote' ? (
          journey.quote?.status === 'accepted' ? (
            <Panel>
              <PanelHead title="Quote" hint="Accepted by the customer.">
                <Badge tone="ok">Accepted</Badge>
              </PanelHead>
              <dl className="grid grid-cols-2 gap-6 p-5 sm:grid-cols-4">
                <Fact label="Customer price">{money(journey.quote.amount)}</Fact>
                <Fact label="Supplier cost">{money(journey.quote.dmcAmount) ?? 'Not recorded'}</Fact>
                <Fact label="Margin">{margin === null ? null : money(margin)}</Fact>
                <Fact label="Supplier">{journey.quote.dmcName}</Fact>
                <Fact label="Quote title">{journey.quote.title}</Fact>
              </dl>
            </Panel>
          ) : quoteOpen(journey) ? (
            <form
              className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
              onSubmit={(event) => {
                event.preventDefault()
                setSending('quote')
              }}
            >
              <Panel>
                <PanelHead title="Customer quote" hint={`What ${customer} sees.`}>
                  {journey.quote?.status === 'sent' ? <Badge tone="warn">Waiting for approval</Badge> : null}
                  {journey.quote?.status === 'declined' ? <Badge tone="bad">Changes requested</Badge> : null}
                </PanelHead>
                <div className="grid gap-5 p-5">
                  <Field label="Title" htmlFor="quote-title">
                    <Input id="quote-title" required value={quote.title} onChange={(event) => setQuote({ ...quote, title: event.target.value })} />
                  </Field>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Price" htmlFor="quote-amount">
                      <MoneyInput id="quote-amount" required value={quote.amount} onChange={(amount) => setQuote({ ...quote, amount })} />
                    </Field>
                    <Field label="Valid until" htmlFor="quote-until">
                      <Input id="quote-until" type="date" value={quote.validUntil ?? ''} onChange={(event) => setQuote({ ...quote, validUntil: event.target.value || null })} />
                    </Field>
                  </div>
                  <Field label="Summary" htmlFor="quote-summary">
                    <Textarea id="quote-summary" rows={3} value={quote.summary} onChange={(event) => setQuote({ ...quote, summary: event.target.value })} />
                  </Field>
                  <Field label="What’s included" htmlFor="quote-includes">
                    <Textarea id="quote-includes" rows={4} value={quote.includes} onChange={(event) => setQuote({ ...quote, includes: event.target.value })} />
                  </Field>
                </div>
              </Panel>
              <Panel>
                <PanelHead title="Supplier cost" hint="Only your team sees this.">
                  <Lock className="size-4 text-crm-faint" aria-hidden />
                </PanelHead>
                <div className="grid gap-5 p-5">
                  <Field label="Supplier or DMC" htmlFor="dmc-name">
                    <Input id="dmc-name" value={quote.dmcName ?? ''} onChange={(event) => setQuote({ ...quote, dmcName: event.target.value || null })} />
                  </Field>
                  <Field label="Cost" htmlFor="dmc-amount">
                    <MoneyInput id="dmc-amount" value={quote.dmcAmount} onChange={(dmcAmount) => setQuote({ ...quote, dmcAmount })} />
                  </Field>
                  <Field label="Internal note" htmlFor="dmc-note">
                    <Textarea id="dmc-note" rows={3} value={quote.dmcNote ?? ''} onChange={(event) => setQuote({ ...quote, dmcNote: event.target.value || null })} />
                  </Field>
                  <div className="flex items-baseline justify-between gap-4 border-t border-crm-line pt-4">
                    <span className="text-sm text-crm-soft">Margin</span>
                    {margin === null ? (
                      <span className="text-sm text-crm-faint">Add price and cost</span>
                    ) : (
                      <span className={cx('text-lg font-bold', margin < 0 ? 'text-crm-bad' : 'text-crm-ink')}>
                        {money(margin)}
                        {quote.amount ? <span className="ml-2 text-sm font-medium text-crm-soft">{Math.round((margin / quote.amount) * 100)}%</span> : null}
                      </span>
                    )}
                  </div>
                </div>
              </Panel>
              <SaveBar dirty={quoteDirty} className="lg:col-span-2">
                <Button busy={pending === 'quote'} disabled={pending !== null || !quoteDirty} onClick={() => void run('quote', () => saveTripQuote(leadId, quote, false), 'Quote saved.')}>
                  Save
                </Button>
                <Button type="submit" variant="primary" disabled={pending !== null}>
                  <Send className="size-4" aria-hidden />
                  {journey.quote?.status === 'sent' ? 'Send again' : 'Send quote'}
                </Button>
              </SaveBar>
            </form>
          ) : (
            <Locked title="The quote comes next" body="You can write it once the customer approves the itinerary." />
          )
        ) : null}

        {step === 'dates' ? (
          journey.quote?.status === 'accepted' ? (
            <DatesForm key={trip.start ?? ''} journey={journey} pending={pending === 'dates'} onSave={(start) => void run('dates', () => dateTrip(leadId, start), 'Dates added to every day.')} />
          ) : (
            <Locked title="Dates come after the quote" body="Set the start date once the customer accepts the quote." />
          )
        ) : null}

        {step === 'documents' ? (
          journey.plan.status === 'dated' && journey.quote?.status === 'accepted' ? (
            <Documents
              leadId={leadId}
              journey={journey}
              customer={customer}
              pending={pending === 'file'}
              onUpload={(kind, file) => run('file', () => uploadVoucher(leadId, kind, file), `${file.name} was added.`)}
            />
          ) : (
            <Locked title="Documents come last" body="Upload tickets, vouchers and visas once the trip has its dates." />
          )
        ) : null}
      </div>

      {sending ? (
        <ConfirmDialog
          title={sending === 'itinerary' ? `Send the itinerary to ${customer}?` : `Send the quote to ${customer}?`}
          body={
            <>
              An email goes to <span className="font-semibold break-all text-crm-ink">{trip.contactEmail}</span> with a link to read and approve it.
              {sending === 'itinerary' ? ' You cannot edit the days while they review it.' : quote.amount ? ` The price is ${money(quote.amount)}.` : ''}
            </>
          }
          action="Send"
          busy={pending === 'send'}
          onClose={() => setSending(null)}
          onConfirm={() => {
            const work =
              sending === 'itinerary'
                ? run('send', () => saveItinerary(leadId, days.map(toDraft), true), `Itinerary sent to ${customer}.`)
                : run('send', () => saveTripQuote(leadId, quote, true), `Quote sent to ${customer}.`)
            void work.then(() => setSending(null))
          }}
        />
      ) : null}
    </>
  )
}

function ItineraryEditor({
  days,
  dirty,
  pending,
  onDays,
  onSave,
  onSend,
}: {
  days: EditorDay[]
  dirty: boolean
  pending: string | null
  onDays: (next: (current: EditorDay[]) => EditorDay[]) => void
  onSave: () => void
  onSend: () => void
}) {
  const [count, setCount] = useState('5')

  if (days.length === 0) {
    return (
      <Panel>
        <EmptyState title="How long is the trip?" body="Start with the number of days. You can add, remove and reorder them later.">
          <form
            className="flex items-end gap-2 text-left"
            onSubmit={(event) => {
              event.preventDefault()
              onDays(() => Array.from({ length: Number(count) }, (_, index) => blankDay(index)))
            }}
          >
            <Field label="Days" htmlFor="day-count" className="w-24">
              <Input id="day-count" type="number" min={1} max={MAX_DAYS} required value={count} onChange={(event) => setCount(event.target.value)} />
            </Field>
            <Button type="submit" variant="primary">
              Start itinerary
            </Button>
          </form>
        </EmptyState>
      </Panel>
    )
  }

  const patchDay = (id: string, change: (day: EditorDay) => EditorDay) => onDays((current) => current.map((day) => (day.id === id ? change(day) : day)))
  const patchActivity = (dayId: string, id: string, patch: Partial<EditorActivity>) =>
    patchDay(dayId, (day) => ({ ...day, activities: day.activities.map((activity) => (activity.id === id ? { ...activity, ...patch } : activity)) }))

  function move(index: number, by: 1 | -1) {
    onDays((current) => {
      const next = [...current]
      const [day] = next.splice(index, 1)
      next.splice(index + by, 0, day!)
      return next
    })
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSend()
      }}
    >
      {days.map((day, index) => (
        <Panel key={day.id} aria-label={`Day ${index + 1}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-crm-line px-4 py-3 sm:px-5">
            <span className="shrink-0 rounded-md bg-crm-accent-soft px-2 py-1 text-[13px] font-bold text-crm-accent-strong">Day {index + 1}</span>
            <Input
              aria-label={`Day ${index + 1} title`}
              placeholder="Title for the day"
              value={day.title}
              onChange={(event) => patchDay(day.id, (item) => ({ ...item, title: event.target.value }))}
              className="order-last font-semibold sm:order-none sm:w-auto! sm:flex-1"
            />
            <span className="ml-auto flex">
              <IconButton label={`Move day ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>
                <ArrowUp className="size-4" aria-hidden />
              </IconButton>
              <IconButton label={`Move day ${index + 1} down`} disabled={index === days.length - 1} onClick={() => move(index, 1)}>
                <ArrowDown className="size-4" aria-hidden />
              </IconButton>
              <IconButton label={`Remove day ${index + 1}`} onClick={() => onDays((current) => current.filter((item) => item.id !== day.id))}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </span>
          </div>
          <div className="px-4 py-3 sm:px-5">
            <ul className="grid gap-3">
              {day.activities.map((activity, position) => (
                <li key={activity.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b border-crm-line pb-3 sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:border-b-0 sm:pb-0">
                  <Input
                    type="time"
                    aria-label={`Day ${index + 1}, activity ${position + 1} time`}
                    value={activity.time}
                    onChange={(event) => patchActivity(day.id, activity.id, { time: event.target.value })}
                  />
                  <Input
                    aria-label={`Day ${index + 1}, activity ${position + 1}`}
                    placeholder="Activity"
                    value={activity.title}
                    onChange={(event) => patchActivity(day.id, activity.id, { title: event.target.value })}
                    className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
                  />
                  <Input
                    aria-label={`Day ${index + 1}, activity ${position + 1} note`}
                    placeholder="Note for the customer"
                    value={activity.note}
                    onChange={(event) => patchActivity(day.id, activity.id, { note: event.target.value })}
                    className="col-span-2 row-start-3 sm:col-span-1 sm:row-start-auto"
                  />
                  <IconButton
                    label={`Remove activity ${position + 1} from day ${index + 1}`}
                    className="col-start-2 row-start-1 sm:col-start-auto sm:row-start-auto"
                    onClick={() => patchDay(day.id, (item) => ({ ...item, activities: item.activities.filter((entry) => entry.id !== activity.id) }))}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </li>
              ))}
            </ul>
            <Button
              variant="ghost"
              className={cx('-ml-3', day.activities.length > 0 && 'mt-2')}
              disabled={day.activities.length >= MAX_ACTIVITIES}
              onClick={() => patchDay(day.id, (item) => ({ ...item, activities: [...item.activities, { id: crypto.randomUUID(), time: '', title: '', note: '' }] }))}
            >
              <Plus className="size-4" aria-hidden />
              Add activity
            </Button>
          </div>
        </Panel>
      ))}
      <Button className="justify-self-start" disabled={days.length >= MAX_DAYS} onClick={() => onDays((current) => [...current, blankDay(current.length)])}>
        <Plus className="size-4" aria-hidden />
        Add day
      </Button>
      <SaveBar dirty={dirty}>
        <Button busy={pending === 'days'} disabled={pending !== null || !dirty} onClick={onSave}>
          Save draft
        </Button>
        <Button type="submit" variant="primary" disabled={pending !== null}>
          <Send className="size-4" aria-hidden />
          Send to customer
        </Button>
      </SaveBar>
    </form>
  )
}

/** Stays in reach at the bottom of a long form, above the phone navigation. */
function SaveBar({ dirty, className, children }: { dirty: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        'sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-3 rounded-xl border border-crm-line bg-crm-panel px-4 py-3 shadow-[0_8px_24px_rgb(20_27_43/0.1)] lg:bottom-4',
        className,
      )}
    >
      <p role="status" className="min-w-0 text-[13px] text-crm-soft sm:text-sm">
        {dirty ? 'Unsaved changes' : ''}
      </p>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

function DayList({ days }: { days: JourneyDay[] }) {
  return (
    <ol>
      {days.map((day, index) => (
        <li key={day.id} className="grid gap-x-6 gap-y-2 border-b border-crm-line px-5 py-5 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <div>
            <p className="text-[13px] font-bold text-crm-accent-strong">Day {index + 1}</p>
            {day.date ? <p className="text-[13px] text-crm-faint">{formatDay(day.date, true)}</p> : null}
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold">{day.title || `Day ${index + 1}`}</h3>
            {day.activities.length === 0 ? (
              <p className="mt-1 text-sm text-crm-faint">Nothing planned.</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {day.activities.map((activity) => (
                  <li key={activity.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] text-sm">
                    <span className="font-semibold text-crm-soft tabular-nums">{activity.time ?? ''}</span>
                    <span>
                      {activity.title}
                      {activity.note ? <span className="block text-[13px] text-crm-faint">{activity.note}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

function DatesForm({ journey, pending, onSave }: { journey: Journey; pending: boolean; onSave: (start: string) => void }) {
  const trip = journey.trip!
  const [start, setStart] = useState(trip.start ?? '')
  return (
    <Panel>
      <PanelHead
        title="Travel dates"
        hint={trip.start ? `${formatDay(trip.start, true)}${trip.end ? ` to ${formatDay(trip.end, true)}` : ''}` : `Pick the first day. The other ${Math.max(journey.days.length - 1, 0)} follow from it.`}
      />
      <form
        className="flex flex-wrap items-end gap-3 p-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          onSave(start)
        }}
      >
        <Field label="Start date" htmlFor="trip-start" className="w-52">
          <Input id="trip-start" type="date" required value={start} onChange={(event) => setStart(event.target.value)} />
        </Field>
        <Button type="submit" variant="primary" busy={pending} disabled={start === (trip.start ?? '')}>
          {trip.start ? 'Change dates' : 'Set dates'}
        </Button>
      </form>
    </Panel>
  )
}

function Documents({
  leadId,
  journey,
  customer,
  pending,
  onUpload,
}: {
  leadId: string
  journey: Journey
  customer: string
  pending: boolean
  onUpload: (kind: string, file: File) => Promise<boolean>
}) {
  const [kind, setKind] = useState<(typeof VOUCHER_KINDS)[number]>('flight')
  const [file, setFile] = useState<File | null>(null)
  const label = (id: string) => DOCUMENT_KINDS.find((item) => item.id === id)?.label ?? id

  return (
    <Panel>
      <PanelHead title="Documents" hint={`${customer} can download these.`} />
      {journey.documents.length > 0 ? (
        <ul>
          {journey.documents.map((document) => (
            <li key={document.id} className="flex items-center gap-3 border-b border-crm-line px-5 py-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-crm-sunken text-crm-soft">
                <FileText className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{document.name}</p>
                <p className="text-[13px] text-crm-faint">{label(document.kind)}</p>
              </div>
              <a
                href={`/api/crm/journey/file?lead=${leadId}&doc=${document.id}`}
                aria-label={`Download ${document.name}`}
                className="inline-flex size-11 items-center justify-center rounded-lg text-crm-soft hover:bg-crm-sunken hover:text-crm-ink"
              >
                <Download className="size-4" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="grid items-end gap-4 p-5 sm:grid-cols-[12rem_minmax(0,1fr)_auto]"
        onSubmit={(event) => {
          event.preventDefault()
          if (!file) return
          void onUpload(kind, file).then((ok) => {
            if (ok) setFile(null)
          })
        }}
      >
        <Field label="Type" htmlFor="voucher-kind">
          <Select id="voucher-kind" value={kind} onChange={(event) => setKind(event.target.value as (typeof VOUCHER_KINDS)[number])}>
            {VOUCHER_KINDS.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="min-w-0">
          <span className="mb-1.5 block text-[13px] font-semibold">File</span>
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-dashed border-crm-control px-3 text-sm text-crm-soft hover:border-crm-accent has-focus-visible:outline-2 has-focus-visible:outline-crm-accent sm:min-h-9">
            <Upload className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{file ? file.name : 'Choose a PDF or image, up to 8 MB'}</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null)
                // Cleared so the same file can be picked again after an upload.
                event.target.value = ''
              }}
            />
          </label>
        </div>
        <Button type="submit" variant="primary" busy={pending} disabled={!file}>
          Upload
        </Button>
      </form>
    </Panel>
  )
}

function Locked({ title, body }: { title: string; body: string }) {
  return (
    <Panel>
      <EmptyState icon={<Lock aria-hidden />} title={title} body={body} />
    </Panel>
  )
}

function MoneyInput({ id, value, required, onChange }: { id: string; value: number | null; required?: boolean; onChange: (value: number | null) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-crm-faint" aria-hidden>
        {currencySymbol}
      </span>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={required ? 1 : 0}
        step={1}
        required={required}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        className="pl-9 tabular-nums"
      />
    </div>
  )
}

function daysLocked(journey: Journey): boolean {
  return journey.plan.status !== 'draft' && journey.plan.status !== 'changes_requested'
}

function quoteOpen(journey: Journey): boolean {
  return (journey.plan.status === 'approved' || journey.plan.status === 'dated') && journey.quote?.status !== 'accepted'
}

function stepDone(journey: Journey, step: Step): boolean {
  if (step === 'itinerary') return journey.plan.status === 'approved' || journey.plan.status === 'dated'
  if (step === 'quote') return journey.quote?.status === 'accepted'
  if (step === 'dates') return journey.plan.status === 'dated'
  return journey.documents.some((document) => document.shared)
}

function currentStep(journey: Journey): Step {
  return STEPS.find((item) => !stepDone(journey, item.id))?.id ?? 'documents'
}

function tripStatus(journey: Journey): { label: string; tone: Tone } {
  if (journey.trip?.status === 'cancelled') return { label: 'Cancelled', tone: 'bad' }
  if (journey.plan.status === 'draft') return { label: 'Draft itinerary', tone: 'neutral' }
  if (journey.plan.status === 'proposed') return { label: 'Itinerary with customer', tone: 'warn' }
  if (journey.plan.status === 'changes_requested') return { label: 'Changes requested', tone: 'bad' }
  if (journey.quote?.status === 'sent') return { label: 'Quote with customer', tone: 'warn' }
  if (journey.quote?.status === 'declined') return { label: 'Quote needs changes', tone: 'bad' }
  if (journey.quote?.status !== 'accepted') return { label: 'Ready to quote', tone: 'accent' }
  if (journey.plan.status !== 'dated') return { label: 'Needs dates', tone: 'accent' }
  return stepDone(journey, 'documents') ? { label: 'Ready to travel', tone: 'ok' } : { label: 'Needs documents', tone: 'accent' }
}

function quoteFrom(journey: Journey | null): QuoteDraft {
  const quote = journey?.quote
  return {
    title: quote?.title ?? '',
    summary: quote?.summary ?? '',
    includes: quote?.includes ?? '',
    amount: quote?.amount ?? null,
    validUntil: quote?.validUntil ?? null,
    dmcName: quote?.dmcName ?? null,
    dmcAmount: quote?.dmcAmount ?? null,
    dmcNote: quote?.dmcNote ?? null,
  }
}

function toEditor(day: JourneyDay): EditorDay {
  return {
    id: day.id,
    title: day.title,
    activities: day.activities.map((activity) => ({ id: activity.id, time: activity.time ?? '', title: activity.title, note: activity.note })),
  }
}

function toDraft(day: EditorDay): DayDraft {
  return { ...day, activities: day.activities.map((activity) => ({ ...activity, time: activity.time || null })) }
}

function blankDay(index: number): EditorDay {
  return { id: crypto.randomUUID(), title: `Day ${index + 1}`, activities: [] }
}
