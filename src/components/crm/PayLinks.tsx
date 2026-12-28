import { Check, Copy, ExternalLink, HandCoins, Link2, Mail, MessageCircle, Plus, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { PAYMENT_MODES } from '../../../shared/journey'
import type { PayLinkState } from '../../../shared/payLinks'
import { say } from '../../lib/deskToast'
import { cx, formatDay, money, whatsappHref, type Tone } from '../../lib/crmFormat'
import { runFinance, type Finance, type FinanceDone } from '../../lib/financeClient'
import { invoiceLines } from '../../lib/financeReport'
import { nextAsk, payLinkLines, type PayLinkLine } from '../../lib/payLinkLines'
import { ConfirmDialog, Modal } from './DeskModal'
import { Avatar, Badge, Button, ButtonLink, EmptyState, Field, Input, Notice, Panel, PanelHead, Segmented, Select } from './ui'

type Refuse = (reason: unknown, fallback: string) => string | null
export type NewLink = { leadId: string; invoiceId: string }

const STATE: Record<PayLinkState, { label: string; tone: Tone }> = {
  open: { label: 'Waiting', tone: 'accent' },
  part: { label: 'Part received', tone: 'warn' },
  overdue: { label: 'Overdue', tone: 'bad' },
  paid: { label: 'Paid', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
}

type Asking = { kind: 'share' | 'receive' | 'cancel'; id: string } | { kind: 'new'; start: NewLink } | null

/** The Razorpay links of every trip, or of one. A link paid at Razorpay settles itself. */
export function PayLinks({
  finance,
  leadId,
  start = null,
  blocked = null,
  refuse,
  onDone,
  onStarted,
  onOpenTrip,
}: {
  finance: Finance
  /** Only this trip's links. */
  leadId?: string
  /** Opens the form for a new link straight away. */
  start?: NewLink | null
  /** Why money cannot be recorded right now, if it cannot. */
  blocked?: string | null
  refuse: Refuse
  onDone: (next: FinanceDone, message: string, paid: boolean) => void
  /** The form opened by `start` was closed. */
  onStarted?: () => void
  onOpenTrip?: (id: string) => void
}) {
  const [show, setShow] = useState<'open' | 'all'>(leadId ? 'all' : 'open')
  const [limit, setLimit] = useState(20)
  const [asking, setAsking] = useState<Asking>(null)
  const [busy, setBusy] = useState(false)
  const [checking, setChecking] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const lines = payLinkLines(finance).filter((line) => !leadId || line.link.leadId === leadId)
  const open = lines.filter((line) => line.left > 0)
  const shown = show === 'open' ? open : lines
  const active: Asking = asking ?? (start ? { kind: 'new', start } : null)
  const line = active && active.kind !== 'new' ? lines.find((item) => item.link.id === active.id) : undefined
  const left = open.reduce((sum, item) => sum + item.left, 0)

  function close() {
    setAsking(null)
    setError(null)
    onStarted?.()
  }

  /** Asks Razorpay, in case its message did not get through. */
  async function check(item: PayLinkLine) {
    setChecking(item.link.id)
    try {
      const next = await runFinance({ action: 'check_link', id: item.link.id })
      const now = payLinkLines(next).find((other) => other.link.id === item.link.id)
      const paid = now?.state === 'paid'
      onDone(next, paid ? `${item.link.code} is paid.` : now && now.left > 0 ? `${item.link.code} is not paid yet.` : `${item.link.code} is closed.`, paid)
    } catch (reason: unknown) {
      const message = refuse(reason, 'Razorpay could not be checked.')
      if (message) say(message, 'warn')
    } finally {
      setChecking(null)
    }
  }

  async function cancel(id: string) {
    setBusy(true)
    setError(null)
    try {
      onDone(await runFinance({ action: 'cancel_link', id }), 'Link cancelled. It can no longer be paid.', false)
      close()
    } catch (reason: unknown) {
      setError(refuse(reason, 'The link was not cancelled.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Panel aria-label="Payment links" className="crm-in">
        <PanelHead title="Payment links" hint={left > 0 ? `${money(left)} asked for and not received yet.` : undefined}>
          {!leadId && lines.length > 0 ? (
            <Segmented
              label="Which links"
              value={show}
              onChange={setShow}
              options={[
                { id: 'open', label: 'Open', count: open.length },
                { id: 'all', label: 'All', count: lines.length },
              ]}
            />
          ) : null}
          <Button variant="primary" disabled={!finance.gatewayReady} onClick={() => setAsking({ kind: 'new', start: { leadId: leadId ?? '', invoiceId: '' } })}>
            <Plus className="size-4" aria-hidden />
            New payment link
          </Button>
        </PanelHead>
        {!finance.gatewayReady ? (
          <div className="px-5 pb-4">
            <Notice tone="warn">Razorpay is not connected yet, so links cannot be made. Its keys go in the hosting settings.</Notice>
          </div>
        ) : finance.gatewayTest ? (
          <div className="px-5 pb-4">
            <Notice tone="warn">Razorpay is in test mode. Links work, but no real money moves.</Notice>
          </div>
        ) : !finance.webhookReady ? (
          <div className="px-5 pb-4">
            <Notice tone="warn">Razorpay cannot tell us about payments yet, because its webhook secret is missing. Until then use Check on a link.</Notice>
          </div>
        ) : null}
        {shown.length === 0 ? (
          <EmptyState
            icon={<Link2 aria-hidden />}
            title={lines.length > 0 ? 'Nothing waiting' : 'No payment links yet'}
            body={lines.length > 0 ? 'Every link has been paid or cancelled.' : 'Make a link for each payment you ask for. Once the customer pays, it is added to the trip here.'}
          />
        ) : (
          <ul className="px-5 pb-2">
            {shown.slice(0, limit).map((item) => (
              <Row key={item.link.id} line={item} named={!leadId} blocked={blocked} checking={checking === item.link.id} onCheck={() => void check(item)} onAsk={(kind) => setAsking({ kind, id: item.link.id })} onOpenTrip={onOpenTrip} />
            ))}
          </ul>
        )}
        {shown.length > limit ? (
          <div className="px-5 pb-5">
            <Button onClick={() => setLimit(limit + 20)}>Show more</Button>
          </div>
        ) : null}
      </Panel>

      {active?.kind === 'new' ? (
        <LinkForm
          finance={finance}
          start={active.start}
          fixed={Boolean(leadId)}
          refuse={refuse}
          onClose={close}
          onDone={(next) => {
            onDone(next, 'Payment link ready.', false)
            onStarted?.()
            setAsking(next.linkId ? { kind: 'share', id: next.linkId } : null)
          }}
        />
      ) : active?.kind === 'share' && line ? (
        <ShareDialog line={line} blocked={blocked} refuse={refuse} onClose={close} onReceive={() => setAsking({ kind: 'receive', id: line.link.id })} onDone={(next, message) => onDone(next, message, false)} />
      ) : active?.kind === 'receive' && line ? (
        <ReceiveDialog
          finance={finance}
          line={line}
          refuse={refuse}
          onClose={close}
          onDone={(next, message) => {
            onDone(next, message, true)
            close()
          }}
        />
      ) : active?.kind === 'cancel' && line ? (
        <ConfirmDialog
          title={`Cancel ${line.link.code}?`}
          body={
            <>
              <p>{line.trip?.customer ?? 'The customer'} will no longer be able to pay {money(line.link.amount)} on this link. This cannot be undone, but you can make a new one.</p>
              {error ? (
                <div className="mt-3">
                  <Notice tone="bad">{error}</Notice>
                </div>
              ) : null}
            </>
          }
          action="Cancel link"
          keep="Keep link"
          danger
          busy={busy}
          onClose={close}
          onConfirm={() => void cancel(line.link.id)}
        />
      ) : null}
    </>
  )
}

function Row({ line, named, blocked, checking, onCheck, onAsk, onOpenTrip }: { line: PayLinkLine; named: boolean; blocked: string | null; checking: boolean; onCheck: () => void; onAsk: (kind: 'share' | 'receive' | 'cancel') => void; onOpenTrip?: (id: string) => void }) {
  const { link, trip, invoice, received, left, state } = line
  const details = [link.purpose, invoice?.number, link.dueDate && left > 0 ? `pay by ${formatDay(link.dueDate, true)}` : null, link.code].filter(Boolean).join(' · ')
  return (
    <li className="grid grid-cols-1 gap-3 border-b border-crm-line py-4 last:border-b-0 xl:grid-cols-[minmax(0,1fr)_17rem_28.5rem] xl:items-center xl:gap-5">
      <div className="flex min-w-0 items-center gap-3.5">
        {named ? <Avatar name={trip?.customer ?? 'Customer'} /> : null}
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold">
            {named ? (
              <button type="button" disabled={!trip || !onOpenTrip} onClick={() => onOpenTrip?.(link.leadId)} className="min-w-0 cursor-pointer truncate hover:text-crm-accent-strong disabled:cursor-default">
                {trip?.customer ?? 'Deleted trip'}
              </button>
            ) : (
              <span className="tabular-nums">{money(link.amount)}</span>
            )}
            <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
          </p>
          {named && trip ? <p className="mt-0.5 truncate text-[13px] text-crm-soft">{trip.title}</p> : null}
          <p className="mt-0.5 text-[13px] text-crm-faint">{details}</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 text-[13px]">
        <Figure label="Asked" value={money(link.amount)} />
        <Figure label="Received" value={received > 0 ? money(received) : '—'} tone={received > 0 ? 'text-crm-ok' : undefined} />
        <Figure label="Left" value={left > 0 ? money(left) : '—'} />
      </dl>
      {left > 0 ? (
        <div className="flex flex-wrap gap-2 xl:justify-end">
          <Button onClick={() => onAsk('share')} aria-label={`Share ${link.code}`}>
            <Link2 className="size-4" aria-hidden />
            Share
          </Button>
          <Button busy={checking} onClick={onCheck} aria-label={`Check ${link.code} with Razorpay`} title="Ask Razorpay if it was paid">
            <RefreshCw className="size-4" aria-hidden />
            Check
          </Button>
          <Button disabled={blocked !== null} title={blocked ?? 'For cash or a direct transfer'} onClick={() => onAsk('receive')} aria-label={`${link.code} was paid another way`}>
            <HandCoins className="size-4" aria-hidden />
            Paid another way
          </Button>
          <Button variant="ghost" onClick={() => onAsk('cancel')} aria-label={`Cancel ${link.code}`} title="Cancel link">
            Cancel
          </Button>
        </div>
      ) : (
        <span className="max-xl:hidden" />
      )}
    </li>
  )
}

function Figure({ label, value, tone }: { label: string; value: string | null; tone?: string }) {
  return (
    <div>
      <dt className="text-crm-faint">{label}</dt>
      <dd className={cx('mt-0.5 text-sm font-semibold tabular-nums', tone)}>{value}</dd>
    </div>
  )
}

function LinkForm({ finance, start, fixed, refuse, onClose, onDone }: { finance: Finance; start: NewLink; fixed: boolean; refuse: Refuse; onClose: () => void; onDone: (next: FinanceDone) => void }) {
  const [leadId, setLeadId] = useState(start.leadId)
  // With one invoice open, that is what the money is for.
  const openInvoices = (id: string) => invoiceLines(finance.trips, finance.invoices, finance.today).filter((line) => line.invoice.leadId === id && line.invoice.status === 'issued' && line.invoice.total > line.paid)
  const firstInvoice = (id: string) => (openInvoices(id).length === 1 ? openInvoices(id)[0]!.invoice.id : '')
  const [invoiceId, setInvoiceId] = useState(start.invoiceId || (start.leadId ? firstInvoice(start.leadId) : ''))
  // Null means it still follows the trip and invoice.
  const [typed, setTyped] = useState<{ amount: number | null } | null>(null)
  const [purpose, setPurpose] = useState<string | null>(null)
  const [dueDate, setDueDate] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ask = nextAsk(finance, leadId, invoiceId)
  const amount = typed ? typed.amount : ask.amount
  const form = { purpose: purpose ?? ask.purpose, dueDate: dueDate ?? ask.dueDate }
  const invoices = openInvoices(leadId)
  const paidUp = leadId !== '' && ask.due === 0

  async function save() {
    setBusy(true)
    setError(null)
    try {
      onDone(await runFinance({ action: 'create_link', leadId, invoiceId, amount: amount ?? 0, ...form }))
    } catch (reason: unknown) {
      setError(refuse(reason, 'The link was not made.'))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="New payment link"
      subtitle="Made at Razorpay, for one full payment. For instalments, make a link each."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={busy} disabled={!leadId || !amount || !form.purpose.trim() || paidUp} onClick={() => void save()}>
            Make link
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {fixed ? null : (
          <Field label="Trip" htmlFor="link-trip" className="sm:col-span-2">
            <Select
              id="link-trip"
              data-first-field={start.leadId ? undefined : true}
              value={leadId}
              onChange={(event) => {
                setLeadId(event.target.value)
                setInvoiceId(firstInvoice(event.target.value))
                setTyped(null)
              }}
            >
              <option value="">Choose a trip</option>
              {finance.trips.map((trip) => (
                <option key={trip.leadId} value={trip.leadId}>
                  {trip.customer} · {trip.title}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {invoices.length > 0 ? (
          <Field label="Invoice" htmlFor="link-invoice" className="sm:col-span-2">
            <Select
              id="link-invoice"
              value={invoiceId}
              onChange={(event) => {
                setInvoiceId(event.target.value)
                setTyped(null)
              }}
            >
              {invoices.map((line) => (
                <option key={line.invoice.id} value={line.invoice.id}>
                  {line.invoice.number} · {money(line.invoice.total - line.paid)} due
                </option>
              ))}
              <option value="">No invoice, just the trip</option>
            </Select>
          </Field>
        ) : null}
        <Field label="Amount (₹)" htmlFor="link-amount">
          <Input id="link-amount" data-first-field={start.leadId ? true : undefined} type="number" inputMode="numeric" min={1} step={1} value={amount ?? ''} onChange={(event) => setTyped({ amount: event.target.value ? Number(event.target.value) : null })} className="tabular-nums" />
        </Field>
        <Field label="Pay by" htmlFor="link-due" hint="Optional.">
          <Input id="link-due" type="date" min={finance.today} value={form.dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </Field>
        <Field label="What is it for?" htmlFor="link-purpose" className="sm:col-span-2" hint="The customer sees this.">
          <Input id="link-purpose" list="link-purposes" maxLength={80} value={form.purpose} autoComplete="off" onChange={(event) => setPurpose(event.target.value)} />
          <datalist id="link-purposes">
            {['Advance', 'Second payment', 'Balance', 'Visa fees', 'Flight tickets'].map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </Field>
        {leadId ? (
          <p className="rounded-xl bg-crm-sunken px-4 py-3 text-[13px] leading-relaxed text-crm-soft sm:col-span-2">
            {ask.due === null ? 'No price is agreed on this trip yet, so any amount can be asked for.' : paidUp ? 'This is already paid in full.' : `${money(ask.due)} is still due${invoiceId ? ' on this invoice' : ' on this trip'}.`}
            {ask.asked > 0 ? ` Other open links already ask for ${money(ask.asked)} of it.` : ''}
            {ask.reported > 0 ? ` The customer says they already paid ${money(ask.reported)}, so check that first.` : ''}
          </p>
        ) : null}
        {error ? (
          <div className="sm:col-span-2">
            <Notice tone="bad">{error}</Notice>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}

function ShareDialog({ line, blocked, refuse, onClose, onReceive, onDone }: { line: PayLinkLine; blocked: string | null; refuse: Refuse; onClose: () => void; onReceive: () => void; onDone: (next: FinanceDone, message: string) => void }) {
  const { link, trip } = line
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const url = link.url
  const first = trip?.customer.split(' ')[0]
  const words = `Hi ${first ?? 'there'}, here is the payment link for ${trip?.title ?? 'your trip'}.\n${link.purpose}: ${money(link.amount)}${link.dueDate ? `, please pay by ${formatDay(link.dueDate, true)}` : ''}.\n${url}`
  const whatsapp = trip?.phone ? whatsappHref(trip.phone, words) : null

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2500)
    } catch {
      setError('The link could not be copied. Select it and copy it by hand.')
    }
  }

  async function email() {
    setBusy(true)
    setError(null)
    try {
      const next = await runFinance({ action: 'email_link', id: link.id })
      if (next.mailSent === false) setError(next.mailError ?? 'The email was not sent.')
      onDone(next, next.mailSent === false ? 'The email was not sent. Share the link another way.' : `Payment link emailed to ${trip?.email}.`)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The email was not sent.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`${money(link.amount)} from ${trip?.customer ?? 'the customer'}`}
      subtitle={`${link.purpose} · ${link.code}`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap justify-between gap-2">
          <Button variant="ghost" disabled={blocked !== null} title={blocked ?? undefined} onClick={onReceive} className="-ml-3">
            <HandCoins className="size-4" aria-hidden />
            Money came another way
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      }
    >
      <div className="grid gap-4">
        <div className="flex items-center gap-2">
          <Input readOnly aria-label="Payment link" value={url} onFocus={(event) => event.target.select()} className="text-crm-soft" />
          <Button onClick={() => void copy()}>
            {copied ? <Check className="size-4 text-crm-ok" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <ButtonLink href={url} target="_blank" rel="noreferrer" aria-label="Open the link in a new tab" className="px-3!">
            <ExternalLink className="size-4" aria-hidden />
          </ButtonLink>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {whatsapp ? (
            <ButtonLink href={whatsapp} target="_blank" rel="noreferrer" variant="whatsapp">
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </ButtonLink>
          ) : (
            <Button disabled title="This customer has no phone number">
              <MessageCircle className="size-4" aria-hidden />
              WhatsApp
            </Button>
          )}
          <Button variant="email" busy={busy} disabled={!trip?.email} onClick={() => void email()}>
            <Mail className="size-4" aria-hidden />
            {link.sentAt ? 'Email again' : 'Email'}
          </Button>
        </div>
        <p className="text-[13px] leading-relaxed text-crm-soft">It opens a Razorpay page with the amount filled in: UPI, card or net banking, with no sign-in. When it is paid, the money is added to the trip on its own.</p>
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </div>
    </Modal>
  )
}

function ReceiveDialog({ finance, line, refuse, onClose, onDone }: { finance: Finance; line: PayLinkLine; refuse: Refuse; onClose: () => void; onDone: (next: FinanceDone, message: string) => void }) {
  const { link, trip } = line
  const [amount, setAmount] = useState<number | null>(link.amount)
  const [date, setDate] = useState(finance.today)
  const [mode, setMode] = useState('cash')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const after = link.amount - (amount ?? 0)

  async function save() {
    setBusy(true)
    setError(null)
    try {
      onDone(await runFinance({ action: 'receive_on_link', id: link.id, date, amount: amount ?? 0, mode, reference }), `${money(amount)} recorded on ${link.code}.${after > 0 ? ` Make a new link for the other ${money(after)}.` : ' It is settled.'}`)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The payment did not save.'))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Money came another way"
      subtitle={`${trip?.customer ?? 'Customer'} · ${link.purpose} · ${link.code}`}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={busy} disabled={!amount || !date || (mode !== 'cash' && !reference.trim())} onClick={() => void save()}>
            Record {amount ? money(amount) : ''}
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Amount (₹)" htmlFor="receive-amount" hint={after > 0 ? `You will need a new link for the other ${money(after)}.` : after < 0 ? `This link is for ${money(link.amount)}.` : 'This settles the link.'}>
          <Input id="receive-amount" type="number" inputMode="numeric" min={1} max={link.amount} step={1} value={amount ?? ''} onChange={(event) => setAmount(event.target.value ? Number(event.target.value) : null)} className="tabular-nums" />
        </Field>
        <Field label="Date" htmlFor="receive-date">
          <Input id="receive-date" type="date" max={finance.today} value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="How it came" htmlFor="receive-mode">
          <Select id="receive-mode" value={mode} onChange={(event) => setMode(event.target.value)}>
            {PAYMENT_MODES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reference" htmlFor="receive-reference" hint={mode === 'cash' ? 'Optional for cash.' : 'The UTR, or the number on the slip.'}>
          <Input id="receive-reference" data-first-field maxLength={60} autoComplete="off" value={reference} onChange={(event) => setReference(event.target.value)} />
        </Field>
        <p className="text-[13px] leading-relaxed text-crm-soft sm:col-span-2">For cash or a direct transfer only. The Razorpay link closes, so it cannot be paid twice. Payments made on the link are added on their own.</p>
        {error ? (
          <div className="sm:col-span-2">
            <Notice tone="bad">{error}</Notice>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
