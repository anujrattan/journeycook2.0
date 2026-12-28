import { ArrowRight, BadgeIndianRupee, CircleAlert, HandCoins, ReceiptText, TrendingUp, Wallet, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { PAYMENT_MODES } from '../../../shared/journey'
import { brand, type CrmHue } from '../../config/brand'
import { cx, daysBetween, formatDay, money } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import type { Finance } from '../../lib/financeClient'
import { financeSummary, type InvoiceLine, type Period } from '../../lib/financeReport'
import { PERIODS } from './periods'
import { Badge, Bar, Button, Count, EmptyState, Notice, Panel, PanelHead, Quiet, Segmented } from './ui'

const cash = (value: number) => money(value) ?? '—'
const short = (value: number) => new Intl.NumberFormat(brand.region.locale, { style: 'currency', currency: brand.region.currency, notation: 'compact', maximumFractionDigits: 1 }).format(value)

export function FinanceOverview({
  finance,
  lines,
  period,
  waiting,
  onPeriod,
  onGo,
  onOpenTrip,
}: {
  finance: Finance
  lines: InvoiceLine[]
  period: Period
  /** Payments customers reported that nobody has confirmed. */
  waiting: number
  onPeriod: (period: Period) => void
  onGo: (to: Partial<CrmQuery>) => void
  onOpenTrip: (id: string) => void
}) {
  const [limit, setLimit] = useState(8)
  const sums = useMemo(() => financeSummary(finance.trips, lines, finance.today, period), [finance.today, finance.trips, lines, period])
  const { finance: setup } = finance.settings
  const paidShare = sums.bookedValue > 0 ? Math.min(1, Math.max(0, 1 - sums.outstanding / sums.bookedValue)) : 0
  const mostMode = Math.max(1, ...sums.modes.map(([, amount]) => amount))

  return (
    <div className="mt-6 grid grid-cols-1 gap-4">
      {waiting > 0 ? (
        <Notice tone="warn">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span className="font-medium">{waiting === 1 ? 'One payment is waiting to be confirmed.' : `${waiting} payments are waiting to be confirmed.`}</span>
            <Button onClick={() => onGo({ view: 'payments' })}>Review</Button>
          </span>
        </Notice>
      ) : null}
      {!setup.upiId && !setup.accountNumber && !finance.gatewayReady ? (
        <Notice tone="accent">
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span>Connect Razorpay so you can send payment links and customers can pay online.</span>
            <Button onClick={() => onGo({ view: 'setup' })}>Open setup</Button>
          </span>
        </Notice>
      ) : null}

      <Segmented label="Period" value={period} options={PERIODS} onChange={onPeriod} className="justify-self-start" />

      <div className="crm-stagger grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <section data-hue="leaf" aria-label="Collected" className="relative flex flex-col justify-between overflow-hidden rounded-[1.25rem] bg-crm-deep p-6 text-white shadow-crm-lift sm:p-7">
          <div className="absolute inset-0 bg-[radial-gradient(26rem_18rem_at_100%_-5%,color-mix(in_oklab,var(--crm-leaf)_34%,transparent),transparent_70%),radial-gradient(24rem_16rem_at_40%_125%,color-mix(in_oklab,var(--crm-lagoon)_30%,transparent),transparent_70%)]" aria-hidden />
          <div className="relative">
            <p className="flex items-center justify-between gap-3 text-sm">
              <span className="opacity-80">Collected</span>
              <span className="rounded-full bg-white/12 px-2.5 py-1 text-xs font-medium">{PERIODS.find((item) => item.id === period)?.label}</span>
            </p>
            <p className="crm-figure mt-2 text-4xl leading-none font-semibold break-words sm:text-5xl">
              <Count value={sums.collected} format={cash} />
            </p>
            <p className="mt-2.5 text-sm opacity-80">{sums.refunded > 0 ? `After ${cash(sums.refunded)} refunded` : `${sums.receipts} ${sums.receipts === 1 ? 'payment' : 'payments'}`}</p>
          </div>
          <div className="relative mt-8">
            <div className="flex items-baseline justify-between gap-4 text-[13px]">
              <span className="opacity-80">Paid so far on all booked trips</span>
              <span className="font-semibold tabular-nums">{Math.round(paidShare * 100)}%</span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
              {paidShare > 0 ? <span className="crm-grow block h-full rounded-full bg-crm-hue" style={{ width: `${paidShare * 100}%` }} /> : null}
            </div>
          </div>
        </section>
        <div className="crm-stagger grid grid-cols-2 gap-3 sm:gap-4">
          <Tile hue="mango" icon={Wallet} label="Still to collect" note={`${sums.receivables.length} ${sums.receivables.length === 1 ? 'trip' : 'trips'}, all time`}>
            <Count value={sums.outstanding} format={cash} />
          </Tile>
          <Tile hue="coral" icon={CircleAlert} label="Overdue" note={sums.overdueCount > 0 ? `${sums.overdueCount} ${sums.overdueCount === 1 ? 'trip is' : 'trips are'} late` : 'Nothing is late'}>
            <Count value={sums.overdue} format={cash} />
          </Tile>
          <Tile hue="lagoon" icon={ReceiptText} label="Invoiced" note={`${sums.invoicedCount} ${sums.invoicedCount === 1 ? 'invoice' : 'invoices'}`}>
            <Count value={sums.invoiced} format={cash} />
          </Tile>
          <Tile hue="orchid" icon={TrendingUp} label="Est. margin" note={sums.marginPercent !== null ? `${sums.marginPercent}% of quotes, before tax` : 'Needs a quote and supplier cost'}>
            {sums.marginCount > 0 ? <Count value={sums.margin} format={cash} /> : '—'}
          </Tile>
          <Tile hue="violet" icon={BadgeIndianRupee} label="Booked value" note={`${sums.bookedCount} ${sums.bookedCount === 1 ? 'trip' : 'trips'}, all time`} className="col-span-2">
            <Count value={sums.bookedValue} format={cash} />
          </Tile>
        </div>
      </div>

      <div className="crm-stagger grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead title="Collected by month" hint="Last six months, after refunds" />
          <Months months={sums.months} />
        </Panel>
        <Panel>
          <PanelHead title="How customers pay" />
          {sums.modes.length === 0 ? (
            <Quiet icon={<Wallet aria-hidden />}>No payments in this period.</Quiet>
          ) : (
            <ul className="grid gap-4 px-5 pb-5">
              {sums.modes.map(([mode, amount]) => (
                <li key={mode}>
                  <span className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
                    <span>{PAYMENT_MODES.find((item) => item.id === mode)?.label ?? mode}</span>
                    <span className="font-semibold tabular-nums">{cash(amount)}</span>
                  </span>
                  <Bar share={amount / mostMode} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel className="crm-in">
        <PanelHead title="Who owes what" hint="Late ones first, then by departure" count={sums.receivables.length > 0 ? sums.receivables.length : undefined}>
          <Button variant="ghost" onClick={() => onGo({ view: 'invoices' })} className="-mr-2">
            Invoices
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        </PanelHead>
        {sums.receivables.length === 0 ? (
          <EmptyState icon={<HandCoins aria-hidden />} title="Nobody owes anything" body="Trips with an agreed price and a balance show here." />
        ) : (
          <ul className="px-2 pb-2">
            {sums.receivables.slice(0, limit).map((item) => {
              const gap = item.trip.start ? daysBetween(finance.today, item.trip.start) : null
              return (
                <li key={item.trip.leadId}>
                  <button type="button" onClick={() => onOpenTrip(item.trip.leadId)} className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 rounded-xl px-3 py-3 text-left transition-colors duration-200 hover:bg-crm-sunken sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{item.trip.customer}</span>
                      <span className="block truncate text-[13px] text-crm-faint">
                        {item.trip.title}
                        {gap !== null && gap >= 0 ? ` · leaves ${gap === 0 ? 'today' : gap === 1 ? 'tomorrow' : `in ${gap} days`}` : ''}
                      </span>
                    </span>
                    <span className="max-sm:order-last max-sm:col-span-2">
                      <Bar tone="ok" share={item.total > 0 ? item.paid / item.total : 0} />
                      <span className="mt-1 block text-xs text-crm-faint">
                        {cash(item.paid)} of {cash(item.total)}
                      </span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className="text-sm font-semibold tabular-nums">{cash(item.due)}</span>
                      {item.overdue > 0 ? <Badge tone="bad">Overdue</Badge> : item.dueDate ? <span className="text-xs text-crm-faint">by {formatDay(item.dueDate)}</span> : <span className="text-xs text-crm-faint">Not invoiced</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {sums.receivables.length > limit ? (
          <div className="px-5 pb-5">
            <Button onClick={() => setLimit(limit + 20)}>Show more</Button>
          </div>
        ) : null}
      </Panel>
    </div>
  )
}

function Months({ months }: { months: { month: string; amount: number }[] }) {
  const most = Math.max(1, ...months.map((item) => item.amount))
  const name = (month: string, long = false) => new Intl.DateTimeFormat(brand.region.locale, { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
  return (
    <ul className="grid h-56 grid-cols-6 gap-2 px-5 pb-5 sm:gap-4">
      {months.map((item) => (
        <li key={item.month} title={`${name(item.month, true)}: ${cash(item.amount)}`} className="group flex min-w-0 flex-col items-center justify-end gap-1.5">
          <span className={cx('text-xs font-semibold tabular-nums max-sm:text-[11px]', item.amount === 0 && 'font-normal text-crm-faint')}>{item.amount === 0 ? '—' : short(item.amount)}</span>
          <span className="flex w-full max-w-10 flex-1 items-end border-b border-crm-line" aria-hidden>
            {item.amount > 0 ? <span className="block w-full rounded-t bg-crm-accent transition-[filter] duration-200 group-hover:brightness-110" style={{ height: `max(3px, ${(item.amount / most) * 100}%)` }} /> : null}
          </span>
          <span className="text-xs text-crm-faint">{name(item.month)}</span>
        </li>
      ))}
    </ul>
  )
}

function Tile({ hue, icon: Icon, label, note, className, children }: { hue: CrmHue; icon: LucideIcon; label: string; note: string; className?: string; children: ReactNode }) {
  return (
    <div data-hue={hue} className={cx('crm-tint flex min-w-0 flex-col justify-between rounded-2xl p-4 shadow-crm-card sm:p-5', className)}>
      <p className="flex items-center justify-between gap-2 text-sm font-medium">
        {label}
        <Icon className="size-4 shrink-0" aria-hidden />
      </p>
      <div className="mt-3">
        <p className="crm-figure text-xl leading-none font-semibold break-words sm:text-3xl">{children}</p>
        <p className="mt-2 text-[13px]">{note}</p>
      </div>
    </div>
  )
}
