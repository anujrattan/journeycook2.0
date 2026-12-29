import { motion } from 'framer-motion'
import { ArrowDown, ArrowLeft, ArrowUp, Check, CheckCheck, ChevronDown, Copy, Eye, FileText, ImageOff, Lock, MessageCircle, Palette, Pencil, Plus, Printer, RotateCcw, Send, Trash2 } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { DeskContact } from '../../../shared/contacts'
import type { CrmLead } from '../../../shared/crm'
import type { DayDraft, QuoteDraft } from '../../../shared/itinerary'
import { bookingsShared, cleanTime, TRIP_STATUSES, type Journey, type JourneyDay, type JourneyPayment, type PartyMember, type TripBrochure, type TripStatus } from '../../../shared/journey'
import { brand } from '../../config/brand'
import { HOUSE_LOOK } from '../../data/tripLooks'
import { useBusiness } from '../../lib/business'
import { DeskConflict, DeskMustChangePassword, DeskSignedOut, markMessagesRead } from '../../lib/crmClient'
import { ago, currencySymbol, cx, formatDay, formatStamp, fullName, hueAt, money, whatsappHref, type Tone } from '../../lib/crmFormat'
import {
  createTripPortalLink,
  dateTrip,
  deleteDocument,
  loadTrip,
  reviseTripItinerary,
  reviseTripQuote,
  saveDocumentNote,
  saveItinerary,
  saveTripParty,
  saveTripPayments,
  saveTripQuote,
  sendDeskTripMessage,
  toggleDocumentShare,
  updateTripMeta,
  uploadTripImage,
  uploadVoucher,
  type DeskTrip,
} from '../../lib/journeyClient'
import { say } from '../../lib/deskToast'
import { fetchFinance, type Finance } from '../../lib/financeClient'
import { previewTrip } from '../../lib/itineraryHtml'
import { coverFor, dayPhotos, looksFor, photoUrl, type DayPhoto } from '../../lib/tripLook'
import { openTripPrintView } from '../../lib/tripPrint'
import { daysFromTemplate, listTripTemplates } from '../../lib/tripTemplates'
import { BrochureDrawer } from './BrochureDrawer'
import { ConfirmDialog, Modal } from './DeskModal'
import { ItineraryPreview } from './ItineraryPreview'
import { PayLinks } from './PayLinks'
import { PhotoPicker } from './PhotoPicker'
import { TripDocuments } from './TripDocuments'
import { TripInvoices } from './TripInvoices'
import { TripPartyPanel } from './TripPartyPanel'
import { TripPaymentsPanel } from './TripPaymentsPanel'
import { Badge, Button, ButtonLink, EmptyState, Fact, Field, Highlight, IconButton, Input, Notice, Panel, PanelHead, Select, Skeleton, Textarea } from './ui'

type EditorActivity = { id: string; time: string; title: string; note: string }
type EditorDay = { id: string; title: string; photo: string | null; intro: string; stay: string; meals: string; tip: string; activities: EditorActivity[] }
type Step = 'itinerary' | 'quote' | 'dates' | 'documents'

const MAX_DAYS = 21
const MAX_ACTIVITIES = 16
/** Saves that do not touch the days, quote, travelers or payments. Whatever else is half written on the page stays. */
const KEEPS_EDITS = ['file', 'trip', 'message']
const STEPS: { id: Step; label: string }[] = [
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'quote', label: 'Quote' },
  { id: 'dates', label: 'Dates' },
  { id: 'documents', label: 'Documents' },
]

