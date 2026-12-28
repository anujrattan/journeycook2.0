import { sellerFrom, type InvoiceContent } from '../../shared/finance'
import { invoiceHtml, type InvoiceView } from '../../shared/invoiceHtml'
import type { Settings } from '../../shared/settings'
import { brand } from '../config/brand'

export function logoUrl(): string {
  return new URL(brand.logo.src, window.location.origin).toString()
}

/** Opens the print view, from where it can be saved as a PDF. False when the browser blocked the window. */
export function printInvoice(view: InvoiceView): boolean {
  const win = window.open('', '_blank', 'width=940,height=1000')
  if (!win) return false
  win.document.open()
  win.document.write(invoiceHtml(view, { toolbar: true }))
  win.document.close()
  return true
}

export function draftView(content: InvoiceContent, settings: Settings, gatewayReady: boolean, dates: { issueDate: string | null; dueDate: string | null }): InvoiceView {
  return { number: null, status: 'draft', ...dates, content, seller: sellerFrom(settings.business, settings.finance), paid: 0, logoUrl: logoUrl(), payOnline: gatewayReady && settings.finance.payOnline }
}
