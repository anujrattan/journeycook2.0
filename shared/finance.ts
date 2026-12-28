/** Invoice and payment rules. Shared by the server, the CRM and the traveler dashboard. */

import type { JourneyPayment, TripStatus } from './journey'
import { stateName, type BusinessDetails, type FinanceSetup } from './settings'

export const INVOICE_LAYOUTS = [
  { id: 'classic', label: 'Classic', hint: 'Logo left, thin rules' },
  { id: 'bold', label: 'Bold', hint: 'Coloured header band' },
  { id: 'minimal', label: 'Minimal', hint: 'Plenty of white space' },
] as const
export type InvoiceLayout = (typeof INVOICE_LAYOUTS)[number]['id']

export type TemplateConfig = {
  layout: InvoiceLayout
  accent: string
  showLogo: boolean
  showTrip: boolean
  showBank: boolean
  showUpi: boolean
  showWords: boolean
  notes: string
  terms: string
  footer: string
}

export const DEFAULT_TEMPLATE: TemplateConfig = {
  layout: 'classic',
  accent: '#1F5FA8',
  showLogo: true,
  showTrip: true,
  showBank: true,
  showUpi: true,
  showWords: true,
  notes: 'Thank you for travelling with us.',
  terms: 'Payment is due by the date shown above.\nBookings are confirmed once payment is received.\nCancellations follow the policy shared with your quote.',
  footer: 'This is a computer-generated invoice and needs no signature.',
}

export type InvoiceTemplate = { id: string; name: string; isDefault: boolean; config: TemplateConfig }

export type InvoiceItem = { description: string; sac: string; quantity: number; rate: number }
export type InvoiceCustomer = { name: string; email: string; phone: string; address: string; gstin: string; stateCode: string }
export type InvoiceSeller = BusinessDetails & Pick<FinanceSetup, 'bankName' | 'accountName' | 'accountNumber' | 'ifsc' | 'upiId'>
export type InvoiceTrip = { title: string; destination: string; dates: string }

export type InvoiceContent = {
  customer: InvoiceCustomer
  trip: InvoiceTrip
  items: InvoiceItem[]
  discount: number
  taxMode: 'inclusive' | 'exclusive'
  taxRate: number
  tcsRate: number
  template: TemplateConfig
  templateId: string | null
  /** Set when issued, so later changes to the business details never rewrite an old invoice. */
  seller: InvoiceSeller | null
}

export type InvoiceStatus = 'draft' | 'issued' | 'cancelled'

export type Invoice = {
  id: string
  leadId: string
  number: string | null
  status: InvoiceStatus
  issueDate: string | null
  dueDate: string | null
  total: number
  content: InvoiceContent
  createdAt: string
  updatedAt: string
  issuedAt: string | null
  sentAt: string | null
  cancelledAt: string | null
  cancelReason: string | null
}

export type InvoiceRow = {
  id: string
  lead_id: string
  number: string | null
  status: string
  issue_date: string | null
  due_date: string | null
  total: number | string
  content: unknown
  created_at: string
  updated_at: string
  issued_at: string | null
  sent_at: string | null
  cancelled_at: string | null
  cancel_reason: string | null
}

export type PaymentRequestStatus = 'created' | 'reported' | 'confirmed' | 'rejected'
export type PaymentRequest = {
  id: string
  leadId: string
  invoiceId: string | null
  linkId: string | null
  email: string
  amount: number
  method: 'gateway' | 'upi' | 'bank_transfer'
  status: PaymentRequestStatus
  reference: string | null
  note: string | null
  createdAt: string
}
export type PaymentRequestRow = {
  id: string
  lead_id: string
  invoice_id: string | null
  link_id: string | null
  payer_email: string
  amount: number
  method: string
  status: string
  reference: string | null
  gateway_order_id: string | null
  gateway_payment_id: string | null
  note: string | null
  created_at: string
}

export type FinanceTrip = {
  leadId: string
  customer: string
  email: string | null
  phone: string | null
  title: string
  destination: string | null
  stage: string
  tripStatus: TripStatus
  start: string | null
  end: string | null
  owner: string | null
  total: number | null
  paid: number
  quote: number | null
  quoteAccepted: boolean
  cost: number | null
  payments: JourneyPayment[]
}

type Raw = Record<string, unknown>
const raw = (value: unknown): Raw => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {})
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')
const amount = (value: unknown, max = 100_000_000) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, round2(value))) : 0)
const flag = (value: unknown, fallback: boolean) => (typeof value === 'boolean' ? value : fallback)

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function readTemplate(value: unknown): TemplateConfig {
  const from = raw(value)
  const base = DEFAULT_TEMPLATE
  const accent = text(from.accent, 7)
  return {
    layout: INVOICE_LAYOUTS.find((item) => item.id === from.layout)?.id ?? base.layout,
    accent: /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : base.accent,
    showLogo: flag(from.showLogo, base.showLogo),
    showTrip: flag(from.showTrip, base.showTrip),
    showBank: flag(from.showBank, base.showBank),
    showUpi: flag(from.showUpi, base.showUpi),
    showWords: flag(from.showWords, base.showWords),
    notes: 'notes' in from ? text(from.notes, 1000) : base.notes,
    terms: 'terms' in from ? text(from.terms, 2000) : base.terms,
    footer: 'footer' in from ? text(from.footer, 300) : base.footer,
  }
}

