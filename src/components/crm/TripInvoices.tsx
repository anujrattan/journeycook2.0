import { Plus, ReceiptText } from 'lucide-react'
import { invoiceState, settleInvoices } from '../../../shared/finance'
import type { Journey } from '../../../shared/journey'
import { cx, formatDay, money } from '../../lib/crmFormat'
import type { Finance } from '../../lib/financeClient'
import { INVOICE_STATES } from './invoiceStates'
import { Badge, Button, Panel, PanelHead, Quiet } from './ui'

/** The invoices made for one trip. Admins only. */
export function TripInvoices({ finance, leadId, journey, onOpen }: { finance: Finance; leadId: string; journey: Journey; onOpen: (id: string | null) => void }) {
  const invoices = finance.invoices.filter((item) => item.leadId === leadId)
  const settled = settleInvoices(invoices, journey.payments, journey.trip?.paid ?? 0)
  return (
    <Panel aria-label="Invoices">
      <PanelHead title="Invoices" count={invoices.length > 0 ? invoices.length : undefined}>
        <Button onClick={() => onOpen(null)}>
          <Plus className="size-4" aria-hidden />
          New invoice
        </Button>
      </PanelHead>
      {invoices.length === 0 ? (
        <Quiet icon={<ReceiptText aria-hidden />}>No invoice for this trip yet.</Quiet>
      ) : (
        <ul className="px-2 pb-2">
          {invoices.map((invoice) => {
            const state = invoiceState(invoice, settled.get(invoice.id) ?? 0, finance.today)
            return (
              <li key={invoice.id}>
                <button type="button" onClick={() => onOpen(invoice.id)} className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl px-3 py-3 text-left transition-colors duration-200 hover:bg-crm-sunken">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">{invoice.number ?? 'Draft'}</span>
                    <span className="block text-[13px] text-crm-faint">{invoice.dueDate ? `Due ${formatDay(invoice.dueDate, true)}` : 'No due date'}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <Badge tone={INVOICE_STATES[state].tone}>{INVOICE_STATES[state].label}</Badge>
                    <span className={cx('text-sm font-semibold tabular-nums', state === 'cancelled' && 'text-crm-faint line-through')}>{money(invoice.total)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
