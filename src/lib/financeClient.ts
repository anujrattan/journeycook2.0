import type { FinanceTrip, Invoice, InvoiceContent, InvoiceTemplate, PaymentRequest, TemplateConfig } from '../../shared/finance'
import type { PayLink } from '../../shared/payLinks'
import type { Settings } from '../../shared/settings'
import { deskApi } from './deskApi'

export type Finance = {
  trips: FinanceTrip[]
  invoices: Invoice[]
  requests: PaymentRequest[]
  /** Newest first. */
  links: PayLink[]
  templates: InvoiceTemplate[]
  settings: Settings
  gatewayReady: boolean
  /** The keys are Razorpay's test ones, so no real money moves. */
  gatewayTest: boolean
  webhookReady: boolean
  /** Today in India, as YYYY-MM-DD. */
  today: string
}

export type FinanceDone = Finance & { invoiceId?: string; linkId?: string; mailSent?: boolean; mailError?: string }

export type FinanceAction =
  | { action: 'save_invoice'; id?: string; expected?: string; leadId: string; issueDate: string | null; dueDate: string | null; content: InvoiceContent }
  | { action: 'issue_invoice'; id: string; expected: string; send: boolean }
  | { action: 'send_invoice'; id: string }
  | { action: 'cancel_invoice'; id: string; reason: string }
  | { action: 'delete_draft'; id: string }
  | { action: 'create_link'; leadId: string; invoiceId: string; amount: number; purpose: string; dueDate: string }
  | { action: 'email_link'; id: string }
  | { action: 'cancel_link'; id: string }
  | { action: 'check_link'; id: string }
  | { action: 'receive_on_link'; id: string; date: string; amount: number; mode: string; reference: string }
  | { action: 'record_payment'; leadId: string; invoiceId: string; date: string; amount: number; mode: string; note: string; refund: true }
  | { action: 'confirm_request'; id: string }
  | { action: 'reject_request'; id: string; note: string }
  | { action: 'save_template'; id?: string; name: string; config: TemplateConfig; isDefault: boolean }
  | { action: 'delete_template'; id: string }

export function fetchFinance(): Promise<Finance> {
  return deskApi('/api/crm/finance', 'Finance could not be loaded.')
}

export function runFinance(body: FinanceAction): Promise<FinanceDone> {
  return deskApi('/api/crm/finance', 'That did not save.', 'POST', body)
}