export function readInvoiceContent(value: unknown): InvoiceContent {
  const from = raw(value)
  const customer = raw(from.customer)
  const trip = raw(from.trip)
  const seller = raw(from.seller)
  const items = Array.isArray(from.items) ? from.items.slice(0, 30).map(raw) : []
  return {
    customer: {
      name: text(customer.name, 160),
      email: text(customer.email, 180).toLowerCase(),
      phone: text(customer.phone, 40),
      address: text(customer.address, 400),
      gstin: text(customer.gstin, 20).toUpperCase().replace(/\s+/g, ''),
      stateCode: text(customer.stateCode, 2),
    },
    trip: { title: text(trip.title, 160), destination: text(trip.destination, 120), dates: text(trip.dates, 80) },
    items: items.map((item) => ({
      description: text(item.description, 400),
      sac: text(item.sac, 8),
      quantity: amount(item.quantity, 10_000),
      rate: amount(item.rate),
    })),
    discount: amount(from.discount),
    taxMode: from.taxMode === 'exclusive' ? 'exclusive' : 'inclusive',
    taxRate: Math.min(40, amount(from.taxRate)),
    tcsRate: Math.min(40, amount(from.tcsRate)),
    template: readTemplate(from.template),
    templateId: text(from.templateId, 40) || null,
    seller: from.seller ? (seller as unknown as InvoiceSeller) : null,
  }
}

export function toInvoice(row: InvoiceRow): Invoice {
  return {
    id: row.id,
    leadId: row.lead_id,
    number: row.number,
    status: row.status === 'issued' || row.status === 'cancelled' ? row.status : 'draft',
    issueDate: row.issue_date,
    dueDate: row.due_date,
    total: Number(row.total) || 0,
    content: readInvoiceContent(row.content),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    issuedAt: row.issued_at,
    sentAt: row.sent_at,
    cancelledAt: row.cancelled_at,
    cancelReason: row.cancel_reason,
  }
}

export function toPaymentRequest(row: PaymentRequestRow): PaymentRequest {
  return {
    id: row.id,
    leadId: row.lead_id,
    invoiceId: row.invoice_id,
    linkId: row.link_id,
    email: row.payer_email,
    amount: row.amount,
    method: row.method === 'gateway' || row.method === 'bank_transfer' ? row.method : 'upi',
    status: row.status as PaymentRequestStatus,
    reference: row.reference,
    note: row.note,
    createdAt: row.created_at,
  }
}

export type InvoiceTotals = {
  gross: number
  discount: number
  taxable: number
  /** False when the business has no GSTIN: then no GST is charged or shown. */
  taxed: boolean
  sameState: boolean
  cgst: number
  sgst: number
  igst: number
  tcs: number
  roundOff: number
  total: number
}

export function invoiceTotals(content: InvoiceContent, seller: Pick<InvoiceSeller, 'gstin' | 'stateCode'>): InvoiceTotals {
  const gross = round2(content.items.reduce((sum, item) => sum + round2(item.quantity * item.rate), 0))
  const discount = Math.min(gross, content.discount)
  const net = round2(gross - discount)
  const taxed = Boolean(seller.gstin) && content.taxRate > 0
  const home = seller.stateCode || seller.gstin.slice(0, 2)
  const sameState = !content.customer.stateCode || content.customer.stateCode === home
  const rate = taxed ? content.taxRate / 100 : 0
  const base = content.taxMode === 'inclusive' ? net / (1 + rate) : net
  // The two halves have to match to the paisa.
  const half = sameState ? round2((base * rate) / 2) : 0
  const igst = sameState ? 0 : round2(base * rate)
  const tax = round2(half * 2 + igst)
  const taxable = content.taxMode === 'inclusive' ? round2(net - tax) : net
  const tcs = round2(((taxable + tax) * content.tcsRate) / 100)
  const exact = round2(taxable + tax + tcs)
  const total = Math.round(exact)
  return { gross, discount, taxable, taxed, sameState, cgst: half, sgst: half, igst, tcs, roundOff: round2(total - exact), total }
}

/** What still has to be filled in before a draft can be issued. */
export function invoiceProblem(content: InvoiceContent, seller: InvoiceSeller): string | null {
  if (!content.customer.name) return 'Add the customer’s name.'
  if (content.items.length === 0) return 'Add at least one line.'
  if (content.items.some((item) => !item.description)) return 'Describe every line.'
  if (content.items.some((item) => item.quantity <= 0)) return 'Every line needs a quantity.'
  if (invoiceTotals(content, seller).total <= 0) return 'The invoice total has to be more than zero.'
  if (seller.gstin && !(seller.legalName && seller.address)) return 'Add the registered name and address in Settings first.'
  if (seller.gstin && !content.customer.stateCode) return 'Choose the customer’s state. It decides which GST applies.'
  return null
}

