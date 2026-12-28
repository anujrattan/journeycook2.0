import { Check, Download, Plus, ReceiptText, RefreshCw, SearchX, Undo2, Wallet, X } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import type { CrmLead } from '../../../shared/crm'
import type { Invoice, PaymentRequest } from '../../../shared/finance'
import { PAYMENT_MODES } from '../../../shared/journey'
import { downloadTable } from '../../lib/crmCsv'
import { ago, cx, formatDay, money } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { say } from '../../lib/deskToast'
import { fetchFinance, runFinance, type Finance, type FinanceDone } from '../../lib/financeClient'
import { invoiceLines, ledger, periodStart, type InvoiceLine, type Period } from '../../lib/financeReport'
import { ConfirmDialog, Modal } from './DeskModal'
import { FinanceOverview } from './FinanceOverview'
import { FinanceSetupForm } from './FinanceSetupForm'
import { InvoiceEditor, InvoicePage } from './InvoiceEditor'
import { INVOICE_STATES } from './invoiceStates'
import { InvoiceTemplates } from './InvoiceTemplates'
import { PayLinks, type NewLink } from './PayLinks'
import { PERIODS } from './periods'
import { Avatar, Badge, Button, EmptyState, Field, IconButton, Input, Notice, PageHead, Panel, PanelHead, Segmented, Select, Skeleton } from './ui'

type Refuse = (reason: unknown, fallback: string) => string | null
const VIEWS = [
  { id: 'overview', label: 'Overview' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'payments', label: 'Payments' },
  { id: 'templates', label: 'Templates' },
  { id: 'setup', label: 'Setup' },
] as const
type View = (typeof VIEWS)[number]['id']

