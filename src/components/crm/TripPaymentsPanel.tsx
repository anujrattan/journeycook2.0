import { Trash2, Undo2 } from 'lucide-react'
import { paidTotal, type Invoice } from '../../../shared/finance'
import { PAYMENT_MODES, type JourneyPayment, type PaymentMode } from '../../../shared/journey'
import { currencySymbol, cx, money, todayYmd } from '../../lib/crmFormat'
import { Badge, Bar, Button, Field, IconButton, Input, Panel, PanelHead, Select } from './ui'

const MAX_PAYMENTS = 200

export function TripPaymentsPanel({
  total,
  paid,
  quoteAmount,
  invoices,
  links,
  payments,
  dirty,
  busy,
  onChangeTotal,
  onChangePaid,
  onChangePayments,
  onSave,
}: {
  total: number | null
  paid: number | null
  quoteAmount: number | null
  /** Issued invoices of this trip that a payment can be tied to. */
  invoices: Invoice[]
  /** The code of each payment link, by its id. */
  links: Map<string, string>
  payments: JourneyPayment[]
  dirty: boolean
  busy: boolean
  onChangeTotal: (value: number | null) => void
  onChangePaid: (value: number | null) => void
  onChangePayments: (next: JourneyPayment[]) => void
  onSave: () => void
}) {
  const effectivePaid = payments.length > 0 ? paidTotal(payments) : (paid ?? 0)
  const balance = total !== null ? total - effectivePaid : null

  function addRefund() {
    onChangePayments([...payments, { id: crypto.randomUUID(), date: todayYmd(), amount: 0, mode: 'upi', note: null, refund: true, invoiceId: null, linkId: null }])
  }

  function patchPayment(id: string, patch: Partial<JourneyPayment>) {
    onChangePayments(payments.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  function removePayment(id: string) {
    onChangePayments(payments.filter((item) => item.id !== id))
  }

  return (
    <Panel aria-label="Payments">
      <PanelHead title="Price and payments" hint="Money comes in through a payment link. Here you can correct what is listed.">
        <Button disabled={payments.length >= MAX_PAYMENTS || effectivePaid <= 0} onClick={addRefund}>
          <Undo2 className="size-4" aria-hidden />
          Record refund
        </Button>
      </PanelHead>
      <div className="grid grid-cols-1 gap-5 px-5 pt-1 pb-5 sm:grid-cols-3">
        <Field label="Total price" htmlFor="pay-total">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-crm-faint" aria-hidden>
              {currencySymbol}
            </span>
            <Input
              id="pay-total"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={total ?? ''}
              onChange={(event) => onChangeTotal(event.target.value ? Number(event.target.value) : null)}
              className="pl-9 tabular-nums"
            />
          </div>
          {quoteAmount !== null && total !== quoteAmount ? (
            <button
              type="button"
              className="mt-1.5 cursor-pointer text-[13px] font-medium text-crm-accent-strong underline-offset-4 hover:underline"
              onClick={() => onChangeTotal(quoteAmount)}
            >
              Use quote ({money(quoteAmount)})
            </button>
          ) : null}
        </Field>
        <Field label="Paid" htmlFor="pay-paid" hint={payments.length > 0 ? 'Payments below, less refunds.' : 'Filled in from payment links.'}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-crm-faint" aria-hidden>
              {currencySymbol}
            </span>
            <Input
              id="pay-paid"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              // An older trip may carry a typed-in figure. It can be lowered, never raised.
              disabled={payments.length > 0 || !paid}
              value={payments.length > 0 ? effectivePaid : (paid ?? '')}
              onChange={(event) => onChangePaid(event.target.value ? Number(event.target.value) : null)}
              className="pl-9 tabular-nums"
            />
          </div>
        </Field>
        <div className="rounded-xl bg-crm-sunken px-4 py-3">
          <p className="text-[13px] text-crm-faint">Balance due</p>
          <p className={cx('crm-figure mt-1 font-semibold', balance === null ? 'text-base' : 'text-2xl', balance !== null && balance <= 0 ? 'text-crm-ok' : balance !== null && balance > 0 ? 'text-crm-warn' : 'text-crm-soft')}>
            {balance === null ? 'Set total price' : balance <= 0 ? 'Settled' : money(balance)}
          </p>
          {total ? <Bar tone="ok" share={effectivePaid / total} className="mt-3" /> : null}
        </div>
      </div>
      {payments.length > 0 ? (
        <ul className="divide-y divide-crm-line border-t border-crm-line">
          {payments.map((payment, index) => (
            <li key={payment.id} className="grid grid-cols-1 gap-3 px-4 py-3 sm:px-5 lg:grid-cols-[10.5rem_10rem_10rem_minmax(0,1fr)_auto] lg:items-center">
              <Input
                quiet
                type="date"
                aria-label={`Payment ${index + 1} date`}
                value={payment.date}
                onChange={(event) => patchPayment(payment.id, { date: event.target.value })}
              />
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-crm-faint" aria-hidden>
                  {currencySymbol}
                </span>
                <Input
                  quiet
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  aria-label={`Payment ${index + 1} amount`}
                  placeholder="Amount"
                  value={payment.amount || ''}
                  onChange={(event) => patchPayment(payment.id, { amount: event.target.value ? Number(event.target.value) : 0 })}
                  className="pl-9 tabular-nums"
                />
              </div>
              <Select
                quiet
                aria-label={`Payment ${index + 1} mode`}
                value={payment.mode}
                onChange={(event) => patchPayment(payment.id, { mode: event.target.value as PaymentMode })}
              >
                {PAYMENT_MODES.map((mode) => (
                  <option key={mode.id} value={mode.id}>
                    {mode.label}
                  </option>
                ))}
              </Select>
              <Input
                quiet
                aria-label={`Payment ${index + 1} note`}
                placeholder="Reference / note (e.g. UTR or deposit)"
                maxLength={200}
                value={payment.note ?? ''}
                onChange={(event) => patchPayment(payment.id, { note: event.target.value || null })}
              />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-crm-soft lg:order-last lg:col-span-full">
                {payment.refund ? <Badge tone="bad">Refund to customer</Badge> : links.has(payment.linkId ?? '') ? <Badge tone="ok">{links.get(payment.linkId!)}</Badge> : <Badge>No payment link</Badge>}
                {invoices.length > 0 || payment.invoiceId ? (
                  <Select quiet aria-label={`Payment ${index + 1} invoice`} className="w-auto!" value={payment.invoiceId ?? ''} onChange={(event) => patchPayment(payment.id, { invoiceId: event.target.value || null })}>
                    <option value="">No invoice chosen</option>
                    {invoices.map((invoice) => (
                      <option key={invoice.id} value={invoice.id}>
                        {invoice.number}
                      </option>
                    ))}
                    {payment.invoiceId && !invoices.some((invoice) => invoice.id === payment.invoiceId) ? <option value={payment.invoiceId}>Cancelled invoice</option> : null}
                  </Select>
                ) : null}
              </div>
              <IconButton label={`Remove payment ${index + 1}`} className="justify-self-end hover:text-crm-bad!" onClick={() => removePayment(payment.id)}>
                <Trash2 className="size-4" aria-hidden />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
      {dirty ? (
        <div className="flex items-center justify-between gap-3 border-t border-crm-line px-5 py-3">
          <p className="text-[13px] text-crm-soft">Unsaved payment changes</p>
          <Button variant="primary" busy={busy} onClick={onSave}>
            Save payments
          </Button>
        </div>
      ) : null}
    </Panel>
  )
}
