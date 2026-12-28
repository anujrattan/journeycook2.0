import { sellerFrom, type Invoice, type InvoiceSeller } from './finance'
import type { InvoiceView } from './invoiceHtml'
import type { Settings } from './settings'

/**
 * A draft shows today's business details. An issued invoice keeps the ones it was issued with.
 * With online payment on, it says to pay online instead of listing the UPI ID and bank account.
 */
export function invoiceView(invoice: Invoice, settings: Settings, paid: number, logoUrl: string, gatewayReady: boolean): InvoiceView {
  const seller: InvoiceSeller = invoice.content.seller ?? sellerFrom(settings.business, settings.finance)
  return {
    number: invoice.number,
    status: invoice.status,
    issueDate: invoice.issueDate,
    dueDate: invoice.dueDate,
    content: invoice.content,
    seller,
    paid,
    logoUrl,
    payOnline: gatewayReady && settings.finance.payOnline,
  }
}
