import { AlertTriangle, Clock3, CreditCard, FileText } from 'lucide-react'
import { useState } from 'react'
import type { TravelerTrip, TripBilling } from '../../../../shared/journey'
import { navigate } from '../../../lib/navigate'
import { payOnline, reportPayment } from '../../../lib/payClient'
import { TravelerSignedOut } from '../../../lib/travelerClient'
import { longDate, rupees } from '../../../lib/tripFormat'
import { PayWays } from './PayWays'
import { cta, field, StatusPill } from './ui'

const STATE: Record<TripBilling['invoices'][number]['state'], { label: string; tone: 'ok' | 'attention' | 'neutral' }> = {
  paid: { label: 'Paid', tone: 'ok' },
  part: { label: 'Part paid', tone: 'neutral' },
  due: { label: 'Due', tone: 'neutral' },
  overdue: { label: 'Overdue', tone: 'attention' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
}

/** Invoices and ways to pay, for the person the trip is booked under. */
export function TripPay({ trip, billing, onUpdated }: { trip: TravelerTrip; billing: TripBilling; onUpdated: (trip: TravelerTrip, message: string) => void }) {
  const open = billing.invoices.filter((item) => item.state !== 'paid' && item.state !== 'cancelled')
  const balance = Math.max(0, trip.balance ?? 0)
  const waiting = billing.waiting.reduce((sum, item) => sum + item.amount, 0)
  const asked = billing.links.reduce((sum, link) => sum + link.amount, 0)
  const canPay = balance - asked > 0 && (billing.online || billing.upi !== null || billing.bank !== null)

  return (
    <div className="mt-5 grid gap-5">
      {billing.declined.map((item) => (
        <p key={item.id} className="flex gap-3 rounded-2xl bg-danger/[0.07] p-4 text-sm leading-relaxed text-primary">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
          <span>
            We could not find your payment of {rupees(item.amount)}
            {item.reference ? ` (reference ${item.reference})` : ''}.{item.note ? ` ${item.note}` : ''}
          </span>
        </p>
      ))}
      {billing.waiting.length > 0 ? (
        <p className="flex gap-3 rounded-2xl bg-navy/[0.06] p-4 text-sm leading-relaxed text-primary">
          <Clock3 className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden />
          <span>
            {rupees(waiting)} is waiting to be confirmed. It counts towards your balance once we see it in our account.
          </span>
        </p>
      ) : null}

      {billing.links.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-primary">Ready to pay</h3>
          <ul className="mt-2 grid gap-2">
            {billing.links.map((link) => (
              <li key={link.code} className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl bg-navy/[0.05] p-4">
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block text-lg font-semibold text-primary tabular-nums">{rupees(link.amount)}</span>
                  <span className="block text-sm text-secondary">
                    {link.purpose}
                    {link.dueDate ? ` · pay by ${longDate(link.dueDate)}` : ''}
                  </span>
                </span>
                <a href={link.url} target="_blank" rel="noreferrer" aria-label={`Pay ${rupees(link.amount)} for ${link.purpose}. Opens Razorpay in a new tab`} className={`${cta} max-sm:w-full`}>
                  <CreditCard className="size-4" aria-hidden />
                  Pay now
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-secondary">Opens Razorpay. Your payment shows here once it goes through.</p>
        </div>
      ) : null}

      {billing.invoices.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-primary">Invoices</h3>
          <ul className="mt-2 divide-y divide-primary/[0.06] border-y border-primary/[0.06]">
            {billing.invoices.map((item) => (
              <li key={item.id}>
                <a
                  href={`/api/traveler/invoice?trip=${trip.id}&id=${item.id}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Invoice ${item.number}, ${rupees(item.total)}, ${STATE[item.state].label}. Opens in a new tab`}
                  className="flex min-h-14 items-center gap-3 rounded-lg py-3 text-sm transition-colors hover:bg-background/60 focus-visible:outline-2 focus-visible:outline-navy"
                >
                  <FileText className="size-4 shrink-0 text-secondary" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-primary">{item.number}</span>
                    <span className="block text-xs text-secondary">
                      {rupees(item.total)}
                      {item.dueDate && item.state !== 'paid' && item.state !== 'cancelled' ? ` · due ${longDate(item.dueDate)}` : ''}
                    </span>
                  </span>
                  <StatusPill tone={STATE[item.state].tone}>{STATE[item.state].label}</StatusPill>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {canPay ? <PayForm key={`${balance - asked}-${waiting}-${open.length}`} trip={trip} billing={billing} open={open} balance={balance - asked} waiting={waiting} onUpdated={onUpdated} /> : null}
    </div>
  )
}

/** Someone whose sign-in ran out goes to the sign-in page instead of seeing an error. */
function signedIn(work: () => Promise<void>) {
  return () =>
    work().catch((reason: unknown) => {
      if (reason instanceof TravelerSignedOut) navigate('/login?next=%2Fdashboard', { replace: true })
      else throw reason
    })
}

function PayForm({
  trip,
  billing,
  open,
  balance,
  waiting,
  onUpdated,
}: {
  trip: TravelerTrip
  billing: TripBilling
  open: TripBilling['invoices']
  balance: number
  waiting: number
  onUpdated: (trip: TravelerTrip, message: string) => void
}) {
  // The oldest open invoice is what is asked for now. Without one, it is the whole balance.
  const first = open.filter((item) => item.total - item.paid > billing.links.reduce((sum, link) => sum + (link.invoiceId === item.id ? link.amount : 0), 0)).sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))[0]
  const [invoiceId, setInvoiceId] = useState(first?.id ?? '')
  const invoice = open.find((item) => item.id === invoiceId)
  const asked = (id: string) => billing.links.filter((link) => link.invoiceId === id).reduce((sum, link) => sum + link.amount, 0)
  const most = invoice ? Math.max(0, Math.min(balance, invoice.total - invoice.paid - asked(invoice.id))) : balance
  const [typed, setTyped] = useState<string | null>(null)
  const amount = typed === null ? Math.max(0, most - waiting) || most : Math.round(Number(typed)) || 0

  return (
    <div>
      <h3 className="text-sm font-semibold text-primary">{billing.links.length > 0 ? 'Pay something else' : 'Make a payment'}</h3>
      <div className="mt-3 grid gap-4">
        {open.length > 0 ? (
          <label className="block text-xs font-semibold text-secondary">
            Paying for
            <select
              className={field}
              value={invoiceId}
              onChange={(event) => {
                setInvoiceId(event.target.value)
                setTyped(null)
              }}
            >
              {open.map((item) => (
                <option key={item.id} value={item.id}>
                  Invoice {item.number}: {rupees(item.total - item.paid)} due
                </option>
              ))}
              <option value="">Whole balance: {rupees(balance)}</option>
            </select>
          </label>
        ) : null}
        <label className="block text-xs font-semibold text-secondary">
          Amount in rupees
          <input type="number" inputMode="numeric" min={1} max={most} step={1} className={`${field} tabular-nums`} value={typed ?? (amount || '')} onChange={(event) => setTyped(event.target.value)} />
        </label>
        <PayWays
          billing={billing}
          amount={amount}
          problem={amount < 1 ? 'Enter the amount.' : amount > most ? `The most you can pay here is ${rupees(most)}.` : null}
          note={invoice?.number ? `Invoice ${invoice.number}` : trip.title}
          onOnline={signedIn(async () => {
            const next = await payOnline({ trip: trip.id, invoice: invoiceId || null, amount })
            if (next) onUpdated(next, `Thank you. ${rupees(amount)} was received.`)
          })}
          onReport={(method, reference) =>
            signedIn(async () => {
              const next = await reportPayment({ trip: trip.id, invoice: invoiceId || null, amount, method, reference })
              onUpdated(next, 'Thank you. We will confirm your payment once we see it in our account.')
            })()
          }
        />
      </div>
    </div>
  )
}
