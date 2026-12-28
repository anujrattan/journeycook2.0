/** One invoice page, used for the preview, the print view and the customer's copy, so they always match. */

import { invoiceTotals, placeOfSupply, rupeesInWords, upiLink, type InvoiceContent, type InvoiceSeller } from './finance'
import { qrSvg } from './qr'
import { stateName } from './settings'

export type InvoiceView = {
  number: string | null
  status: 'draft' | 'issued' | 'cancelled'
  issueDate: string | null
  dueDate: string | null
  content: InvoiceContent
  seller: InvoiceSeller
  paid: number
  logoUrl: string
  payOnline: boolean
}

function esc(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}
const lines = (value: string) => esc(value).replaceAll('\n', '<br>')
const rupees = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const plain = (value: number) => value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function day(ymd: string | null): string {
  if (!ymd) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${ymd}T00:00:00Z`))
}

/** Dark or white text, whichever reads better on the colour. */
function inkOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#14181f' : '#ffffff'
}

export function invoiceTitle(seller: Pick<InvoiceSeller, 'gstin'>): string {
  return seller.gstin ? 'Tax invoice' : 'Invoice'
}

/** The state on its own line, unless the address already says it. */
function stateLine(party: { stateCode: string; address: string }): string {
  const name = stateName(party.stateCode)
  return name && !party.address.toLowerCase().includes(name.toLowerCase()) ? esc(name) : ''
}

export function invoiceHtml(view: InvoiceView, options: { toolbar?: boolean } = {}): string {
  const { content, seller } = view
  const { template, customer } = content
  const sums = invoiceTotals(content, seller)
  const due = Math.max(0, sums.total - view.paid)
  const percent = (value: number) => `${Number(value.toFixed(2))}%`
  const seal = view.status === 'cancelled' ? 'Cancelled' : view.status === 'draft' ? 'Draft' : view.paid >= sums.total ? 'Paid' : ''
  const row = (label: string, value: string, strong = false) => `<tr${strong ? ' class="grand"' : ''}><th scope="row">${esc(label)}</th><td>${value}</td></tr>`
  const showUpi = !view.payOnline && template.showUpi && seller.upiId && view.status !== 'cancelled' && due > 0
  const showBank = !view.payOnline && template.showBank && seller.accountNumber
  const showOnline = view.payOnline && view.status !== 'cancelled' && due > 0
  const supply = seller.gstin ? placeOfSupply(content, seller) : ''
  const sac = content.items.some((item) => item.sac) && Boolean(seller.gstin)

  const totals = [
    row('Subtotal', rupees(sums.gross)),
    sums.discount > 0 ? row('Discount', `− ${rupees(sums.discount)}`) : '',
    sums.taxed ? row(content.taxMode === 'inclusive' ? 'Taxable value (tax included above)' : 'Taxable value', rupees(sums.taxable)) : '',
    sums.taxed && sums.sameState ? row(`CGST ${percent(content.taxRate / 2)}`, rupees(sums.cgst)) + row(`SGST ${percent(content.taxRate / 2)}`, rupees(sums.sgst)) : '',
    sums.taxed && !sums.sameState ? row(`IGST ${percent(content.taxRate)}`, rupees(sums.igst)) : '',
    sums.tcs > 0 ? row(`TCS ${percent(content.tcsRate)}`, rupees(sums.tcs)) : '',
    sums.roundOff !== 0 ? row('Round off', `${sums.roundOff < 0 ? '− ' : ''}${rupees(Math.abs(sums.roundOff))}`) : '',
    row('Total', rupees(sums.total), true),
    view.paid > 0 && view.status !== 'draft' ? row('Paid', rupees(view.paid)) + row('Balance due', rupees(due)) : '',
  ].join('')

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc([invoiceTitle(seller), view.number ?? 'draft', customer.name].filter(Boolean).join(' '))}</title>
<style>
:root{--accent:${template.accent};--on:${inkOn(template.accent)};--ink:#14181f;--soft:#59616e;--line:#dfe3e9}
*{box-sizing:border-box}
body{margin:0;background:#eef0f3;color:var(--ink);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans",sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.bar{display:flex;justify-content:flex-end;max-width:820px;margin:0 auto;padding:16px 16px 0}
.bar button{min-height:44px;border:0;border-radius:8px;background:#14181f;color:#fff;padding:0 18px;font:600 14px/1 inherit;font-family:inherit;cursor:pointer}
.page{position:relative;max-width:820px;margin:16px auto;background:#fff;padding:44px;overflow:hidden}
header{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}
header img{height:56px;width:auto;max-width:220px;object-fit:contain;object-position:left}
.brand{font-size:20px;font-weight:700}
.from{margin-top:10px;color:var(--soft);font-size:13px}
.from strong{color:var(--ink)}
.head{text-align:right}
h1{margin:0;font-size:26px;line-height:1.15;font-weight:700;color:var(--accent)}
.number{margin-top:4px;font-size:15px;font-weight:600}
dl{display:grid;grid-template-columns:auto auto;justify-content:end;gap:2px 14px;margin:12px 0 0;font-size:13px}
dt{color:var(--soft)}dd{margin:0;font-weight:600}
.parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;margin:28px 0;padding:20px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
h2{margin:0 0 6px;font-size:12px;font-weight:600;color:var(--soft)}
.parties p{margin:0;overflow-wrap:anywhere}.parties .name{font-weight:700;font-size:15px}
.muted{color:var(--soft);font-size:13px}
table{width:100%;border-collapse:collapse}
.items th{padding:9px 10px;font-size:12px;font-weight:600;color:var(--soft);text-align:right;border-bottom:2px solid var(--accent)}
.items td{padding:12px 10px;text-align:right;vertical-align:top;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}
.items th:first-child,.items td:first-child{text-align:left;padding-left:0}.items th:last-child,.items td:last-child{padding-right:0}
.items td:first-child{white-space:pre-line;overflow-wrap:anywhere}
.under{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,320px);gap:28px;margin-top:20px;align-items:start}
.sums th{padding:5px 0;font-weight:400;color:var(--soft);text-align:left}.sums td{padding:5px 0;text-align:right;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}
.sums .grand th,.sums .grand td{border-top:2px solid var(--accent);padding-top:10px;font-size:18px;font-weight:700;color:var(--ink)}
.words{font-size:13px}
.pay{display:flex;gap:18px;align-items:flex-start;margin-top:20px;break-inside:avoid}
.pay svg{width:112px;height:112px;flex:none;border:1px solid var(--line)}
.block{margin-top:22px;break-inside:avoid;font-size:13px}
.block p{margin:0;color:var(--soft)}
footer{margin-top:28px;padding-top:14px;border-top:1px solid var(--line);font-size:12px;color:var(--soft);text-align:center}
.seal{position:absolute;top:46%;left:50%;transform:translate(-50%,-50%) rotate(-18deg);font-size:92px;font-weight:800;color:${seal === 'Paid' ? '#0c6a45' : '#8a1f3d'};opacity:.09;pointer-events:none;white-space:nowrap}
.bold header{margin:-44px -44px 0;padding:32px 44px;background:var(--accent);color:var(--on)}
.bold header h1,.bold header .from,.bold header .from strong,.bold header dt{color:inherit}
.bold header img{background:#fff;border-radius:8px;padding:8px 12px;height:64px}
.bold .parties{border-top:0;margin-top:8px}
.minimal{padding:56px}
.minimal h1{color:var(--ink);font-weight:500;font-size:30px}
.minimal .parties{border:0;padding:0;margin:44px 0 36px}
.minimal .items th{border-bottom:1px solid var(--ink)}
.minimal .sums .grand th,.minimal .sums .grand td{border-top:1px solid var(--ink)}
@media(max-width:640px){.page,.minimal{padding:24px 18px;margin:12px 0}.bold header{margin:-24px -18px 0;padding:22px 18px}header,.under{display:block}.head{text-align:left;margin-top:20px}dl{justify-content:start}.sums{margin-top:20px}.parties{grid-template-columns:minmax(0,1fr)}.items .extra{display:none}}
@media print{body{background:#fff}.bar{display:none}.page{margin:0;max-width:none;padding:0}.minimal{padding:0}.bold header{margin:0 0 8px;padding:22px 24px}@page{size:A4;margin:14mm}}
</style></head>
<body>${options.toolbar ? '<div class="bar"><button type="button" onclick="window.print()">Print or save as PDF</button></div>' : ''}
<main class="page ${template.layout}">
${seal ? `<div class="seal" aria-hidden="true">${seal}</div>` : ''}
<header><div>
${template.showLogo && view.logoUrl ? `<img src="${esc(view.logoUrl)}" alt="${esc(seller.tradeName)}">` : `<div class="brand">${esc(seller.tradeName)}</div>`}
<div class="from">${[
    seller.legalName && seller.legalName !== seller.tradeName ? `<strong>${esc(seller.legalName)}</strong>` : '',
    seller.address ? lines(seller.address) : '',
    stateLine(seller),
    seller.gstin ? `GSTIN ${esc(seller.gstin)}` : '',
    seller.pan ? `PAN ${esc(seller.pan)}` : '',
    [seller.phone, seller.email].filter(Boolean).map(esc).join(' · '),
  ].filter(Boolean).join('<br>')}</div>
</div><div class="head"><h1>${invoiceTitle(seller)}</h1>
<div class="number">${esc(view.number ?? 'Number given when issued')}</div>
<dl><dt>Date</dt><dd>${day(view.issueDate)}</dd>${view.dueDate ? `<dt>Due by</dt><dd>${day(view.dueDate)}</dd>` : ''}${supply ? `<dt>Place of supply</dt><dd>${esc(supply)}</dd>` : ''}</dl></div></header>
<section class="parties"><div><h2>Billed to</h2><p class="name">${esc(customer.name || 'Customer')}</p><p class="muted">${[
    customer.address ? lines(customer.address) : '',
    stateLine(customer),
    customer.gstin ? `GSTIN ${esc(customer.gstin)}` : '',
    [customer.phone, customer.email].filter(Boolean).map(esc).join(' · '),
  ].filter(Boolean).join('<br>')}</p></div>
${template.showTrip && content.trip.title ? `<div><h2>Trip</h2><p class="name">${esc(content.trip.title)}</p><p class="muted">${[content.trip.destination, content.trip.dates].filter(Boolean).map(esc).join('<br>')}</p></div>` : ''}</section>
<table class="items"><thead><tr><th scope="col">Description</th>${sac ? '<th scope="col" class="extra">SAC</th>' : ''}<th scope="col" class="extra">Qty</th><th scope="col" class="extra">Rate</th><th scope="col">Amount</th></tr></thead><tbody>
${content.items.map((item) => `<tr><td>${esc(item.description || '—')}</td>${sac ? `<td class="extra">${esc(item.sac)}</td>` : ''}<td class="extra">${Number(item.quantity.toFixed(2))}</td><td class="extra">${plain(item.rate)}</td><td>${plain(Math.round(item.quantity * item.rate * 100) / 100)}</td></tr>`).join('')}
</tbody></table>
<section class="under"><div>${template.showWords ? `<div class="words"><h2>Amount in words</h2>${esc(rupeesInWords(sums.total))}</div>` : ''}
${showOnline ? '<div class="pay"><div class="muted"><h2>How to pay</h2>Use the payment link we send you, or pay from your trip dashboard. UPI, cards and net banking all work.</div></div>' : ''}${showUpi || showBank ? `<div class="pay">${showUpi ? qrSvg(upiLink(seller, due, `Invoice ${view.number ?? ''}`), 'Scan to pay by UPI') : ''}<div class="muted"><h2>How to pay</h2>${[
    showUpi ? `UPI: ${esc(seller.upiId)}` : '',
    showBank ? [seller.accountName, seller.bankName, `A/c ${seller.accountNumber}`, seller.ifsc ? `IFSC ${seller.ifsc}` : ''].filter(Boolean).map(esc).join('<br>') : '',
  ].filter(Boolean).join('<br>')}</div></div>` : ''}</div>
<table class="sums"><tbody>${totals}</tbody></table></section>
${template.notes ? `<section class="block"><h2>Notes</h2><p>${lines(template.notes)}</p></section>` : ''}
${template.terms ? `<section class="block"><h2>Terms</h2><p>${lines(template.terms)}</p></section>` : ''}
${template.footer ? `<footer>${lines(template.footer)}</footer>` : ''}
</main></body></html>`
}
