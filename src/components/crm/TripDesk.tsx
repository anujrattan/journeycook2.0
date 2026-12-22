import { motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowUp, Check, CheckCheck, Copy, Download, Eye, EyeOff, FileText, Lock, MessageCircle, Pencil, Plus, Printer, RotateCcw, Send, Trash2, Upload } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { DeskContact } from '../../../shared/contacts'
import type { CrmLead } from '../../../shared/crm'
import type { DayDraft, QuoteDraft } from '../../../shared/itinerary'
import { DOCUMENT_KINDS, TRIP_STATUSES, type DocumentKind, type Journey, type JourneyDay, type JourneyPayment, type PartyMember, type TripStatus } from '../../../shared/journey'
import { brand } from '../../config/brand'
import { DeskConflict, DeskMustChangePassword, DeskSignedOut, markMessagesRead } from '../../lib/crmClient'
import { currencySymbol, cx, formatDay, formatStamp, fullName, hueAt, money, whatsappHref, type Tone } from '../../lib/crmFormat'
import {
  createTripPortalLink,
  dateTrip,
  deleteDocument,
  loadTrip,
  reviseTripItinerary,
  reviseTripQuote,
  saveItinerary,
  saveTripParty,
  saveTripPayments,
  saveTripQuote,
  sendDeskTripMessage,
  toggleDocumentShare,
  updateTripMeta,
  uploadVoucher,
  type DeskTrip,
} from '../../lib/journeyClient'
import { openTripPrintView } from '../../lib/tripPrint'
import { daysFromTemplate, listTripTemplates } from '../../lib/tripTemplates'
import { ConfirmDialog, Modal } from './DeskModal'
import { TripPartyPanel } from './TripPartyPanel'
import { TripPaymentsPanel } from './TripPaymentsPanel'
import { Badge, Button, ButtonLink, EmptyState, Fact, Field, Highlight, IconButton, Input, Notice, Panel, PanelHead, Select, Skeleton, Textarea } from './ui'

type EditorActivity = { id: string; time: string; title: string; note: string }
type EditorDay = { id: string; title: string; activities: EditorActivity[] }
type Step = 'itinerary' | 'quote' | 'dates' | 'documents'

const MAX_DAYS = 21
const MAX_ACTIVITIES = 16
const STEPS: { id: Step; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'quote', label: 'Quote' },
  { id: 'dates', label: 'Dates' },
  { id: 'documents', label: 'Documents' },
]