export function FinanceDesk({
  query,
  leads,
  refuse,
  onQuery,
  onGo,
  onOpenTrip,
  onDirty,
  onChanged,
}: {
  query: CrmQuery
  leads: CrmLead[]
  refuse: Refuse
  /** Changes the address in place, for search. */
  onQuery: (patch: Partial<CrmQuery>) => void
  /** Moves to another part of Finance. Asks first when something is unsaved. */
  onGo: (to: Partial<CrmQuery>) => void
  onOpenTrip: (id: string) => void
  onDirty: (dirty: boolean) => void
  /** After anything that may settle an activity item. */
  onChanged: () => void
}) {
  const view: View = VIEWS.find((item) => item.id === query.view)?.id ?? 'overview'
  const [finance, setFinance] = useState<Finance | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [period, setPeriod] = useState<Period>('month')
  const [refunding, setRefunding] = useState(false)
  const [linking, setLinking] = useState<NewLink | null>(null)

  const failed = useEffectEvent((reason: unknown) => setError(refuse(reason, 'Finance could not be loaded.')))
  useEffect(() => {
    let gone = false
    fetchFinance()
      .then((next) => {
        if (!gone) setFinance(next)
      })
      .catch((reason: unknown) => {
        if (!gone) failed(reason)
      })
      .finally(() => {
        if (!gone) setLoading(false)
      })
    return () => {
      gone = true
    }
  }, [])

  function reload() {
    setLoading(true)
    setError(null)
    fetchFinance()
      .then(setFinance)
      .catch((reason: unknown) => setError(refuse(reason, 'Finance could not be loaded.')))
      .finally(() => setLoading(false))
  }

  function adopt(next: FinanceDone, message: string) {
    setFinance(next)
    say(message, /not (sent|issued)/.test(message) ? 'warn' : 'ok')
    setError(null)
    onChanged()
  }

  const lines = useMemo(() => (finance ? invoiceLines(finance.trips, finance.invoices, finance.today) : []), [finance])
  const waiting = finance?.requests.filter((item) => item.status === 'reported') ?? []
  const line = query.id ? (lines.find((item) => item.invoice.id === query.id) ?? null) : null
  const writing = view === 'invoices' && Boolean(finance) && (query.id === 'new' || line !== null)

  return (
    <>
      <PageHead page="finance" title="Finance">
        <Segmented
          tabs
          label="Finance"
          value={view}
          onChange={(id) => onGo({ view: id === 'overview' ? '' : id })}
          options={VIEWS.map((item) => (item.id === 'payments' && waiting.length > 0 ? { ...item, count: waiting.length } : item))}
          className="no-scrollbar max-w-full overflow-x-auto"
        />
        <IconButton label="Refresh" onClick={reload} disabled={loading} className="bg-crm-panel max-sm:hidden shadow-crm-card">
          <RefreshCw className={cx('size-4', loading && 'animate-spin')} aria-hidden />
        </IconButton>
      </PageHead>

      <div className="mt-4 grid gap-3 empty:hidden">
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </div>

      {finance === null ? (
        error ? null : (
          <div role="status" aria-label="Loading finance" className="mt-6 grid gap-4">
            <Skeleton className="h-36" />
            <Skeleton className="h-80" />
          </div>
        )
      ) : writing ? (
        line && line.invoice.status !== 'draft' ? (
          <InvoicePage
            key={line.invoice.id}
            finance={finance}
            line={line}
            refuse={refuse}
            onDone={adopt}
            onBack={() => onGo({ view: 'invoices' })}
            onOpenTrip={onOpenTrip}
            onAskPayment={(invoice) => {
              setLinking({ leadId: invoice.leadId, invoiceId: invoice.id })
              onGo({ view: 'payments' })
            }}
          />
        ) : (
          <InvoiceEditor
            key={line ? `${line.invoice.id}-${line.invoice.updatedAt}` : `new-${query.trip}`}
            finance={finance}
            leads={leads}
            line={line}
            leadId={query.trip}
            refuse={refuse}
            onDone={(next, message) => {
              adopt(next, message)
              onQuery({ id: next.invoiceId ?? '', trip: '' })
            }}
            onBack={() => onGo({ view: 'invoices' })}
            onDirty={onDirty}
            onOpenTrip={onOpenTrip}
          />
        )
      ) : view === 'overview' ? (
        <FinanceOverview finance={finance} lines={lines} period={period} onPeriod={setPeriod} waiting={waiting.length} onGo={onGo} onOpenTrip={onOpenTrip} />
      ) : view === 'invoices' ? (
        <Invoices lines={lines} query={query} onQuery={onQuery} onGo={onGo} />
      ) : view === 'payments' ? (
        <Payments finance={finance} lines={lines} waiting={waiting} refuse={refuse} onDone={adopt} linking={linking} onLinked={() => setLinking(null)} onOpenTrip={onOpenTrip} onRefund={() => setRefunding(true)} />
      ) : view === 'templates' ? (
        <InvoiceTemplates finance={finance} refuse={refuse} onDone={adopt} onDirty={onDirty} />
      ) : (
        <FinanceSetupForm finance={finance} refuse={refuse} onSaved={(page) => setFinance({ ...finance, settings: page.settings, gatewayReady: page.gatewayReady, gatewayTest: page.gatewayTest, webhookReady: page.webhookReady })} />
      )}

      {refunding && finance ? (
        <RefundDialog
          finance={finance}
          lines={lines}
          refuse={refuse}
          onClose={() => setRefunding(false)}
          onDone={(next, message) => {
            adopt(next, message)
            setRefunding(false)
          }}
        />
      ) : null}
    </>
  )
}

const STATES = ['all', 'draft', 'due', 'overdue', 'paid', 'cancelled'] as const

