import type { InvoiceState } from '../../../shared/finance'
import type { Tone } from '../../lib/crmFormat'

export const INVOICE_STATES: Record<InvoiceState, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  due: { label: 'Due', tone: 'accent' },
  part: { label: 'Part paid', tone: 'warn' },
  overdue: { label: 'Overdue', tone: 'bad' },
  paid: { label: 'Paid', tone: 'ok' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}