export function TripDesk({
  leadId,
  contacts = [],
  onBack,
  onLead,
  onLocked,
  onDirty,
  onOpenLead,
}: {
  leadId: string
  contacts?: DeskContact[]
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
  const [party, setParty] = useState<PartyMember[]>([])
  const [payTotal, setPayTotal] = useState<number | null>(null)
  const [payPaid, setPayPaid] = useState<number | null>(null)
  const [payments, setPayments] = useState<JourneyPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null)
  const [sending, setSending] = useState<'itinerary' | 'quote' | null>(null)
  const [revising, setRevising] = useState<'itinerary' | 'quote' | null>(null)
  const [editingTrip, setEditingTrip] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [replyText, setReplyText] = useState('')

  const daysDirty = journey !== null && !daysLocked(journey) && JSON.stringify(days) !== JSON.stringify(journey.days.map(toEditor))
  const quoteDirty = journey !== null && quoteOpen(journey) && JSON.stringify(quote) !== JSON.stringify(quoteFrom(journey))
  const partyDirty = journey !== null && JSON.stringify(party) !== JSON.stringify(journey.party)
  const paymentsDirty =
    journey !== null &&
    (payTotal !== (journey.trip?.total ?? null) ||
      payPaid !== (journey.trip?.paid ?? null) ||
      JSON.stringify(payments) !== JSON.stringify(journey.payments))
  const dirty = daysDirty || quoteDirty || partyDirty || paymentsDirty

  const adopt = useEffectEvent((next: { journey: Journey; lead: CrmLead }) => {
    setJourney(next.journey)
    setLead(next.lead)
    setDays(next.journey.days.map(toEditor))
    setQuote(quoteFrom(next.journey))
    setParty(next.journey.party)
    setPayTotal(next.journey.trip?.total ?? null)
    setPayPaid(next.journey.trip?.paid ?? null)
    setPayments(next.journey.payments)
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
    else if (reason instanceof DeskConflict) setError(reason.message)
    else setError(reason instanceof Error ? reason.message : fallback)
  }

  /** Runs one save. Returns true when it worked. */
  async function run(key: string, work: () => Promise<DeskTrip>, done: string): Promise<boolean> {
    setPending(key)
    setError(null)
    setNotice(null)
    try {
      const result = await work()
      setJourney(result.journey)
      setLead(result.lead)
      setDays(result.journey.days.map(toEditor))
      setQuote(quoteFrom(result.journey))
      setParty(result.journey.party)
      setPayTotal(result.journey.trip?.total ?? null)
      setPayPaid(result.journey.trip?.paid ?? null)
      setPayments(result.journey.payments)
      onLead(result.lead)
      if (result.mailSent === false) {
        setNotice({
          text: `${done} Email was not sent (${result.mailError ?? 'unknown error'}). Use Copy link to share it manually.`,
          tone: 'warn',
        })
      } else {
        setNotice({ text: done, tone: 'ok' })
      }
      return true
    } catch (reason: unknown) {
      fail(reason, 'The changes did not save.')
      return false
    } finally {
      setPending(null)
    }
  }

  async function copyLink() {
    setPending('link')
    setError(null)
    try {
      const { url } = await createTripPortalLink(leadId)
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      setNotice({ text: 'Traveler portal link copied (valid for 30 minutes).', tone: 'ok' })
      window.setTimeout(() => setLinkCopied(false), 3000)
    } catch (reason: unknown) {
      fail(reason, 'The link could not be copied.')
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
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-20" />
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
  const waMessage = `Hi ${lead.firstName || customer}, here is an update on your ${brand.name} trip: ${trip.title}.`
  const whatsapp = lead.phone ? whatsappHref(lead.phone, waMessage) : null

  return (
    <>
      {back}
      <div className="crm-in mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] leading-tight font-semibold sm:text-[2rem]">{trip.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-crm-soft">
            <Badge tone={status.tone}>{status.label}</Badge>
            <button type="button" onClick={() => onOpenLead(lead.id)} className="min-h-11 cursor-pointer font-medium text-crm-accent-strong underline-offset-4 hover:underline sm:min-h-0">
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
        <div className="flex flex-wrap items-center gap-2">
          {whatsapp ? (
            <ButtonLink href={whatsapp} target="_blank" rel="noreferrer">
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </ButtonLink>
          ) : null}
          <Button
            disabled={pending !== null}
            onClick={() => {
              if (!openTripPrintView(lead, journey)) {
                setError('Allow pop-ups to open the printable PDF view.')
              }
            }}
          >
            <Printer className="size-4" aria-hidden />
            Print / PDF
          </Button>
          <Button disabled={pending !== null} busy={pending === 'link'} onClick={() => void copyLink()}>
            {linkCopied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {linkCopied ? 'Copied' : 'Copy link'}
          </Button>
          <Button disabled={pending !== null} onClick={() => setEditingTrip(true)}>
            <Pencil className="size-4" aria-hidden />
            Edit trip
          </Button>
        </div>
      </div>

      <nav aria-label="Trip steps" className="crm-in mt-6 grid grid-cols-4 gap-1 rounded-2xl bg-crm-panel p-1.5 shadow-crm-card">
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
                'relative isolate flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-1 text-[13px] font-medium transition-colors duration-200 sm:min-h-13 sm:flex-row sm:gap-2.5 sm:text-sm',
                active ? 'text-crm-accent-strong' : 'text-crm-soft hover:text-crm-ink',
              )}
            >
              {active ? <Highlight id="trip-step" className="rounded-xl bg-crm-accent-soft" /> : null}
              <span
                className={cx(
                  'inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold',
                  done ? 'bg-crm-ok-soft text-crm-ok' : index <= reached ? 'bg-crm-accent text-crm-on-accent' : 'bg-crm-sunken text-crm-faint',
                )}
              >
                {done ? <Check className="size-3.5" aria-hidden /> : index + 1}
              </span>
              {item.label}
              {done ? <span className="sr-only">, done</span> : null}
            </button>
          )
        })}
      </nav>

      <div className="crm-stagger mt-4 grid grid-cols-1 gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}
        {(lead.inbox?.unread ?? 0) > 0 ? (
          <Notice tone="accent">
            <span className="font-semibold">
              {lead.inbox!.unread === 1 ? `${customer} sent a message` : `${customer} sent ${lead.inbox!.unread} messages`} waiting for a reply.
            </span>{' '}
            <a href="#trip-messages" className="font-semibold underline underline-offset-2">
              Read and reply
            </a>
          </Notice>
        ) : null}
        {journey.plan.changeNote ? (
          <Notice tone="warn">
            <span className="font-semibold">{customer} asked for changes:</span> {journey.plan.changeNote}
          </Notice>
        ) : null}
        {journey.quote?.responseNote ? (
          <Notice tone="warn">
            <span className="font-semibold">{customer} on the quote:</span> {journey.quote.responseNote}
          </Notice>
        ) : null}

        {step === 'itinerary' ? (
          daysLocked(journey) ? (
            <Panel>
              <PanelHead title="Itinerary" hint={`Approved by ${customer}. Reopen it to change the days.`}>
                <div className="flex items-center gap-2">
                  <Badge>
                    <Lock className="size-3" aria-hidden />
                    Read only
                  </Badge>
                  <Button disabled={pending !== null} onClick={() => setRevising('itinerary')}>
                    <RotateCcw className="size-3.5" aria-hidden />
                    Revise
                  </Button>
                </div>
              </PanelHead>
              <DayList days={journey.days} />
            </Panel>
          ) : (
            <ItineraryEditor
              days={days}
              dirty={daysDirty}
              pending={pending}
              withTraveler={journey.plan.status === 'proposed' ? customer : null}
              onDays={setDays}
              onSave={() =>
                void run(
                  'days',
                  () => saveItinerary(leadId, days.map(toDraft), false, lead.updatedAt),
                  journey.plan.status === 'proposed' ? `Itinerary updated. ${customer} sees the new days on their dashboard now.` : 'Itinerary saved.',
                )
              }
              onSend={() => setSending('itinerary')}
            />
          )
        ) : null}

        {step === 'quote' ? (
          journey.quote?.status === 'accepted' ? (
            <Panel>
              <PanelHead title="Quote" hint="Accepted by the customer.">
                <div className="flex items-center gap-2">
                  <Badge tone="ok">Accepted</Badge>
                  <Button disabled={pending !== null} onClick={() => setRevising('quote')}>
                    <RotateCcw className="size-3.5" aria-hidden />
                    Revise
                  </Button>
                </div>
              </PanelHead>
              <dl className="grid grid-cols-2 gap-6 p-5 sm:grid-cols-4">
                <Fact label="Customer price">{money(journey.quote.amount)}</Fact>
                <Fact label="Supplier cost">{money(journey.quote.dmcAmount) ?? 'Not recorded'}</Fact>
                <Fact label="Margin">{margin === null ? null : money(margin)}</Fact>
                <Fact label="Supplier">{journey.quote.dmcName}</Fact>
                <Fact label="Quote title">{journey.quote.title}</Fact>
                <Fact label="Valid until">{journey.quote.validUntil ? formatDay(journey.quote.validUntil, true) : null}</Fact>
              </dl>
              {journey.quote.summary || journey.quote.includes || journey.quote.dmcNote ? (
                <div className="grid gap-4 mx-5 border-t border-crm-line py-5 text-sm">
                  {journey.quote.summary ? (
                    <div>
                      <p className="text-[13px] text-crm-faint">Summary</p>
                      <p className="mt-1 whitespace-pre-wrap text-crm-ink">{journey.quote.summary}</p>
                    </div>
                  ) : null}
                  {journey.quote.includes ? (
                    <div>
                      <p className="text-[13px] text-crm-faint">What’s included</p>
                      <p className="mt-1 whitespace-pre-wrap text-crm-ink">{journey.quote.includes}</p>
                    </div>
                  ) : null}
                  {journey.quote.dmcNote ? (
                    <div>
                      <p className="text-[13px] text-crm-faint">Internal supplier note</p>
                      <p className="mt-1 whitespace-pre-wrap text-crm-soft">{journey.quote.dmcNote}</p>
                    </div>
                  ) : null}
                </div>
              ) : null}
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
                <div className="grid gap-5 px-5 pt-1 pb-5">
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
                <div className="grid gap-5 px-5 pt-1 pb-5">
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
                      <span className={cx('crm-figure text-xl font-semibold', margin < 0 ? 'text-crm-bad' : 'text-crm-ink')}>
                        {money(margin)}
                        {quote.amount ? <span className="ml-2 text-sm font-medium text-crm-soft">{Math.round((margin / quote.amount) * 100)}%</span> : null}
                      </span>
                    )}
                  </div>
                </div>
              </Panel>
              <SaveBar dirty={quoteDirty} className="lg:col-span-2">
                <Button busy={pending === 'quote'} disabled={pending !== null || !quoteDirty} onClick={() => void run('quote', () => saveTripQuote(leadId, quote, false, lead.updatedAt), 'Quote saved.')}>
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
            <DatesForm key={trip.start ?? ''} journey={journey} pending={pending === 'dates'} onSave={(start) => void run('dates', () => dateTrip(leadId, start, lead.updatedAt), 'Dates added to every day.')} />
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
              onUpload={(kind, file, shared) => run('file', () => uploadVoucher(leadId, kind, file, shared), `${file.name} was added.`)}
              onToggleShare={(docId, shared) =>
                void run('file', () => toggleDocumentShare(leadId, docId, shared), shared ? 'Document shared with traveler.' : 'Document hidden from traveler.')
              }
              onDelete={(docId, name) => run('file', () => deleteDocument(leadId, docId), `${name} was removed.`)}
            />
          ) : (
            <Locked title="Documents come last" body="Upload tickets, vouchers and visas once the trip has its dates." />
          )
        ) : null}

        <TripPartyPanel
          members={party}
          contactEmail={trip.contactEmail}
          contacts={contacts}
          dirty={partyDirty}
          busy={pending === 'party'}
          onChange={setParty}
          onSave={() => void run('party', () => saveTripParty(leadId, party, lead.updatedAt), 'Travelers saved.')}
        />

        <TripPaymentsPanel
          total={payTotal}
          paid={payPaid}
          quoteAmount={journey.quote?.amount ?? null}
          payments={payments}
          dirty={paymentsDirty}
          busy={pending === 'payments'}
          onChangeTotal={setPayTotal}
          onChangePaid={setPayPaid}
          onChangePayments={setPayments}
          onSave={() =>
            void run('payments', () => saveTripPayments(leadId, { total: payTotal, paid: payPaid, payments }, lead.updatedAt), 'Payments updated.')
          }
        />

        <Panel id="trip-messages" aria-label="Traveler messages" className="scroll-mt-24">
          <PanelHead title="Messages" count={journey.messages.length}>
            {(lead.inbox?.unread ?? 0) > 0 ? (
              <div className="flex items-center gap-2">
                <Badge tone="warn">Needs reply</Badge>
                <Button
                  busy={pending === 'handled'}
                  disabled={pending !== null}
                  onClick={() => {
                    setPending('handled')
                    markMessagesRead(leadId)
                      .then((next) => {
                        setLead(next)
                        onLead(next)
                      })
                      .catch((reason: unknown) => fail(reason, 'The messages could not be marked handled.'))
                      .finally(() => setPending(null))
                  }}
                >
                  <CheckCheck className="size-4" aria-hidden />
                  Mark handled
                </Button>
              </div>
            ) : null}
          </PanelHead>
          <div className="grid gap-4 px-5 pt-1 pb-5">
            {journey.messages.length === 0 ? (
              <p className="text-sm text-crm-soft">No messages yet.</p>
            ) : (
              <ul className="grid gap-3">
                {journey.messages.map((msg) => (
                  <li
                    key={msg.id}
                    className={cx(
                      'crm-in max-w-[80%] rounded-2xl px-4 py-3 text-sm',
                      msg.sender === 'desk' ? 'ml-auto rounded-br-md bg-crm-deep text-white' : 'mr-auto rounded-bl-md bg-crm-sunken text-crm-ink',
                    )}
                  >
                    <p className={cx('text-xs', msg.sender === 'desk' ? 'opacity-80' : 'text-crm-faint')}>
                      {msg.senderName} · {formatStamp(msg.at)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap">{msg.text}</p>
                  </li>
                ))}
              </ul>
            )}
            <form
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                const trimmed = replyText.trim()
                if (!trimmed) return
                void run('message', () => sendDeskTripMessage(leadId, trimmed, lead.updatedAt), 'Message sent to traveler.').then((ok) => {
                  if (ok) setReplyText('')
                })
              }}
            >
              <Textarea
                rows={2}
                maxLength={2000}
                aria-label="Reply to traveler"
                placeholder={`Write a message to ${customer}…`}
                value={replyText}
                onChange={(event) => setReplyText(event.target.value)}
              />
              <div className="flex justify-end">
                <Button type="submit" variant="primary" busy={pending === 'message'} disabled={!replyText.trim()}>
                  <Send className="size-4" aria-hidden />
                  Send message
                </Button>
              </div>
            </form>
          </div>
        </Panel>
      </div>

      {editingTrip ? (
        <EditTripModal
          trip={trip}
          busy={pending === 'trip'}
          onClose={() => setEditingTrip(false)}
          onSave={async (patch) => {
            const ok = await run('trip', () => updateTripMeta(leadId, patch, lead.updatedAt), 'Trip details updated.')
            if (ok) setEditingTrip(false)
          }}
        />
      ) : null}

      {revising ? (
        <ConfirmDialog
          title={revising === 'itinerary' ? 'Reopen the itinerary for editing?' : 'Reopen the quote for editing?'}
          body={
            revising === 'itinerary'
              ? 'Your existing days stay intact. Send it again once your edits are ready for the customer to approve.'
              : 'Your existing figures and notes stay intact. Send it again once your changes are ready for the customer to approve.'
          }
          action="Reopen"
          busy={pending === 'revise'}
          onClose={() => setRevising(null)}
          onConfirm={() => {
            const work =
              revising === 'itinerary'
                ? run('revise', () => reviseTripItinerary(leadId, lead.updatedAt), 'Itinerary reopened for editing.')
                : run('revise', () => reviseTripQuote(leadId, lead.updatedAt), 'Quote reopened for editing.')
            void work.then(() => setRevising(null))
          }}
        />
      ) : null}

      {sending ? (
        <ConfirmDialog
          title={sending === 'itinerary' ? `Send the itinerary to ${customer}?` : `Send the quote to ${customer}?`}
          body={
            <>
              An email goes to <span className="font-semibold break-all text-crm-ink">{trip.contactEmail}</span> with a link to read and approve it.
              {sending === 'itinerary' ? ' You can keep editing the days until they approve it.' : quote.amount ? ` The price is ${money(quote.amount)}.` : ''}
            </>
          }
          action="Send"
          busy={pending === 'send'}
          onClose={() => setSending(null)}
          onConfirm={() => {
            const work =
              sending === 'itinerary'
                ? run('send', () => saveItinerary(leadId, days.map(toDraft), true, lead.updatedAt), `Itinerary sent to ${customer}.`)
                : run('send', () => saveTripQuote(leadId, quote, true, lead.updatedAt), `Quote sent to ${customer}.`)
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
  withTraveler,
  onDays,
  onSave,
  onSend,
}: {
  days: EditorDay[]
  dirty: boolean
  pending: string | null
  /** The traveler's name while the itinerary waits for their approval. */
  withTraveler: string | null
  onDays: (next: (current: EditorDay[]) => EditorDay[]) => void
  onSave: () => void
  onSend: () => void
}) {
  const [count, setCount] = useState('5')
  const [templateSlug, setTemplateSlug] = useState('')
  const [confirmTemplate, setConfirmTemplate] = useState(false)
  const templates = useMemo(() => listTripTemplates(), [])

  function applySelectedTemplate() {
    const picked = templates.find((item) => item.slug === templateSlug)
    if (!picked) return
    onDays(() => daysFromTemplate(picked.pkg))
    setConfirmTemplate(false)
  }

  if (days.length === 0) {
    return (
      <Panel>
        <EmptyState title="How long is the trip?" body="Start blank, or copy a route from your packages.">
          <div className="grid w-full max-w-lg gap-4 text-left">
            <form
              className="flex items-end gap-2"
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
            <div className="flex flex-wrap items-end gap-2 border-t border-crm-line pt-4">
              <Field label="Or start from template" htmlFor="trip-template" className="min-w-0 flex-1">
                <Select id="trip-template" value={templateSlug} onChange={(event) => setTemplateSlug(event.target.value)}>
                  <option value="">Choose a catalog package…</option>
                  {templates.map((tpl) => (
                    <option key={tpl.slug} value={tpl.slug}>
                      {tpl.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Button disabled={!templateSlug} onClick={() => applySelectedTemplate()}>
                Load template
              </Button>
            </div>
          </div>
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
      className="grid min-w-0 grid-cols-1 gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (withTraveler) {
          if (dirty) onSave()
        } else onSend()
      }}
    >
      {withTraveler ? (
        <Notice tone="accent">
          <span className="font-semibold">With {withTraveler} for approval.</span> Saved changes reach their dashboard straight away.
        </Notice>
      ) : null}
      {days.map((day, index) => (
        <motion.div key={day.id} layout="position" transition={{ type: 'spring', stiffness: 420, damping: 38 }}>
        <Panel aria-label={`Day ${index + 1}`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-4 pb-1 sm:px-5">
            <span data-hue={hueAt(index)} className="crm-soft-hue shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold">Day {index + 1}</span>
            <Input
              quiet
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
                    quiet
                    type="time"
                    aria-label={`Day ${index + 1}, activity ${position + 1} time`}
                    value={activity.time}
                    onChange={(event) => patchActivity(day.id, activity.id, { time: event.target.value })}
                  />
                  <Input
                    quiet
                    aria-label={`Day ${index + 1}, activity ${position + 1}`}
                    placeholder="Activity"
                    value={activity.title}
                    onChange={(event) => patchActivity(day.id, activity.id, { title: event.target.value })}
                    className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"
                  />
                  <Input
                    quiet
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
        </motion.div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={days.length >= MAX_DAYS} onClick={() => onDays((current) => [...current, blankDay(current.length)])}>
          <Plus className="size-4" aria-hidden />
          Add day
        </Button>
        <Select
          aria-label="Replace days with catalog template"
          value={templateSlug}
          onChange={(event) => setTemplateSlug(event.target.value)}
          className="w-auto! max-w-xs"
        >
          <option value="">Load from template…</option>
          {templates.map((tpl) => (
            <option key={tpl.slug} value={tpl.slug}>
              {tpl.label}
            </option>
          ))}
        </Select>
        {templateSlug ? (
          <Button onClick={() => setConfirmTemplate(true)}>
            Replace days
          </Button>
        ) : null}
      </div>
      {confirmTemplate ? (
        <ConfirmDialog
          title="Replace current days with template?"
          body="This replaces the days currently in the editor with the selected catalog route. Nothing is saved until you click Save draft or Send."
          action="Replace days"
          danger
          onClose={() => setConfirmTemplate(false)}
          onConfirm={applySelectedTemplate}
        />
      ) : null}
      <SaveBar dirty={dirty}>
        {withTraveler ? (
          <Button variant="primary" busy={pending === 'days'} disabled={pending !== null || !dirty} onClick={onSave}>
            Save changes
          </Button>
        ) : (
          <>
            <Button busy={pending === 'days'} disabled={pending !== null || !dirty} onClick={onSave}>
              Save draft
            </Button>
            <Button type="submit" variant="primary" disabled={pending !== null}>
              <Send className="size-4" aria-hidden />
              Send to customer
            </Button>
          </>
        )}
      </SaveBar>
    </form>
  )
}

/** Stays in reach at the bottom of a long form, above the phone navigation. */
function SaveBar({ dirty, className, children }: { dirty: boolean; className?: string; children: ReactNode }) {
  return (
    <div
      className={cx(
        'sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl bg-crm-panel/90 px-4 py-3 shadow-crm-float backdrop-blur-xl lg:bottom-4',
        className,
      )}
    >
      <p role="status" className="min-w-0 text-[13px] text-crm-soft sm:text-sm">
        {dirty ? (
          <span className="flex items-center gap-2">
            <span className="crm-ping relative size-2 rounded-full bg-crm-warn" aria-hidden />
            Unsaved changes
          </span>
        ) : null}
      </p>
      <div className="ml-auto flex gap-2">{children}</div>
    </div>
  )
}

function DayList({ days }: { days: JourneyDay[] }) {
  return (
    <ol>
      {days.map((day, index) => (
        <li key={day.id} className="grid gap-x-6 gap-y-2 border-b border-crm-line/70 px-5 py-5 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <div>
            <p className="text-[13px] font-semibold text-crm-accent-strong">Day {index + 1}</p>
            {day.date ? <p className="text-[13px] text-crm-faint">{formatDay(day.date, true)}</p> : null}
          </div>
          <div className="min-w-0">
            <h3 className="text-[15px] font-semibold">{day.title || `Day ${index + 1}`}</h3>
            {day.activities.length === 0 ? (
              <p className="mt-1 text-sm text-crm-faint">Nothing planned.</p>
            ) : (
              <ul className="mt-2 grid gap-2">
                {day.activities.map((activity) => (
                  <li key={activity.id} className="grid grid-cols-[3.5rem_minmax(0,1fr)] text-sm">
                    <span className="font-medium text-crm-accent-strong tabular-nums">{activity.time ?? ''}</span>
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

function EditTripModal({
  trip,
  busy,
  onSave,
  onClose,
}: {
  trip: NonNullable<Journey['trip']>
  busy: boolean
  onSave: (patch: { status: TripStatus; title: string; destination: string | null }) => Promise<void>
  onClose: () => void
}) {
  const [title, setTitle] = useState(trip.title)
  const [destination, setDestination] = useState(trip.destination ?? '')
  const [status, setStatus] = useState<TripStatus>(trip.status)

  return (
    <Modal
      title="Edit trip"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="edit-trip-form" variant="primary" busy={busy}>
            Save trip
          </Button>
        </div>
      }
    >
      <form
        id="edit-trip-form"
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!title.trim()) return
          void onSave({ status, title: title.trim(), destination: destination.trim() || null })
        }}
      >
        <Field label="Trip title" htmlFor="edit-trip-title">
          <Input id="edit-trip-title" required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
        </Field>
        <Field label="Destination" htmlFor="edit-trip-destination">
          <Input id="edit-trip-destination" maxLength={120} value={destination} onChange={(event) => setDestination(event.target.value)} />
        </Field>
        <Field label="Trip status" htmlFor="edit-trip-status">
          <Select id="edit-trip-status" value={status} onChange={(event) => setStatus(event.target.value as TripStatus)}>
            {TRIP_STATUSES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
      </form>
    </Modal>
  )
}

function Documents({
  leadId,
  journey,
  customer,
  pending,
  onUpload,
  onToggleShare,
  onDelete,
}: {
  leadId: string
  journey: Journey
  customer: string
  pending: boolean
  onUpload: (kind: string, file: File, shared: boolean) => Promise<boolean>
  onToggleShare: (docId: string, shared: boolean) => void
  onDelete: (docId: string, name: string) => Promise<boolean>
}) {
  const [kind, setKind] = useState<DocumentKind>('flight')
  const [file, setFile] = useState<File | null>(null)
  const [shared, setShared] = useState(true)
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null)
  const label = (id: string) => DOCUMENT_KINDS.find((item) => item.id === id)?.label ?? id

  return (
    <Panel>
      <PanelHead title="Documents" />
      {journey.documents.length > 0 ? (
        <ul>
          {journey.documents.map((document) => (
            <li key={document.id} className="flex items-center gap-3 border-b border-crm-line/70 px-5 py-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-crm-accent-soft text-crm-accent-strong">
                <FileText className="size-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{document.name}</p>
                <p className="flex flex-wrap items-center gap-2 text-[13px] text-crm-faint">
                  <span>{label(document.kind)}</span>
                  <span>·</span>
                  <span className={document.shared ? 'text-crm-ok' : 'text-crm-faint'}>{document.shared ? 'Shared' : 'Hidden'}</span>
                </p>
              </div>
              <IconButton
                label={document.shared ? `Hide ${document.name} from traveler` : `Share ${document.name} with traveler`}
                disabled={pending}
                onClick={() => onToggleShare(document.id, !document.shared)}
              >
                {document.shared ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
              </IconButton>
              <a
                href={`/api/crm/journey/file?lead=${leadId}&doc=${document.id}`}
                aria-label={`Download ${document.name}`}
                className="inline-flex size-11 items-center justify-center rounded-[10px] text-crm-soft transition-colors duration-200 hover:bg-crm-accent-soft hover:text-crm-accent-strong sm:size-9"
              >
                <Download className="size-4" aria-hidden />
              </a>
              <IconButton
                label={`Remove ${document.name}`}
                disabled={pending}
                className="hover:text-crm-bad!"
                onClick={() => setRemoving({ id: document.id, name: document.name })}
              >
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="grid gap-4 p-5"
        onSubmit={(event) => {
          event.preventDefault()
          if (!file) return
          void onUpload(kind, file, shared).then((ok) => {
            if (ok) setFile(null)
          })
        }}
      >
        <div className="grid items-end gap-4 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
          <Field label="Type" htmlFor="voucher-kind">
            <Select id="voucher-kind" value={kind} onChange={(event) => setKind(event.target.value as DocumentKind)}>
              {DOCUMENT_KINDS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="min-w-0">
            <span className="mb-1.5 block text-[13px] font-medium text-crm-soft">File</span>
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[10px] border border-dashed border-crm-control px-3 text-sm text-crm-soft transition-colors duration-200 hover:border-crm-accent hover:bg-crm-accent-soft hover:text-crm-accent-strong has-focus-visible:outline-2 has-focus-visible:outline-crm-accent sm:min-h-9">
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
        </div>
        <label className="inline-flex min-h-9 cursor-pointer items-center gap-2.5 text-sm font-medium text-crm-soft">
          <input type="checkbox" className="size-4 accent-crm-accent-strong" checked={shared} onChange={(event) => setShared(event.target.checked)} />
          Share with {customer} right away
        </label>
      </form>
      {removing ? (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          body="This permanently deletes the file from this trip and removes it from the traveler portal."
          action="Remove"
          danger
          busy={pending}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            const target = removing
            void onDelete(target.id, target.name).then(() => setRemoving(null))
          }}
        />
      ) : null}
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

/** Days stay editable until the traveler approves them. */
function daysLocked(journey: Journey): boolean {
  return journey.plan.status === 'approved' || journey.plan.status === 'dated'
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
