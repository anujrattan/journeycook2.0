import { brand } from '../config/brand'
import type { CrmLead } from '../../shared/crm'
import type { Journey } from '../../shared/journey'
import { formatDay, fullName, money } from './crmFormat'

function esc(value: string | null | undefined): string {
  return (value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function lines(value: string | null | undefined): string {
  return esc(value).replaceAll('\n', '<br />')
}

/** Open a clean, printable A4 summary of the trip itinerary, quote, and travelers (Save as PDF via browser print). */
export function openTripPrintView(lead: CrmLead, journey: Journey): boolean {
  const trip = journey.trip
  if (!trip) return false
  const win = window.open('', '_blank', 'width=900,height=1000')
  if (!win) return false

  const customer = fullName(lead)
  const quote = journey.quote
  const dates = trip.start ? `${formatDay(trip.start, true)}${trip.end ? ` – ${formatDay(trip.end, true)}` : ''}` : 'Dates to be confirmed'
  const logoUrl = new URL(brand.logo.src, window.location.origin).toString()

  const daysHtml = journey.days
    .map(
      (day, index) => `
      <section class="day">
        <div class="day-head">
          <span class="day-num">Day ${index + 1}</span>
          <h3>${esc(day.title || `Day ${index + 1}`)}</h3>
          ${day.date ? `<span class="day-date">${esc(formatDay(day.date, true))}</span>` : ''}
        </div>
        ${
          day.activities.length
            ? `<ul class="activities">${day.activities
                .map(
                  (act) => `
                  <li>
                    <span class="time">${esc(act.time ?? '')}</span>
                    <div>
                      <strong>${esc(act.title)}</strong>
                      ${act.note ? `<p>${lines(act.note)}</p>` : ''}
                    </div>
                  </li>`,
                )
                .join('')}</ul>`
            : day.detail
              ? `<p class="detail">${lines(day.detail)}</p>`
              : ''
        }
      </section>`,
    )
    .join('')

  const quoteHtml = quote
    ? `
      <section class="block">
        <h2>Quote</h2>
        <div class="quote-grid">
          <div><span class="label">Title</span><strong>${esc(quote.title)}</strong></div>
          <div><span class="label">Price</span><strong class="price">${esc(money(quote.amount) ?? 'To be confirmed')}</strong></div>
          ${quote.validUntil ? `<div><span class="label">Valid until</span><strong>${esc(formatDay(quote.validUntil, true))}</strong></div>` : ''}
        </div>
        ${quote.summary ? `<div class="sub"><span class="label">Summary</span><p>${lines(quote.summary)}</p></div>` : ''}
        ${quote.includes ? `<div class="sub"><span class="label">What’s included</span><p>${lines(quote.includes)}</p></div>` : ''}
      </section>`
    : ''

  const partyHtml = journey.party.length
    ? `
      <section class="block">
        <h2>Travelers (${journey.party.length})</h2>
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Phone / Email</th><th>Meal</th><th>Room</th></tr></thead>
          <tbody>
            ${journey.party
              .map(
                (member) => `
                <tr>
                  <td>${esc(member.name)}</td>
                  <td>${member.role === 'organizer' ? 'Organizer' : 'Traveler'}</td>
                  <td>${esc([member.phone, member.email].filter(Boolean).join(' · ') || '—')}</td>
                  <td>${esc(member.meal || '—')}</td>
                  <td>${esc(member.room || '—')}</td>
                </tr>`,
              )
              .join('')}
          </tbody>
        </table>
      </section>`
    : ''

  const total = trip.total ?? quote?.amount ?? null
  const paid = trip.paid ?? 0
  const balance = total !== null ? total - paid : null
  const paymentHtml =
    // Agents do not get totals or payments, so their print leaves this out.
    lead.booking?.finance && (total !== null || journey.payments.length > 0)
      ? `
      <section class="block">
        <h2>Payments</h2>
        <div class="quote-grid">
          <div><span class="label">Total</span><strong>${esc(money(total) ?? '—')}</strong></div>
          <div><span class="label">Paid</span><strong>${esc(money(paid) ?? '—')}</strong></div>
          <div><span class="label">Balance due</span><strong>${esc(balance !== null ? money(balance) : '—')}</strong></div>
        </div>
      </section>`
      : ''

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(trip.title)} — ${esc(brand.name)}</title>
  <style>
    :root { --accent: ${esc(brand.colors.accent)}; --ink: #141b2b; --soft: #4f5a6d; --line: #dfe3ea; --bg: #f6f7f9; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: var(--ink); line-height: 1.5; background: #fff; }
    .page { max-width: 820px; margin: 0 auto; padding: 32px; }
    header { display: flex; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 2px solid var(--accent); padding-bottom: 16px; }
    header img { height: 44px; width: auto; object-fit: contain; }
    .meta { text-align: right; font-size: 13px; color: var(--soft); }
    h1 { margin: 24px 0 6px; font-size: 28px; line-height: 1.15; }
    .subtitle { margin: 0; color: var(--soft); font-size: 14px; }
    .block { margin-top: 28px; break-inside: avoid; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); margin: 0 0 12px; border-bottom: 1px solid var(--line); padding-bottom: 6px; }
    .quote-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; background: var(--bg); padding: 14px 16px; border-radius: 8px; }
    .label { display: block; font-size: 12px; color: var(--soft); margin-bottom: 2px; }
    .price { font-size: 18px; }
    .sub { margin-top: 12px; font-size: 14px; }
    .sub p { margin: 4px 0 0; }
    .day { border: 1px solid var(--line); border-radius: 8px; padding: 14px 16px; margin-bottom: 12px; break-inside: avoid; }
    .day-head { display: flex; align-items: baseline; gap: 10px; }
    .day-num { font-size: 12px; font-weight: 700; color: var(--accent); text-transform: uppercase; }
    .day-head h3 { margin: 0; font-size: 16px; flex: 1; }
    .day-date { font-size: 13px; color: var(--soft); }
    .activities { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 8px; }
    .activities li { display: grid; grid-template-columns: 56px 1fr; gap: 8px; font-size: 14px; }
    .activities .time { color: var(--soft); font-variant-numeric: tabular-nums; font-size: 13px; }
    .activities p { margin: 2px 0 0; color: var(--soft); font-size: 13px; }
    .detail { margin: 8px 0 0; font-size: 14px; color: var(--soft); }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--line); }
    th { background: var(--bg); color: var(--soft); font-weight: 600; }
    .actions { display: flex; justify-content: flex-end; margin-bottom: 16px; }
    .print-btn { background: var(--accent); color: #fff; border: 0; border-radius: 6px; padding: 8px 16px; font-size: 14px; font-weight: 600; cursor: pointer; }
    footer { margin-top: 36px; border-top: 1px solid var(--line); padding-top: 12px; font-size: 12px; color: var(--soft); display: flex; justify-content: space-between; }
    @media print { .actions { display: none; } .page { padding: 0; } @page { margin: 14mm; } }
  </style>
</head>
<body>
  <div class="page">
    <div class="actions"><button class="print-btn" onclick="window.print()">Print / Save as PDF</button></div>
    <header>
      <img src="${esc(logoUrl)}" alt="${esc(brand.name)}" />
      <div class="meta">
        <div>Prepared for <strong>${esc(customer)}</strong></div>
        <div>${esc(trip.destination || '')}</div>
        <div>${esc(dates)}</div>
      </div>
    </header>
    <h1>${esc(trip.title)}</h1>
    <p class="subtitle">${esc([trip.destination, dates].filter(Boolean).join(' · '))}</p>
    ${quoteHtml}
    ${daysHtml ? `<section class="block"><h2>Itinerary</h2>${daysHtml}</section>` : ''}
    ${partyHtml}
    ${paymentHtml}
    <footer>
      <span>${esc(brand.name)}</span>
      <span>${esc(new Intl.DateTimeFormat(brand.region.locale, { dateStyle: 'medium', timeZone: brand.region.timeZone }).format(new Date()))}</span>
    </footer>
  </div>
</body>
</html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}