export function sellerFrom(business: BusinessDetails, finance: FinanceSetup): InvoiceSeller {
  const { bankName, accountName, accountNumber, ifsc, upiId } = finance
  return { ...business, bankName, accountName, accountNumber, ifsc, upiId }
}

/** April to March, as "26-27". */
export function financialYear(ymd: string): string {
  const year = Number(ymd.slice(0, 4)) - (Number(ymd.slice(5, 7)) < 4 ? 1 : 0)
  return `${String(year % 100).padStart(2, '0')}-${String((year + 1) % 100).padStart(2, '0')}`
}

/** Money in minus money returned. */
export function paidTotal(payments: Pick<JourneyPayment, 'amount' | 'refund'>[]): number {
  return payments.reduce((sum, item) => sum + (item.refund ? -item.amount : item.amount), 0)
}

/**
 * How much of each issued invoice of one trip is paid. Money tied to an invoice counts there first.
 * The rest of what was paid settles the oldest invoices, so nothing shows as due that the customer has already paid.
 */
export function settleInvoices(
  invoices: Pick<Invoice, 'id' | 'status' | 'total' | 'issueDate' | 'createdAt'>[],
  payments: JourneyPayment[],
  paid: number,
): Map<string, number> {
  const issued = invoices.filter((item) => item.status === 'issued').sort((a, b) => (a.issueDate ?? '').localeCompare(b.issueDate ?? '') || a.createdAt.localeCompare(b.createdAt))
  const settled = new Map(issued.map((item) => [item.id, Math.max(0, Math.min(item.total, paidTotal(payments.filter((payment) => payment.invoiceId === item.id))))]))
  let spare = paid - [...settled.values()].reduce((sum, value) => sum + value, 0)
  for (const item of issued) {
    if (spare <= 0) break
    const add = Math.min(spare, item.total - settled.get(item.id)!)
    settled.set(item.id, settled.get(item.id)! + add)
    spare -= add
  }
  return settled
}

export type InvoiceState = 'draft' | 'cancelled' | 'paid' | 'part' | 'overdue' | 'due'

export function invoiceState(invoice: Pick<Invoice, 'status' | 'total' | 'dueDate'>, paid: number, today: string): InvoiceState {
  if (invoice.status !== 'issued') return invoice.status
  if (paid >= invoice.total) return 'paid'
  if (invoice.dueDate && invoice.dueDate < today) return 'overdue'
  return paid > 0 ? 'part' : 'due'
}

/** A trip owes at least what has been invoiced for it, because tax can be added on top of the quote. */
export function tripTotal(agreed: number | null, invoices: Pick<Invoice, 'status' | 'total'>[]): number | null {
  const issued = invoices.filter((item) => item.status === 'issued').reduce((sum, item) => sum + item.total, 0)
  if (agreed === null) return issued > 0 ? issued : null
  return Math.max(agreed, issued)
}

export function upiLink(seller: Pick<InvoiceSeller, 'upiId' | 'accountName' | 'legalName' | 'tradeName'>, amountDue: number, note: string): string {
  // The UPI ID was checked when it was saved. Some apps do not read it when its @ is encoded.
  const name = seller.accountName || seller.legalName || seller.tradeName
  const parts = [`pa=${seller.upiId}`, `pn=${encodeURIComponent(name.slice(0, 60))}`]
  if (amountDue > 0) parts.push(`am=${amountDue.toFixed(2)}`)
  parts.push('cu=INR', `tn=${encodeURIComponent(note.replace(/[^A-Za-z0-9 /-]/g, '').slice(0, 50))}`)
  return `upi://pay?${parts.join('&')}`
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function underThousand(value: number): string {
  const hundred = Math.floor(value / 100)
  const rest = value % 100
  const tail = rest < 20 ? ONES[rest]! : `${TENS[Math.floor(rest / 10)]}${rest % 10 ? ` ${ONES[rest % 10]}` : ''}`
  return [hundred ? `${ONES[hundred]} Hundred` : '', tail].filter(Boolean).join(' ')
}

/** 1,05,000 as "One Lakh Five Thousand Rupees Only". */
export function rupeesInWords(value: number): string {
  let left = Math.round(value)
  if (left <= 0) return 'Zero Rupees Only'
  const parts: string[] = []
  const crore = Math.floor(left / 10_000_000)
  if (crore) parts.push(`${crore > 999 ? crore : underThousand(crore)} Crore`)
  left %= 10_000_000
  for (const [size, word] of [[100_000, 'Lakh'], [1000, 'Thousand']] as const) {
    const count = Math.floor(left / size)
    if (count) parts.push(`${underThousand(count)} ${word}`)
    left %= size
  }
  if (left) parts.push(underThousand(left))
  return `${parts.join(' ')} Rupees Only`
}

export function placeOfSupply(content: InvoiceContent, seller: InvoiceSeller): string {
  const code = content.customer.stateCode || seller.stateCode || seller.gstin.slice(0, 2)
  const name = stateName(code)
  return name ? `${name} (${code})` : ''
}
