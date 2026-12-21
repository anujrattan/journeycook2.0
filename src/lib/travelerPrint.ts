import type { TravelerTrip } from '../../shared/journey'
import { longDate, rupees } from './tripFormat'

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

/** Open a clean, printable A4 itinerary summary for the traveler (zero internal supplier costs). */
export function openTravelerPrintView(trip: TravelerTrip): boolean {
  const win = window.open('', '_blank', 'width=900,height=1000')
  if (!win) return false

  const logoUrl = new URL('/assets/logos/JC - No bg.png', window.location.origin).toString()
  const dates = trip.start ? `${longDate(trip.start)}${trip.end ? ` – ${longDate(trip.end)}` : ''}` : 'Dates to be confirmed'

  const daysHtml = trip.days
    .map(
      (day, index) => `
      <section class="day">
        <div class="day-head">
          <span class="day-num">Day ${index + 1}</span>
          <h3>${esc(day.title || `Day ${index + 1}`)}</h3>
          ${day.date ? `<span class="day-date">${esc(longDate(day.date))}</span>` : ''}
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
            : ''
        }
      </section>`,
    )
    .join('')

  const quoteHtml = trip.quote
    ? `
      <section class="block">
        <h2>Quote</h2>
        <div class="grid">
          <div><span class="label">Package</span><strong>${esc(trip.quote.title)}</strong></div>
          <div><span class="label">Total</span><strong>${esc(rupees(trip.quote.amount) ?? 'To be confirmed')}</strong></div>
          ${trip.quote.validUntil ? `<div><span class="label">Valid until</span><strong>${esc(longDate(trip.quote.validUntil))}</strong></div>` : ''}
        </div>
        ${trip.quote.summary ? `<p class="body">${lines(trip.quote.summary)}</p>` : ''}
        ${trip.quote.includes ? `<p class="body">${lines(trip.quote.includes)}</p>` : ''}
      </section>`
    : ''

  const paymentHtml =
    trip.total !== null || trip.payments.length > 0
      ? `
      <section class="block">
        <h2>Payments</h2>
        <div class="grid">
          <div><span class="label">Total</span><strong>${esc(rupees(trip.total) ?? '—')}</strong></div>
          <div><span class="label">Paid</span><strong>${esc(rupees(trip.paid ?? 0) ?? '—')}</strong></div>
          <div><span class="label">Balance</span><strong>${esc(trip.balance === null ? '—' : trip.balance <= 0 ? 'Settled' : rupees(trip.balance))}</strong></div>
        </div>
      </section>`
      : ''

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(trip.title)} — JourneyCook</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0b1426; line-height: 1.5; }
    .page { max-width: 820px; margin: 0 auto; padding: 32px; }
    header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #2b3990; padding-bottom: 14px; }
    header img { height: 42px; width: auto; object-fit: contain; }
    h1 { margin: 24px 0 4px; font-size: 28px; }
    .sub { margin: 0; color: #4b6280; font-size: 14px; }
    .block { margin-top: 26px; break-inside: avoid; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: #2b3990; border-bottom: 1px solid #e2e6ec; padding-bottom: 6px; margin: 0 0 12px; }
    .grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; background: #f5f3ef; padding: 14px; border-radius: 8px; }
    .label { display: block; font-size: 12px; color: #4b6280; }
    .body { font-size: 14px; color: #4b6280; margin: 10px 0 0; }
    .day { border: 1px solid #e2e6ec; border-radius: 8px; padding: 14px; margin-bottom: 10px; break-inside: avoid; }
    .day-head { display: flex; align-items: baseline; gap: 10px; }
    .day-num { font-size: 12px; font-weight: 700; color: #8f5230; text-transform: uppercase; }
    .day-head h3 { margin: 0; font-size: 16px; flex: 1; }
    .day-date { font-size: 13px; color: #4b6280; }
    .activities { list-style: none; padding: 0; margin: 10px 0 0; display: grid; gap: 8px; }
    .activities li { display: grid; grid-template-columns: 56px 1fr; gap: 8px; font-size: 14px; }
    .time { color: #4b6280; font-variant-numeric: tabular-nums; font-size: 13px; }
    .activities p { margin: 2px 0 0; color: #4b6280; font-size: 13px; }
    .actions { display: flex; justify-content: flex-end; margin-bottom: 12px; }
    button { background: #0e1726; color: #fff; border: 0; border-radius: 999px; padding: 9px 18px; font-weight: 600; cursor: pointer; }
    @media print { .actions { display: none; } .page { padding: 0; } @page { margin: 14mm; } }
  </style>
</head>
<body>
  <div class="page">
    <div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div>
    <header>
      <img src="${esc(logoUrl)}" alt="JourneyCook" />
      <div style="text-align:right;font-size:13px;color:#4b6280;">${esc(trip.statusLabel)}</div>
    </header>
    <h1>${esc(trip.title)}</h1>
    <p class="sub">${esc([trip.destination, dates].filter(Boolean).join(' · '))}</p>
    ${quoteHtml}
    ${daysHtml ? `<section class="block"><h2>Itinerary</h2>${daysHtml}</section>` : ''}
    ${paymentHtml}
  </div>
</body>
</html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}