function Invoices({ lines, query, onQuery, onGo }: { lines: InvoiceLine[]; query: CrmQuery; onQuery: (patch: Partial<CrmQuery>) => void; onGo: (to: Partial<CrmQuery>) => void }) {
  const [limit, setLimit] = useState(50)
  const state = STATES.find((item) => item === query.stage) ?? 'all'
  const needle = query.q.trim().toLowerCase()
  const found = lines.filter((line) =>
    needle ? [line.invoice.number, line.invoice.content.customer.name, line.trip?.customer, line.trip?.title].filter(Boolean).join(' ').toLowerCase().includes(needle) : true,
  )
  const matches = (line: InvoiceLine, id: (typeof STATES)[number]) => id === 'all' || line.state === id || (id === 'due' && line.state === 'part')
  const shown = found.filter((line) => matches(line, state))
  const open = (line: InvoiceLine) => onGo({ view: 'invoices', id: line.invoice.id })

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Invoice state"
          value={state}
          onChange={(id) => onQuery({ stage: id === 'all' ? '' : id })}
          className="no-scrollbar max-w-full overflow-x-auto"
          options={STATES.map((id) => ({ id, label: id === 'all' ? 'All' : INVOICE_STATES[id].label, count: found.filter((line) => matches(line, id)).length }))}
        />
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          <Input type="search" aria-label="Search invoices" placeholder="Number, customer or trip" value={query.q} onChange={(event) => onQuery({ q: event.target.value })} className="border-transparent shadow-crm-card sm:w-60!" />
          {shown.length > 0 ? (
            <Button
              onClick={() =>
                downloadTable(
                  [
                    ['Number', 'Date', 'Due', 'Customer', 'GSTIN', 'Trip', 'State', 'Total', 'Paid', 'Balance'],
                    ...shown.map(({ invoice, trip, paid, state: at }) => [
                      invoice.number,
                      invoice.issueDate,
                      invoice.dueDate,
                      invoice.content.customer.name,
                      invoice.content.customer.gstin,
                      trip?.title,
                      INVOICE_STATES[at].label,
                      invoice.total,
                      paid,
                      invoice.status === 'issued' ? invoice.total - paid : 0,
                    ]),
                  ],
                  'invoices.csv',
                )
              }
            >
              <Download className="size-4" aria-hidden />
              Export
            </Button>
          ) : null}
          <Button variant="primary" onClick={() => onGo({ view: 'invoices', id: 'new' })}>
            <Plus className="size-4" aria-hidden />
            New invoice
          </Button>
        </div>
      </div>
      <Panel className="crm-in mt-4 overflow-hidden">
        {shown.length === 0 ? (
          <EmptyState
            icon={lines.length === 0 ? <ReceiptText aria-hidden /> : <SearchX aria-hidden />}
            title={lines.length === 0 ? 'No invoices yet' : 'No matches'}
            body={lines.length === 0 ? 'Make one from any trip. The amount and customer are filled in for you.' : 'Try another state or search.'}
          />
        ) : (
          <>
            <table className="hidden w-full text-left text-sm md:table">
              <caption className="sr-only">Invoices</caption>
              <thead className="border-b border-crm-line text-[13px] text-crm-faint">
                <tr>
                  <th scope="col" className="h-11 pr-3 pl-5 font-medium">Invoice</th>
                  <th scope="col" className="px-3 font-medium">Customer</th>
                  <th scope="col" className="px-3 font-medium">State</th>
                  <th scope="col" className="hidden px-3 font-medium lg:table-cell">Due by</th>
                  <th scope="col" className="px-3 text-right font-medium">Total</th>
                  <th scope="col" className="pr-5 pl-3 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, limit).map((line) => (
                  <tr key={line.invoice.id} onClick={() => open(line)} className="cursor-pointer border-b border-crm-line/70 transition-colors duration-200 last:border-b-0 hover:bg-crm-sunken">
                    <td className="py-3.5 pr-3 pl-5">
                      <button type="button" onClick={(event) => { event.stopPropagation(); open(line) }} className="cursor-pointer font-semibold hover:text-crm-accent-strong">
                        {line.invoice.number ?? 'Draft'}
                      </button>
                      <p className="text-[13px] text-crm-faint">{line.invoice.issueDate ? formatDay(line.invoice.issueDate, true) : 'No date'}</p>
                    </td>
                    <td className="max-w-64 px-3 py-3">
                      <p className="truncate font-medium">{line.invoice.content.customer.name || line.trip?.customer}</p>
                      <p className="truncate text-[13px] text-crm-faint">{line.trip?.title ?? 'Deleted trip'}</p>
                    </td>
                    <td className="px-3 py-3"><Badge tone={INVOICE_STATES[line.state].tone}>{INVOICE_STATES[line.state].label}</Badge></td>
                    <td className="hidden px-3 py-3 text-crm-soft lg:table-cell">{line.invoice.dueDate ? formatDay(line.invoice.dueDate, true) : '—'}</td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums">{money(line.invoice.total)}</td>
                    <td className="py-3 pr-5 pl-3 text-right text-crm-soft tabular-nums">{line.invoice.status === 'issued' ? money(line.invoice.total - line.paid) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden">
              {shown.slice(0, limit).map((line) => (
                <li key={line.invoice.id} className="border-b border-crm-line/70 last:border-b-0">
                  <button type="button" onClick={() => open(line)} className="grid w-full cursor-pointer gap-1.5 px-4 py-4 text-left active:bg-crm-sunken">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 truncate font-semibold">{line.invoice.content.customer.name || line.trip?.customer}</span>
                      <span className="shrink-0 font-semibold tabular-nums">{money(line.invoice.total)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-3 text-[13px] text-crm-faint">
                      <span className="truncate">{line.invoice.number ?? 'Draft'}{line.invoice.dueDate ? ` · due ${formatDay(line.invoice.dueDate)}` : ''}</span>
                      <Badge tone={INVOICE_STATES[line.state].tone}>{INVOICE_STATES[line.state].label}</Badge>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      {shown.length > limit ? <Button className="mt-4" onClick={() => setLimit(limit + 50)}>Show more</Button> : null}
    </div>
  )
}

const modeLabel = (id: string) => PAYMENT_MODES.find((mode) => mode.id === id)?.label ?? id

function Payments({
  finance,
  lines,
  waiting,
  linking,
  refuse,
  onDone,
  onLinked,
  onOpenTrip,
  onRefund,
}: {
  finance: Finance
  lines: InvoiceLine[]
  waiting: PaymentRequest[]
  /** Opens the form for a new link. */
  linking: NewLink | null
  refuse: Refuse
  onDone: (next: FinanceDone, message: string) => void
  onLinked: () => void
  onOpenTrip: (id: string) => void
  onRefund: () => void
}) {
  const [period, setPeriod] = useState<Period>('year')
  const [limit, setLimit] = useState(50)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState<{ request: PaymentRequest; confirm: boolean } | null>(null)
  const [note, setNote] = useState('')
  const from = periodStart(period, finance.today)
  const all = useMemo(() => ledger(finance.trips), [finance.trips])
  const rows = all.filter((row) => row.payment.date >= from)
  const tripOf = (id: string) => finance.trips.find((trip) => trip.leadId === id)
  const numberOf = (id: string | null) => (id ? (lines.find((line) => line.invoice.id === id)?.invoice.number ?? null) : null)

  const codeOf = (id: string | null) => finance.links.find((link) => link.id === id)?.code ?? null

  async function settle() {
    if (!asking) return
    setBusy(true)
    setError(null)
    try {
      const next = await runFinance(asking.confirm ? { action: 'confirm_request', id: asking.request.id } : { action: 'reject_request', id: asking.request.id, note })
      const amount = money(asking.request.amount)
      onDone(next, asking.confirm ? `${amount} was added to the trip.` : next.mailSent === false ? `Marked as not found, but the email was not sent: ${next.mailError ?? 'unknown reason'}` : 'Marked as not found. The customer was told.')
      setAsking(null)
      setNote('')
    } catch (reason: unknown) {
      setError(refuse(reason, 'That did not save.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 grid gap-4">
      {waiting.length > 0 ? (
        <Panel className="crm-in">
          <PanelHead title="To confirm" hint="Customers say they have paid. Check your bank or UPI app before you confirm." count={waiting.length} />
          <ul className="px-5 pb-2">
            {waiting.map((request) => {
              const trip = tripOf(request.leadId)
              return (
                <li key={request.id} className="flex flex-wrap items-center gap-x-3.5 gap-y-3 border-b border-crm-line py-3.5 last:border-b-0">
                  <Avatar name={trip?.customer ?? request.email} />
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="text-sm font-semibold">
                      <span className="tabular-nums">{money(request.amount)}</span> from {trip?.customer ?? request.email}
                    </p>
                    <p className="text-[13px] text-crm-soft">
                      {request.method === 'upi' ? 'UPI' : 'Bank transfer'} · Reference <span className="font-medium break-all text-crm-ink">{request.reference ?? 'not given'}</span>
                    </p>
                    <p className="text-[13px] text-crm-faint">
                      {[trip?.title, codeOf(request.linkId), numberOf(request.invoiceId), ago(request.createdAt)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => setAsking({ request, confirm: false })}>
                      <X className="size-4" aria-hidden />
                      Not found
                    </Button>
                    <Button variant="primary" onClick={() => setAsking({ request, confirm: true })}>
                      <Check className="size-4" aria-hidden />
                      Confirm
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        </Panel>
      ) : null}

      <PayLinks finance={finance} start={linking} refuse={refuse} onDone={(next, message) => onDone(next, message)} onStarted={onLinked} onOpenTrip={onOpenTrip} />

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
        <div className="flex flex-wrap gap-2">
          {rows.length > 0 ? (
            <Button
              onClick={() =>
                downloadTable(
                  [
                    ['Date', 'Customer', 'Trip', 'Type', 'Mode', 'Reference', 'Payment link', 'Invoice', 'Amount'],
                    ...rows.map(({ trip, payment }) => [payment.date, trip.customer, trip.title, payment.refund ? 'Refund' : 'Payment', modeLabel(payment.mode), payment.note, codeOf(payment.linkId), numberOf(payment.invoiceId), payment.refund ? -payment.amount : payment.amount]),
                  ],
                  'payments.csv',
                )
              }
            >
              <Download className="size-4" aria-hidden />
              Export
            </Button>
          ) : null}
          <Button onClick={onRefund}>
            <Undo2 className="size-4" aria-hidden />
            Record refund
          </Button>
        </div>
      </div>

      <Panel className="crm-in overflow-hidden">
        {rows.length === 0 ? (
          <EmptyState icon={<Wallet aria-hidden />} title="No payments here" body={all.length > 0 ? 'Choose a longer period to see older ones.' : 'Money received on payment links shows here.'} />
        ) : (
          <>
            <PanelHead title="Money in and out" count={rows.length} />
            <ul className="px-2 pb-2">
              {rows.slice(0, limit).map(({ trip, payment }) => (
                <li key={`${trip.leadId}-${payment.id}`}>
                  <button type="button" onClick={() => onOpenTrip(trip.leadId)} className="grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 rounded-xl px-3 py-3 text-left text-sm transition-colors duration-200 hover:bg-crm-sunken lg:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1fr)_8rem_auto]">
                    <Avatar name={trip.customer} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{trip.customer}</span>
                      <span className="block truncate text-[13px] text-crm-faint">{trip.title}</span>
                      <span className="block truncate text-[13px] text-crm-faint lg:hidden">{[modeLabel(payment.mode), codeOf(payment.linkId), numberOf(payment.invoiceId), payment.note].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="hidden min-w-0 lg:block">
                      <span className="block truncate">{[codeOf(payment.linkId), numberOf(payment.invoiceId)].filter(Boolean).join(' · ') || 'No link or invoice'}</span>
                      <span className="block truncate text-[13px] text-crm-faint">{payment.note || 'No reference'}</span>
                    </span>
                    <span className="hidden lg:block">
                      <Badge>{modeLabel(payment.mode)}</Badge>
                    </span>
                    <span className="min-w-28 text-right">
                      <span className={cx('block font-semibold tabular-nums', payment.refund ? 'text-crm-bad' : 'text-crm-ok')}>
                        {payment.refund ? '−' : '+'}
                        {money(payment.amount)}
                      </span>
                      <span className="block text-[13px] text-crm-faint">
                        {payment.refund ? 'Refund · ' : ''}
                        {formatDay(payment.date, true)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {rows.length > limit ? (
              <div className="px-5 pb-5">
                <Button onClick={() => setLimit(limit + 50)}>Show more</Button>
              </div>
            ) : null}
          </>
        )}
      </Panel>

      {asking?.confirm ? (
        <ConfirmDialog
          title={`Confirm ${money(asking.request.amount)}?`}
          body={
            <>
              <p>Only confirm once you can see reference {asking.request.reference ?? '—'} in your account. It is added to the trip and the customer sees it as paid.</p>
              {error ? <div className="mt-3"><Notice tone="bad">{error}</Notice></div> : null}
            </>
          }
          action="Yes, received"
          busy={busy}
          onClose={() => setAsking(null)}
          onConfirm={() => void settle()}
        />
      ) : asking ? (
        <Modal
          title="Payment not found"
          onClose={() => setAsking(null)}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setAsking(null)}>Back</Button>
              <Button variant="primary" busy={busy} disabled={!note.trim()} onClick={() => void settle()}>
                Tell the customer
              </Button>
            </div>
          }
        >
          <div className="grid gap-4 text-sm leading-relaxed text-crm-soft">
            <p>The customer gets an email with your note, and sees it on their trip.</p>
            <Field label="What should they check?" htmlFor="reject-note">
              <Input id="reject-note" data-first-field maxLength={300} placeholder="The reference does not match any payment" value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
            {error ? <Notice tone="bad">{error}</Notice> : null}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

/** Money given back. Money received is recorded on its payment link. */
function RefundDialog({
  finance,
  lines,
  refuse,
  onClose,
  onDone,
}: {
  finance: Finance
  lines: InvoiceLine[]
  refuse: Refuse
  onClose: () => void
  onDone: (next: FinanceDone, message: string) => void
}) {
  const [form, setForm] = useState<{ leadId: string; invoiceId: string; amount: number | null; date: string; mode: string; note: string }>({ leadId: '', invoiceId: '', amount: null, date: finance.today, mode: 'upi', note: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }))
  const invoices: Invoice[] = lines.filter((line) => line.invoice.leadId === form.leadId && line.invoice.status === 'issued').map((line) => line.invoice)

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const next = await runFinance({ action: 'record_payment', leadId: form.leadId, invoiceId: form.invoiceId, date: form.date, amount: form.amount ?? 0, mode: form.mode, note: form.note, refund: true })
      onDone(next, `Refund of ${money(form.amount)} recorded.`)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The refund did not save.'))
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Record a refund"
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" busy={busy} disabled={!form.leadId || !form.amount || !form.date} onClick={() => void save()}>
            Record refund
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Trip" htmlFor="new-pay-trip" className="sm:col-span-2">
          <Select id="new-pay-trip" data-first-field value={form.leadId} onChange={(event) => set({ leadId: event.target.value, invoiceId: '' })}>
            <option value="">Choose a trip</option>
            {finance.trips.map((trip) => (
              <option key={trip.leadId} value={trip.leadId}>
                {trip.customer} · {trip.title}
              </option>
            ))}
          </Select>
        </Field>
        {invoices.length > 0 ? (
          <Field label="Invoice" htmlFor="new-pay-invoice" className="sm:col-span-2">
            <Select id="new-pay-invoice" value={form.invoiceId} onChange={(event) => set({ invoiceId: event.target.value })}>
              <option value="">No invoice</option>
              {invoices.map((invoice) => (
                <option key={invoice.id} value={invoice.id}>
                  {invoice.number} · {money(invoice.total)}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <Field label="Amount (₹)" htmlFor="new-pay-amount">
          <Input id="new-pay-amount" type="number" inputMode="numeric" min={1} step={1} value={form.amount ?? ''} onChange={(event) => set({ amount: event.target.value ? Number(event.target.value) : null })} className="tabular-nums" />
        </Field>
        <Field label="Date" htmlFor="new-pay-date">
          <Input id="new-pay-date" type="date" max={finance.today} value={form.date} onChange={(event) => set({ date: event.target.value })} />
        </Field>
        <Field label="Mode" htmlFor="new-pay-mode">
          <Select id="new-pay-mode" value={form.mode} onChange={(event) => set({ mode: event.target.value })}>
            {PAYMENT_MODES.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {mode.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Reference" htmlFor="new-pay-note">
          <Input id="new-pay-note" maxLength={200} value={form.note} onChange={(event) => set({ note: event.target.value })} />
        </Field>
        {error ? <div className="sm:col-span-2"><Notice tone="bad">{error}</Notice></div> : null}
      </div>
    </Modal>
  )
}