export function TripDesk({
  leadId,
  contacts = [],
  admin,
  onInvoice,
  onBack,
  onLead,
  onLocked,
  onDirty,
  onOpenLead,
}: {
  leadId: string
  contacts?: DeskContact[]
  /** Admins also get invoices and payments. */
  admin: boolean
  /** Opens an invoice, or a new one for this trip. */
  onInvoice: (id: string | null) => void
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
  const [sending, setSending] = useState<'itinerary' | 'quote' | null>(null)
  const [revising, setRevising] = useState<'itinerary' | 'quote' | null>(null)
  const [editingTrip, setEditingTrip] = useState(false)
  const [previewing, setPreviewing] = useState(false)
  const [designing, setDesigning] = useState(false)
  /** Pictures added since the page opened. */
  const [added, setAdded] = useState<string[]>([])
  const business = useBusiness()
  const [linkCopied, setLinkCopied] = useState(false)
  const [replyText, setReplyText] = useState('')
  const [finance, setFinance] = useState<Finance | null>(null)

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

  // The trip works without this, so a failure only leaves the invoices out.
  useEffect(() => {
    if (!admin) return
    let gone = false
    fetchFinance()
      .then((next) => {
        if (!gone) setFinance(next)
      })
      .catch(() => undefined)
    return () => {
      gone = true
    }
  }, [admin])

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
    try {
      const result = await work()
      setJourney(result.journey)
      setLead(result.lead)
      if (!KEEPS_EDITS.includes(key)) {
        setDays(result.journey.days.map(toEditor))
        setQuote(quoteFrom(result.journey))
        setParty(result.journey.party)
        setPayTotal(result.journey.trip?.total ?? null)
        setPayPaid(result.journey.trip?.paid ?? null)
        setPayments(result.journey.payments)
      }
      onLead(result.lead)
      if (result.mailSent === false) {
        say(`${done} Email was not sent (${result.mailError ?? 'unknown error'}). Use Copy link to share it manually.`, 'warn')
      } else {
        say(done)
      }
      return true
    } catch (reason: unknown) {
      fail(reason, 'The changes did not save.')
      return false
    } finally {
      setPending(null)
    }
  }

  /** Takes in a payment made elsewhere without moving the person to another step. */
  function adoptPaid(next: DeskTrip) {
    setJourney(next.journey)
    setLead(next.lead)
    setPayTotal(next.journey.trip?.total ?? null)
    setPayPaid(next.journey.trip?.paid ?? null)
    setPayments(next.journey.payments)
    onLead(next.lead)
  }

  async function copyLink() {
    setPending('link')
    setError(null)
    try {
      const { url } = await createTripPortalLink(leadId)
      await navigator.clipboard.writeText(url)
      setLinkCopied(true)
      say('Traveler portal link copied (valid for 30 minutes).')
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
  const locked = daysLocked(journey)
  const withTraveler = journey.plan.status === 'proposed'
  // The customer's own copy, with the days as they stand in the editor.
  const shown = previewTrip(leadId, journey, locked ? null : days.map(toDraft))
  const looks = looksFor(shown)
  const cover = coverFor(shown)
  const own = [...new Set([...added, trip.brochure.cover, ...trip.brochure.hotels.map((hotel) => hotel.photo), ...(locked ? journey.days : days).map((day) => day.photo)])].filter((id): id is string => id?.startsWith('own-') ?? false)
  const addPicture = async (file: File, kind: 'photo' | 'logo') => {
    const id = await uploadTripImage(leadId, file, kind)
    if (kind === 'photo') setAdded((current) => [...current, id])
    return id
  }
  const canPreview = locked ? journey.days.length > 0 : days.length > 0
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
          {canPreview ? (
            <Button disabled={pending !== null} onClick={() => setPreviewing(true)}>
              <Eye className="size-4" aria-hidden />
              Preview
            </Button>
          ) : null}
          <Button
            disabled={pending !== null}
            onClick={() => {
              if (!openTripPrintView(lead, journey, business)) {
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
        {(lead.inbox?.unread ?? 0) > 0 ? (
          <MessageAlert
            customer={customer}
            inbox={lead.inbox!}
            onReply={() => {
              const box = document.getElementById('trip-reply')
              document.getElementById('trip-messages')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' })
              box?.focus({ preventScroll: true })
            }}
          />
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

        {step === 'itinerary' && canPreview ? (
          <Panel aria-label="How the itinerary looks" className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5">
            <img src={photoUrl(cover.id, 360)} alt="" className="h-16 w-24 shrink-0 rounded-xl bg-crm-sunken object-cover" />
            <div className="min-w-0 flex-1 basis-40">
              <p className="flex items-center gap-2 text-[15px] font-semibold">
                <span className="size-3 shrink-0 rounded-full" style={{ background: (looks[0] ?? HOUSE_LOOK).accent }} aria-hidden />
                {looks[0] ? `${looks[0].name} theme` : 'House theme'}
              </p>
              <p className="mt-0.5 text-[13px] text-crm-soft">
                {[trip.brochure.style === 'dark' ? 'Midnight pages' : 'Ivory pages', trip.brochure.clientLogo ? 'customer logo' : '', trip.brochure.joint ? 'joint logo' : '', trip.brochure.hotels.length ? `${trip.brochure.hotels.length} ${trip.brochure.hotels.length === 1 ? 'hotel' : 'hotels'}` : ''].filter(Boolean).join(', ')}
              </p>
            </div>
            <div className="flex gap-2">
              <Button busy={pending === 'trip'} disabled={pending !== null} onClick={() => setDesigning(true)}>
                <Palette className="size-4" aria-hidden />
                Edit design
              </Button>
            </div>
          </Panel>
        ) : null}

        {step === 'itinerary' ? (
          locked ? (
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
              photos={dayPhotos({ ...shown, days })}
              looks={looks.map((look) => look.name)}
              own={own}
              onPicture={(file) => addPicture(file, 'photo')}
              withTraveler={withTraveler ? customer : null}
              onDays={setDays}
              onSave={() =>
                void run(
                  'days',
                  () => saveItinerary(leadId, days.map(toDraft), false, lead.updatedAt),
                  journey.plan.status === 'proposed' ? `Itinerary updated. ${customer} sees the new days on their dashboard now.` : 'Itinerary saved.',
                )
              }
              onSend={() => setSending('itinerary')}
              onPreview={() => setPreviewing(true)}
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
              className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]"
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
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
          <TripDocuments
            leadId={leadId}
            journey={journey}
            customer={customer}
            pending={pending === 'file'}
            onUpload={(file, kind, shared, email) => run('file', () => uploadVoucher(leadId, kind, file, shared, email), shared ? `${file.name} is on ${customer}’s dashboard.` : `${file.name} is saved and kept back.`)}
            onShare={(document, shared) =>
              void run('file', () => toggleDocumentShare(leadId, document.id, shared), shared ? `${document.name} is on ${customer}’s dashboard.` : `${document.name} is kept back. ${customer} no longer sees it.`)
            }
            onNote={(document, note) => run('file', () => saveDocumentNote(leadId, document.id, note), 'Reason saved.')}
            onDelete={(document) => run('file', () => deleteDocument(leadId, document.id), `${document.name} was removed.`)}
          />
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

        {admin && finance ? <TripInvoices finance={finance} leadId={leadId} journey={journey} onOpen={onInvoice} /> : null}

        {admin && finance ? (
          <PayLinks
            finance={finance}
            leadId={leadId}
            blocked={dirty ? 'Save your changes on this trip first' : null}
            refuse={(reason, fallback) => {
              if (reason instanceof DeskSignedOut) onLocked('signed-out')
              else if (reason instanceof DeskMustChangePassword) onLocked('password')
              return reason instanceof Error ? reason.message : fallback
            }}
            onDone={(next, message, paid) => {
              setFinance(next)
              say(message, /not sent/.test(message) ? 'warn' : 'ok')
              // The money is on the trip itself, so read the trip again.
              if (paid) loadTrip(leadId).then(adoptPaid, (reason: unknown) => fail(reason, 'The payment was saved. Refresh to see it here.'))
            }}
          />
        ) : null}

        {admin ? <TripPaymentsPanel
          total={payTotal}
          paid={payPaid}
          quoteAmount={journey.quote?.amount ?? null}
          invoices={(finance?.invoices ?? []).filter((item) => item.leadId === leadId && item.status === 'issued')}
          links={new Map(finance?.links.map((link) => [link.id, link.code]))}
          payments={payments}
          dirty={paymentsDirty}
          busy={pending === 'payments'}
          onChangeTotal={setPayTotal}
          onChangePaid={setPayPaid}
          onChangePayments={setPayments}
          onSave={() =>
            void run('payments', () => saveTripPayments(leadId, { total: payTotal, paid: payPaid, payments }, lead.updatedAt), 'Payments updated.')
          }
        /> : null}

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
                id="trip-reply"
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

      {previewing ? (
        <ItineraryPreview
          trip={lead.booking?.finance ? shown : { ...shown, total: null, payments: [] }}
          customer={customer}
          state={
            daysDirty
              ? `Includes your unsaved changes. ${customer} has not seen them.`
              : locked
                ? `Approved. This is what ${customer} has.`
                : withTraveler
                  ? `With ${customer} for approval. This is what they see.`
                  : `Saved. ${customer} has not seen this version.`
          }
          onSend={
            locked || withTraveler
              ? undefined
              : () => {
                  setPreviewing(false)
                  setSending('itinerary')
                }
          }
          onClose={() => setPreviewing(false)}
        />
      ) : null}

      {designing ? (
        <BrochureDrawer
          value={trip.brochure}
          looks={looks.map((look) => look.name)}
          autoCover={coverFor({ ...shown, brochure: { ...shown.brochure, cover: null } })}
          own={own}
          defaultPhone={business.phone}
          dated={trip.start !== null}
          busy={pending === 'trip'}
          onUpload={addPicture}
          onSave={(next: TripBrochure, preview) => {
            const after = () => {
              setDesigning(false)
              if (preview) setPreviewing(true)
            }
            if (JSON.stringify(next) === JSON.stringify(trip.brochure)) after()
            else void run('trip', () => updateTripMeta(leadId, { brochure: next }, lead.updatedAt), 'Itinerary design saved.').then((ok) => (ok ? after() : setDesigning(false)))
          }}
          onClose={() => setDesigning(false)}
        />
      ) : null}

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
              {sending === 'itinerary' ? (
                <span className="mt-2 block">
                  <Button
                    variant="ghost"
                    className="-ml-3"
                    onClick={() => {
                      setSending(null)
                      setPreviewing(true)
                    }}
                  >
                    <Eye className="size-4" aria-hidden />
                    Preview it first
                  </Button>
                </span>
              ) : null}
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
  photos,
  looks,
  own,
  onPicture,
  dirty,
  pending,
  withTraveler,
  onDays,
  onSave,
  onSend,
  onPreview,
}: {
  days: EditorDay[]
  /** The photo each day shows now, chosen or automatic. */
  photos: (DayPhoto | null)[]
  looks: string[]
  own: string[]
  onPicture: (file: File) => Promise<string>
  dirty: boolean
  pending: string | null
  /** The traveler's name while the itinerary waits for their approval. */
  withTraveler: string | null
  onDays: (next: (current: EditorDay[]) => EditorDay[]) => void
  onSave: () => void
  onSend: () => void
  onPreview: () => void
}) {
  const [picking, setPicking] = useState<string | null>(null)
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

  const picked = days.find((day) => day.id === picking)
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
      <datalist id="activity-times">
        {['07:00–09:00', 'After breakfast', 'Morning', 'After lunch', 'Afternoon', 'Evening', 'After dinner', 'Night', 'En route', 'Midnight'].map((time) => (
          <option key={time} value={time} />
        ))}
      </datalist>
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
                <li key={activity.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b border-crm-line pb-3 sm:grid-cols-[9rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:border-b-0 sm:pb-0">
                  <Input
                    quiet
                    list="activity-times"
                    maxLength={28}
                    placeholder="Time"
                    aria-label={`Day ${index + 1}, activity ${position + 1} time`}
                    value={activity.time}
                    onChange={(event) => patchActivity(day.id, activity.id, { time: event.target.value })}
                    onBlur={(event) => patchActivity(day.id, activity.id, { time: cleanTime(event.target.value) ?? '' })}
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
            <div className={cx('-mx-3 flex flex-wrap items-center justify-between gap-x-2', day.activities.length > 0 && 'mt-2')}>
            <Button
              variant="ghost"
              disabled={day.activities.length >= MAX_ACTIVITIES}
              onClick={() => patchDay(day.id, (item) => ({ ...item, activities: [...item.activities, { id: crypto.randomUUID(), time: '', title: '', note: '' }] }))}
            >
              <Plus className="size-4" aria-hidden />
              Add activity
            </Button>
            <Button variant="ghost" aria-label={`Photo for day ${index + 1}: ${photos[index] ? photos[index].photo.place || 'your own picture' : 'none'}. Change`} onClick={() => setPicking(day.id)}>
              {photos[index] ? <img src={photoUrl(photos[index].photo.id, 120)} alt="" className="h-7 w-10 rounded-md object-cover" /> : <ImageOff className="size-4" aria-hidden />}
              <span className="max-w-52 truncate">{photos[index] ? photos[index].photo.place || 'Your picture' : day.photo === 'none' ? 'No photo' : 'Add a photo'}</span>
            </Button>
            </div>
            <div className="mt-2 grid gap-3 border-t border-crm-line pt-4 sm:grid-cols-2">
              <Input quiet aria-label={`Day ${index + 1} overnight stay`} placeholder="Overnight in…" maxLength={120} value={day.stay} onChange={(event) => patchDay(day.id, (item) => ({ ...item, stay: event.target.value }))} />
              <Input quiet aria-label={`Day ${index + 1} meals`} placeholder="Meals: breakfast, dinner…" maxLength={120} value={day.meals} onChange={(event) => patchDay(day.id, (item) => ({ ...item, meals: event.target.value }))} />
            </div>
            <details className="group mt-2" open={Boolean(day.intro || day.tip)}>
              <summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm font-medium text-crm-soft hover:text-crm-ink sm:min-h-9">
                <ChevronDown className="size-4 -rotate-90 transition-transform duration-200 group-open:rotate-0" aria-hidden />
                Introduction and note for the day
              </summary>
              <div className="mt-1 grid gap-3 sm:grid-cols-2">
                <Textarea aria-label={`Day ${index + 1} introduction`} placeholder="A few lines about the day" rows={3} maxLength={800} value={day.intro} onChange={(event) => patchDay(day.id, (item) => ({ ...item, intro: event.target.value }))} />
                <Textarea aria-label={`Day ${index + 1} note`} placeholder="Please note: tickets, dress code, what costs extra" rows={3} maxLength={600} value={day.tip} onChange={(event) => patchDay(day.id, (item) => ({ ...item, tip: event.target.value }))} />
              </div>
            </details>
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
      {picked ? (
        <PhotoPicker
          title={`Photo for day ${days.indexOf(picked) + 1}`}
          value={picked.photo}
          looks={looks}
          auto="Matched to the places you name"
          own={own}
          onUpload={onPicture}
          allowNone
          onPick={(photo) => {
            patchDay(picked.id, (day) => ({ ...day, photo }))
            setPicking(null)
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
      <SaveBar dirty={dirty}>
        <Button onClick={onPreview} aria-label="Preview" title="Preview">
          <Eye className="size-4" aria-hidden />
          <span className="hidden sm:inline">Preview</span>
        </Button>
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
        <li key={day.id} className="grid grid-cols-1 gap-x-6 gap-y-2 border-b border-crm-line/70 px-5 py-5 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]">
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
                  <li key={activity.id} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-2 text-sm">
                    <span className="font-medium text-crm-accent-strong tabular-nums">{activity.time ?? ''}</span>
                    <span>
                      {activity.title}
                      {activity.note ? <span className="block text-[13px] text-crm-faint">{activity.note}</span> : null}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {day.stay || day.meals ? <p className="mt-3 text-[13px] text-crm-soft">{[day.stay ? `Overnight: ${day.stay}` : '', day.meals ? `Meals: ${day.meals}` : ''].filter(Boolean).join('. ')}</p> : null}
            {day.tip ? <p className="mt-1 text-[13px] text-crm-soft">Note: {day.tip}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}

function DatesForm({ journey, pending, onSave }: { journey: Journey; pending: boolean; onSave: (start: string) => void }) {
  const trip = journey.trip!
  const [start, setStart] = useState(trip.start ?? trip.brochure.startsOn ?? '')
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

/** A customer is waiting. This is the one thing on the page that should not be missed. */
function MessageAlert({ customer, inbox, onReply }: { customer: string; inbox: NonNullable<CrmLead['inbox']>; onReply: () => void }) {
  return (
    <div role="alert" className="crm-in flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-crm-bad px-4 py-4 text-white shadow-crm-float sm:px-5">
      <span className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-crm-bad">
        <MessageCircle className="size-5" aria-hidden />
        <span className="crm-ping absolute -top-0.5 -right-0.5 size-3 rounded-full bg-crm-warn-soft ring-2 ring-crm-bad" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold">
          {customer} is waiting for your reply
          <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-[13px] whitespace-nowrap">{inbox.unread > 1 ? `${inbox.unread} messages, last ` : ''}{ago(inbox.lastAt)}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-sm">“{inbox.lastText}”</p>
      </div>
      <button type="button" onClick={onReply} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-crm-bad transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white max-sm:w-full max-sm:justify-center">
        <Send className="size-4" aria-hidden />
        Reply now
      </button>
    </div>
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
  return bookingsShared(journey)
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
    photo: day.photo,
    intro: day.intro,
    stay: day.stay,
    meals: day.meals,
    tip: day.tip,
    activities: day.activities.map((activity) => ({ id: activity.id, time: activity.time ?? '', title: activity.title, note: activity.note })),
  }
}

function toDraft(day: EditorDay): DayDraft {
  return { ...day, activities: day.activities.map((activity) => ({ ...activity, time: activity.time || null })) }
}

function blankDay(index: number): EditorDay {
  return { id: crypto.randomUUID(), title: `Day ${index + 1}`, photo: null, intro: '', stay: '', meals: '', tip: '', activities: [] }
}
