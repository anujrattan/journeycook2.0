import { ArrowLeft, Ban, Plus, Printer, Send, Trash2, Wallet } from 'lucide-react'
import { useDeferredValue, useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react'
import type { CrmLead } from '../../../shared/crm'
import { DEFAULT_TEMPLATE, invoiceProblem, invoiceTotals, sellerFrom, type FinanceTrip, type Invoice, type InvoiceContent, type InvoiceItem } from '../../../shared/finance'
import { invoiceView } from '../../../shared/invoiceView'
import { STATES } from '../../../shared/settings'
import { cx, formatDay, formatStamp, money, shiftYmd } from '../../lib/crmFormat'
import { runFinance, type Finance, type FinanceAction, type FinanceDone } from '../../lib/financeClient'
import type { InvoiceLine } from '../../lib/financeReport'
import { draftView, logoUrl, printInvoice } from '../../lib/invoicePrint'
import { ConfirmDialog, Modal } from './DeskModal'
import { InvoicePreview } from './InvoicePreview'
import { INVOICE_STATES } from './invoiceStates'
import { Badge, Button, Field, IconButton, Input, Notice, Panel, PanelHead, Segmented, Select, Textarea } from './ui'

type Refuse = (reason: unknown, fallback: string) => string | null
type Draft = { leadId: string; issueDate: string; dueDate: string; content: InvoiceContent }

const rupees = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** A new invoice filled in from the trip, the last invoice for it, and the finance setup. */
function startDraft(finance: Finance, leads: CrmLead[], leadId: string): Draft {
  const { finance: setup } = finance.settings
  const trip = finance.trips.find((item) => item.leadId === leadId)
  const lead = leads.find((item) => item.id === leadId)
  const mine = finance.invoices.filter((item) => item.leadId === leadId && item.status !== 'cancelled')
  const last = mine[0]?.content.customer
  const template = finance.templates.find((item) => item.isDefault) ?? finance.templates[0]
  return {
    leadId,
    issueDate: finance.today,
    dueDate: shiftYmd(finance.today, setup.dueDays),
    content: {
      customer: last ?? { name: trip?.customer ?? '', email: trip?.email ?? '', phone: lead?.phone ?? '', address: '', gstin: '', stateCode: '' },
      trip: tripLines(trip),
      items: [{ description: trip ? `Travel package: ${trip.title}` : '', sac: setup.sac, quantity: 1, rate: trip ? leftToInvoice(finance, trip) : 0 }],
      discount: 0,
      taxMode: setup.taxMode,
      taxRate: setup.taxRate,
      tcsRate: 0,
      template: template?.config ?? DEFAULT_TEMPLATE,
      templateId: template?.id ?? null,
      seller: null,
    },
  }
}

function tripLines(trip: FinanceTrip | undefined) {
  const dates = trip?.start ? `${formatDay(trip.start, !trip.end)}${trip.end ? ` to ${formatDay(trip.end, true)}` : ''}` : ''
  return { title: trip?.title ?? '', destination: trip?.destination ?? '', dates }
}

function leftToInvoice(finance: Finance, trip: FinanceTrip): number {
  const invoiced = finance.invoices.filter((item) => item.leadId === trip.leadId && item.status === 'issued').reduce((sum, item) => sum + item.total, 0)
  return Math.max(0, (trip.total ?? trip.quote ?? 0) - invoiced)
}

export function InvoiceEditor({
  finance,
  leads,
  line,
  leadId,
  refuse,
  onDone,
  onBack,
  onDirty,
  onOpenTrip,
}: {
  finance: Finance
  leads: CrmLead[]
  /** The saved draft, or nothing for a new invoice. */
  line: InvoiceLine | null
  /** The trip a new invoice starts from. */
  leadId: string
  refuse: Refuse
  onDone: (next: FinanceDone, message: string) => void
  onBack: () => void
  onDirty: (dirty: boolean) => void
  onOpenTrip: (id: string) => void
}) {
  const saved = line?.invoice ?? null
  // The page is keyed by the saved version, so the form starts once and a refresh never wipes what is being typed.
  const [first] = useState<Draft>(() =>
    saved ? { leadId: saved.leadId, issueDate: saved.issueDate ?? '', dueDate: saved.dueDate ?? '', content: saved.content } : startDraft(finance, leads, leadId),
  )
  const [draft, setDraft] = useState(first)
  const [busy, setBusy] = useState<'save' | 'issue' | 'remove' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState<'issue' | 'remove' | null>(null)
  const [send, setSend] = useState(true)
  const [pane, setPane] = useState<'edit' | 'preview'>('edit')
  const seller = sellerFrom(finance.settings.business, finance.settings.finance)
  const { content } = draft
  const trip = finance.trips.find((item) => item.leadId === draft.leadId)
  const sums = invoiceTotals(content, seller)
  const problem = !draft.leadId ? 'Choose a trip.' : invoiceProblem(content, seller)
  const dirty = JSON.stringify(draft) !== JSON.stringify(first)
  const shown = useDeferredValue(draft)
  const view = useMemo(() => draftView(shown.content, finance.settings, finance.gatewayReady, { issueDate: shown.issueDate || null, dueDate: shown.dueDate || null }), [finance.gatewayReady, finance.settings, shown])
  const tellDirty = useEffectEvent((value: boolean) => onDirty(value))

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

  const patch = (next: Partial<InvoiceContent>) => setDraft((current) => ({ ...current, content: { ...current.content, ...next } }))
  const patchCustomer = (next: Partial<InvoiceContent['customer']>) => patch({ customer: { ...content.customer, ...next } })
  const patchItem = (index: number, next: Partial<InvoiceItem>) => patch({ items: content.items.map((item, at) => (at === index ? { ...item, ...next } : item)) })

  const saveBody: FinanceAction = {
    action: 'save_invoice',
    id: saved?.id,
    expected: saved?.updatedAt,
    leadId: draft.leadId,
    issueDate: draft.issueDate || null,
    dueDate: draft.dueDate || null,
    content,
  }

  async function run(key: 'save' | 'issue' | 'remove', work: () => Promise<{ next: FinanceDone; message: string }>) {
    setBusy(key)
    setError(null)
    try {
      const { next, message } = await work()
      onDirty(false)
      onDone(next, message)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The invoice did not save.'))
    } finally {
      setBusy(null)
      setAsking(null)
    }
  }

  const save = () => run('save', async () => ({ next: await runFinance(saveBody), message: 'Draft saved.' }))
  const issue = () =>
    run('issue', async () => {
      const kept = dirty || !saved ? await runFinance(saveBody) : null
      const id = kept?.invoiceId ?? saved!.id
      const expected = (kept?.invoices ?? finance.invoices).find((item) => item.id === id)?.updatedAt ?? ''
      let next: FinanceDone
      try {
        next = await runFinance({ action: 'issue_invoice', id, expected, send })
      } catch (reason) {
        // The draft itself was saved, so show it rather than leave a second copy to be created.
        if (!kept) throw reason
        const why = refuse(reason, 'please try again')
        return { next: kept, message: `The draft was saved but not issued: ${why ?? 'sign in again'}` }
      }
      const number = next.invoices.find((item) => item.id === id)?.number ?? ''
      return { next, message: issuedMessage(`Invoice ${number} was issued`, send, next) }
    })

  const form = (
    <div className="grid gap-4">
      <Panel>
        <PanelHead title="Invoice" />
        <div className="grid grid-cols-1 gap-5 px-5 pb-5 sm:grid-cols-2">
          <Field label="Trip" htmlFor="inv-trip" className="sm:col-span-2">
            <Select
              id="inv-trip"
              value={draft.leadId}
              onChange={(event) => {
                const id = event.target.value
                if (saved) setDraft((current) => ({ ...current, leadId: id }))
                else setDraft(startDraft(finance, leads, id))
              }}
            >
              <option value="">Choose a trip</option>
              {finance.trips.map((item) => (
                <option key={item.leadId} value={item.leadId}>
                  {item.customer} · {item.title}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Invoice date" htmlFor="inv-date">
            <Input id="inv-date" type="date" max={finance.today} value={draft.issueDate} onChange={(event) => setDraft({ ...draft, issueDate: event.target.value })} />
          </Field>
          <Field label="Due by" htmlFor="inv-due">
            <Input id="inv-due" type="date" min={draft.issueDate} value={draft.dueDate} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Billed to" />
        <div className="grid grid-cols-1 gap-5 px-5 pb-5 sm:grid-cols-2">
          <Field label="Name" htmlFor="inv-name">
            <Input id="inv-name" maxLength={160} value={content.customer.name} onChange={(event) => patchCustomer({ name: event.target.value })} />
          </Field>
          <Field label="State" htmlFor="inv-state">
            <Select id="inv-state" value={content.customer.stateCode} onChange={(event) => patchCustomer({ stateCode: event.target.value })}>
              <option value="">Not set</option>
              {STATES.map((state) => (
                <option key={state.code} value={state.code}>
                  {state.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Email" htmlFor="inv-email">
            <Input id="inv-email" type="email" maxLength={180} value={content.customer.email} onChange={(event) => patchCustomer({ email: event.target.value })} />
          </Field>
          <Field label="Phone" htmlFor="inv-phone">
            <Input id="inv-phone" type="tel" maxLength={40} value={content.customer.phone} onChange={(event) => patchCustomer({ phone: event.target.value })} />
          </Field>
          <Field label="Address" htmlFor="inv-address" className="sm:col-span-2">
            <Textarea id="inv-address" rows={2} maxLength={400} value={content.customer.address} onChange={(event) => patchCustomer({ address: event.target.value })} />
          </Field>
          <Field label="Customer GSTIN" htmlFor="inv-gstin" hint="For company bookings.">
            <Input id="inv-gstin" maxLength={20} value={content.customer.gstin} onChange={(event) => patchCustomer({ gstin: event.target.value })} />
          </Field>
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Charges">
          {trip && content.items.length === 1 && leftToInvoice(finance, trip) > 0 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Fill the amount">
              {[
                { label: '25%', share: 0.25 },
                { label: '50%', share: 0.5 },
                { label: 'All that is left', share: 1 },
              ].map((option) => (
                <Button key={option.label} onClick={() => patchItem(0, { quantity: 1, rate: Math.round(leftToInvoice(finance, trip) * option.share) })}>
                  {option.label}
                </Button>
              ))}
            </div>
          ) : null}
        </PanelHead>
        <ul className="divide-y divide-crm-line border-t border-crm-line">
          {content.items.map((item, index) => (
            <li key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3 px-5 py-4 sm:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1fr)_auto]">
              <Field label="Description" htmlFor={`item-${index}-text`} className="col-span-full">
                <Textarea id={`item-${index}-text`} rows={2} maxLength={400} value={item.description} onChange={(event) => patchItem(index, { description: event.target.value })} />
              </Field>
              <Field label="Quantity" htmlFor={`item-${index}-qty`}>
                <Input id={`item-${index}-qty`} type="number" inputMode="decimal" min={0} step="any" value={item.quantity || ''} onChange={(event) => patchItem(index, { quantity: event.target.valueAsNumber || 0 })} className="tabular-nums" />
              </Field>
              <Field label="Rate (₹)" htmlFor={`item-${index}-rate`}>
                <Input id={`item-${index}-rate`} type="number" inputMode="decimal" min={0} step="any" value={item.rate || ''} onChange={(event) => patchItem(index, { rate: event.target.valueAsNumber || 0 })} className="tabular-nums" />
              </Field>
              {seller.gstin ? (
                <Field label="SAC" htmlFor={`item-${index}-sac`} className="max-sm:col-span-2">
                  <Input id={`item-${index}-sac`} maxLength={8} value={item.sac} onChange={(event) => patchItem(index, { sac: event.target.value })} className="tabular-nums" />
                </Field>
              ) : (
                <span className="max-sm:hidden" />
              )}
              <IconButton label={`Remove line ${index + 1}`} disabled={content.items.length === 1} onClick={() => patch({ items: content.items.filter((_, at) => at !== index) })} className="hover:text-crm-bad!">
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
        <div className="border-t border-crm-line px-5 py-3">
          <Button variant="ghost" disabled={content.items.length >= 30} onClick={() => patch({ items: [...content.items, { description: '', sac: finance.settings.finance.sac, quantity: 1, rate: 0 }] })} className="-ml-3">
            <Plus className="size-4" aria-hidden />
            Add a line
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-5 border-t border-crm-line px-5 py-5 sm:grid-cols-2">
          <Field label="Discount (₹)" htmlFor="inv-discount">
            <Input id="inv-discount" type="number" inputMode="decimal" min={0} step="any" value={content.discount || ''} onChange={(event) => patch({ discount: event.target.valueAsNumber || 0 })} className="tabular-nums" />
          </Field>
          <Field label="TCS (%)" htmlFor="inv-tcs" hint="For overseas packages, if it applies. Check the rate with your accountant.">
            <Input id="inv-tcs" type="number" inputMode="decimal" min={0} max={40} step="any" value={content.tcsRate || ''} onChange={(event) => patch({ tcsRate: event.target.valueAsNumber || 0 })} className="tabular-nums" />
          </Field>
          {seller.gstin ? (
            <>
              <Field label="GST (%)" htmlFor="inv-gst">
                <Input id="inv-gst" type="number" inputMode="decimal" min={0} max={40} step="any" value={content.taxRate || ''} onChange={(event) => patch({ taxRate: event.target.valueAsNumber || 0 })} className="tabular-nums" />
              </Field>
              <Field label="Rates above" htmlFor="inv-mode">
                <Select id="inv-mode" value={content.taxMode} onChange={(event) => patch({ taxMode: event.target.value === 'exclusive' ? 'exclusive' : 'inclusive' })}>
                  <option value="inclusive">Include GST</option>
                  <option value="exclusive">GST is added on top</option>
                </Select>
              </Field>
            </>
          ) : (
            <p className="text-[13px] text-crm-faint sm:col-span-2">No GST is charged because no GSTIN is set in Settings.</p>
          )}
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Template and notes" />
        <div className="grid gap-5 px-5 pb-5">
          <Field label="Template" htmlFor="inv-template" hint="Changing the template replaces the notes and terms below.">
            <Select
              id="inv-template"
              value={content.templateId ?? ''}
              onChange={(event) => {
                const next = finance.templates.find((item) => item.id === event.target.value)
                patch({ templateId: next?.id ?? null, template: next?.config ?? DEFAULT_TEMPLATE })
              }}
            >
              <option value="">Standard</option>
              {finance.templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Notes" htmlFor="inv-notes">
            <Textarea id="inv-notes" rows={2} maxLength={1000} value={content.template.notes} onChange={(event) => patch({ template: { ...content.template, notes: event.target.value } })} />
          </Field>
          <Field label="Terms" htmlFor="inv-terms">
            <Textarea id="inv-terms" rows={4} maxLength={2000} value={content.template.terms} onChange={(event) => patch({ template: { ...content.template, terms: event.target.value } })} />
          </Field>
        </div>
      </Panel>
    </div>
  )

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack} className="-ml-3">
          <ArrowLeft className="size-4" aria-hidden />
          Invoices
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {trip ? <Button onClick={() => onOpenTrip(trip.leadId)}>Open trip</Button> : null}
          {saved ? (
            <Button disabled={busy !== null} onClick={() => setAsking('remove')}>
              <Trash2 className="size-4" aria-hidden />
              Remove draft
            </Button>
          ) : null}
          <Button busy={busy === 'save'} disabled={busy !== null || !draft.leadId || (!dirty && saved !== null)} onClick={() => void save()}>
            Save draft
          </Button>
          <Button variant="primary" disabled={busy !== null || problem !== null} onClick={() => setAsking('issue')}>
            <Send className="size-4" aria-hidden />
            Issue
          </Button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">{saved ? 'Draft invoice' : 'New invoice'}</h2>
        <p className="text-sm text-crm-soft">
          Total <span className="crm-figure text-2xl font-semibold text-crm-ink">₹{rupees(sums.total)}</span>
        </p>
      </div>
      {error ? (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      ) : problem ? (
        <p className="mt-2 text-[13px] text-crm-faint">Before you issue it: {problem}</p>
      ) : null}
      <Segmented label="Show" value={pane} onChange={setPane} className="mt-4 w-full xl:hidden" options={[{ id: 'edit', label: 'Edit' }, { id: 'preview', label: 'Preview' }]} />
      <div className="mt-4 grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <div className={cx('min-w-0', pane === 'preview' && 'max-xl:hidden')}>{form}</div>
        <div className={cx('min-w-0 xl:sticky xl:top-24', pane === 'edit' && 'max-xl:hidden')}>
          <InvoicePreview view={view} />
        </div>
      </div>

      {asking === 'issue' ? (
        <ConfirmDialog
          title={`Issue this invoice for ₹${rupees(sums.total)}?`}
          body={
            <>
              <p>It gets the next number and can no longer be edited. The customer sees it on their trip straight away. To correct it later, cancel it and make a new one.</p>
              <label className="mt-4 flex cursor-pointer items-center gap-3 font-medium text-crm-ink">
                <input type="checkbox" className="size-4 accent-crm-accent" checked={send} onChange={(event) => setSend(event.target.checked)} />
                Email it to {trip?.email ?? 'the customer'}
              </label>
            </>
          }
          action={send ? 'Issue and send' : 'Issue'}
          busy={busy === 'issue'}
          onClose={() => setAsking(null)}
          onConfirm={() => void issue()}
        />
      ) : null}
      {asking === 'remove' ? (
        <ConfirmDialog
          title="Remove this draft?"
          body="It has no number yet, so nothing is left behind."
          action="Remove draft"
          danger
          busy={busy === 'remove'}
          onClose={() => setAsking(null)}
          onConfirm={() => void run('remove', async () => ({ next: await runFinance({ action: 'delete_draft', id: saved!.id }), message: 'Draft removed.' }))}
        />
      ) : null}
    </div>
  )
}

function issuedMessage(start: string, sent: boolean, next: FinanceDone): string {
  if (!sent) return `${start}.`
  return next.mailSent ? `${start} and emailed.` : `${start}, but the email was not sent: ${next.mailError ?? 'unknown reason'}`
}

/** An issued or cancelled invoice. It can be printed, sent, paid or cancelled, but not edited. */
export function InvoicePage({
  finance,
  line,
  refuse,
  onDone,
  onBack,
  onOpenTrip,
  onAskPayment,
}: {
  finance: Finance
  line: InvoiceLine
  refuse: Refuse
  onDone: (next: FinanceDone, message: string) => void
  onBack: () => void
  onOpenTrip: (id: string) => void
  /** Starts a payment link for what is due. */
  onAskPayment: (invoice: Invoice) => void
}) {
  const { invoice, trip, paid, state } = line
  const [busy, setBusy] = useState<'send' | 'cancel' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [reason, setReason] = useState('')
  const view = useMemo(() => invoiceView(invoice, finance.settings, paid, logoUrl(), finance.gatewayReady), [finance.gatewayReady, finance.settings, invoice, paid])
  const look = INVOICE_STATES[state]
  const due = Math.max(0, invoice.total - paid)

  async function run(key: 'send' | 'cancel', body: FinanceAction, message: (next: FinanceDone) => string) {
    setBusy(key)
    setError(null)
    try {
      const next = await runFinance(body)
      onDone(next, message(next))
      setCancelling(false)
    } catch (failure: unknown) {
      setError(refuse(failure, 'That did not go through.'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={onBack} className="-ml-3">
          <ArrowLeft className="size-4" aria-hidden />
          Invoices
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          {trip ? <Button onClick={() => onOpenTrip(trip.leadId)}>Open trip</Button> : null}
          <Button
            onClick={() => {
              if (!printInvoice(view)) setError('Allow pop-ups to open the print view.')
            }}
          >
            <Printer className="size-4" aria-hidden />
            Print / PDF
          </Button>
          {invoice.status === 'issued' ? (
            <>
              <Button disabled={busy !== null} onClick={() => setCancelling(true)}>
                <Ban className="size-4" aria-hidden />
                Cancel invoice
              </Button>
              <Button busy={busy === 'send'} disabled={busy !== null} onClick={() => void run('send', { action: 'send_invoice', id: invoice.id }, (next) => issuedMessage(`Invoice ${invoice.number}`, true, next).replace(' and emailed', ' was emailed'))}>
                <Send className="size-4" aria-hidden />
                {invoice.sentAt ? 'Send again' : 'Send'}
              </Button>
              {due > 0 ? (
                <Button variant="primary" disabled={busy !== null} onClick={() => onAskPayment(invoice)}>
                  <Wallet className="size-4" aria-hidden />
                  Payment link
                </Button>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      {error && !cancelling ? (
        <div className="mt-3">
          <Notice tone="bad">{error}</Notice>
        </div>
      ) : null}
      <div className="mt-3 grid grid-cols-1 items-start gap-5 xl:grid-cols-[20rem_minmax(0,1fr)]">
        <Panel className="crm-in p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold break-all">{invoice.number}</h2>
            <Badge tone={look.tone}>{look.label}</Badge>
          </div>
          <p className="crm-figure mt-4 text-3xl font-semibold">{money(invoice.total)}</p>
          <dl className="mt-4 grid gap-2.5 text-sm">
            <Line label="Customer">{invoice.content.customer.name}</Line>
            <Line label="Paid">{money(paid)}</Line>
            {invoice.status === 'issued' ? <Line label="Balance">{money(due)}</Line> : null}
            <Line label="Dated">{invoice.issueDate ? formatDay(invoice.issueDate, true) : '—'}</Line>
            {invoice.dueDate ? <Line label="Due by">{formatDay(invoice.dueDate, true)}</Line> : null}
            <Line label="Emailed">{invoice.sentAt ? formatStamp(invoice.sentAt) : 'Not yet'}</Line>
            {invoice.cancelReason ? <Line label="Cancelled because">{invoice.cancelReason}</Line> : null}
          </dl>
        </Panel>
        <InvoicePreview view={view} className="max-w-[852px]" />
      </div>
      {cancelling ? (
        <Modal
          title={`Cancel invoice ${invoice.number}?`}
          onClose={() => setCancelling(false)}
          footer={
            <div className="flex justify-end gap-2">
              <Button onClick={() => setCancelling(false)}>Keep it</Button>
              <Button variant="danger" busy={busy === 'cancel'} disabled={!reason.trim()} onClick={() => void run('cancel', { action: 'cancel_invoice', id: invoice.id, reason }, () => `Invoice ${invoice.number} was cancelled.`)}>
                Cancel invoice
              </Button>
            </div>
          }
        >
          <div className="grid gap-4 text-sm leading-relaxed text-crm-soft">
            <p>The number stays used and the customer sees it as cancelled. Payments stay on the trip. Any open payment link for it is cancelled too.</p>
            <Field label="Reason" htmlFor="cancel-reason">
              <Input id="cancel-reason" data-first-field maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
            </Field>
            {error ? <Notice tone="bad">{error}</Notice> : null}
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-crm-faint">{label}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  )
}
