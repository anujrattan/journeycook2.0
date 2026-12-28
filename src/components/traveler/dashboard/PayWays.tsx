import { Check, Copy, CreditCard, Landmark, Loader2, QrCode, Smartphone } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { upiLink } from '../../../../shared/finance'
import type { TripBilling } from '../../../../shared/journey'
import { qrSvg } from '../../../../shared/qr'
import { rupees } from '../../../lib/tripFormat'
import { cta, field, quiet } from './ui'

/** The ways to pay an amount: online, UPI or bank transfer. Used on a trip and on a payment link. */
export function PayWays({
  billing,
  amount,
  problem,
  note,
  onOnline,
  onReport,
}: {
  billing: Pick<TripBilling, 'online' | 'upi' | 'bank'>
  amount: number
  /** Why this amount cannot be paid, if it cannot. */
  problem: string | null
  /** Goes with a UPI payment, so it can be recognised in the bank. */
  note: string
  /** Both throw with a message when it did not work. */
  onOnline: () => Promise<void>
  onReport: (method: 'upi' | 'bank_transfer', reference: string) => Promise<void>
}) {
  const [way, setWay] = useState<'online' | 'upi' | 'bank'>(billing.online ? 'online' : billing.upi ? 'upi' : 'bank')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const link = billing.upi && amount > 0 ? upiLink({ upiId: billing.upi.id, accountName: billing.upi.name, legalName: '', tradeName: '' }, amount, note) : ''
  const code = useMemo(() => (link ? `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(link, 'UPI QR code'))}` : ''), [link])

  async function run(work: () => Promise<void>) {
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'That did not go through.')
    } finally {
      setBusy(false)
    }
  }

  function report(event: FormEvent) {
    event.preventDefault()
    void run(() => onReport(way === 'bank' ? 'bank_transfer' : 'upi', reference))
  }

  async function copy(value: string) {
    await navigator.clipboard.writeText(value).catch(() => undefined)
    setCopied(value)
    window.setTimeout(() => setCopied(null), 2000)
  }

  const ways = [
    ...(billing.online ? [{ id: 'online' as const, label: 'Pay online', icon: CreditCard }] : []),
    ...(billing.upi ? [{ id: 'upi' as const, label: 'UPI', icon: QrCode }] : []),
    ...(billing.bank ? [{ id: 'bank' as const, label: 'Bank', icon: Landmark }] : []),
  ]

  return (
    <div className="grid gap-4">
      {ways.length > 1 ? (
        <div role="group" aria-label="How to pay" className="grid auto-cols-fr grid-flow-col gap-1 rounded-full bg-background p-1">
          {ways.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={way === item.id}
              onClick={() => {
                setWay(item.id)
                setError(null)
              }}
              className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-navy ${way === item.id ? 'bg-white text-primary shadow-sm' : 'text-secondary hover:text-primary'}`}
            >
              <item.icon className="size-4 shrink-0" aria-hidden />
              {item.label}
            </button>
          ))}
        </div>
      ) : null}

      {way === 'online' ? (
        <>
          <button type="button" disabled={busy} onClick={() => void run(onOnline)} className={`${cta} w-full`}>
            {busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <CreditCard className="size-4" aria-hidden />}
            Pay {rupees(amount)}
          </button>
          <p className="text-xs text-secondary">Card, UPI, net banking or wallet, handled by Razorpay.</p>
        </>
      ) : (
        <>
          {way === 'upi' && billing.upi ? (
            <div className="flex flex-col gap-4 rounded-2xl bg-background/70 p-4 sm:flex-row sm:items-center">
              {code && !problem ? <img src={code} alt={`UPI QR code for ${rupees(amount)}`} className="size-40 self-center rounded-xl bg-white" /> : null}
              <div className="min-w-0 text-sm sm:flex-1">
                <p className="text-secondary">Scan with any UPI app, or pay to</p>
                <CopyRow value={billing.upi.id} copied={copied} onCopy={copy} />
                <p className="text-xs text-secondary">{billing.upi.name}</p>
                {link && !problem ? (
                  <a href={link} className={`${quiet} mt-3 w-full sm:hidden`}>
                    <Smartphone className="size-4 shrink-0" aria-hidden />
                    Open my UPI app
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
          {way === 'bank' && billing.bank ? (
            <dl className="grid gap-2 rounded-2xl bg-background/70 p-4 text-sm">
              {[
                ['Account name', billing.bank.accountName],
                ['Bank', billing.bank.bankName],
                ['Account number', billing.bank.accountNumber],
                ['IFSC', billing.bank.ifsc],
              ]
                .filter(([, value]) => value)
                .map(([name, value]) => (
                  <div key={name}>
                    <dt className="text-xs text-secondary">{name}</dt>
                    <dd>
                      <CopyRow value={value!} copied={copied} onCopy={copy} />
                    </dd>
                  </div>
                ))}
            </dl>
          ) : null}
          <form onSubmit={report} className="grid gap-3">
            <label className="block text-xs font-semibold text-secondary">
              After paying, enter the {way === 'upi' ? 'UPI reference (UTR)' : 'bank reference (UTR)'}
              <input required minLength={6} maxLength={60} autoComplete="off" className={field} value={reference} onChange={(event) => setReference(event.target.value)} />
            </label>
            <button type="submit" disabled={busy} className={`${cta} w-full`}>
              {busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : <Check className="size-4" aria-hidden />}
              I have paid {rupees(amount)}
            </button>
          </form>
        </>
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function CopyRow({ value, copied, onCopy }: { value: string; copied: string | null; onCopy: (value: string) => Promise<void> }) {
  return (
    <span className="flex items-center gap-1">
      <span className="min-w-0 font-semibold break-all text-primary">{value}</span>
      <button type="button" onClick={() => void onCopy(value)} aria-label={copied === value ? 'Copied' : `Copy ${value}`} className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-navy hover:bg-white focus-visible:outline-2 focus-visible:outline-navy">
        {copied === value ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
      </button>
    </span>
  )
}
