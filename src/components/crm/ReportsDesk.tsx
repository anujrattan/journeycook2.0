import { CircleX, MessageSquareText, Percent, TrendingUp, type LucideIcon } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { LEAD_TYPES, STAGES, leadType, type CrmLead, type StageId } from '../../../shared/crm'
import type { CrmHue } from '../../config/brand'
import { cx, money, sourceLabel } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { computeBusinessSummary } from '../../lib/crmReport'
import { PipelineBoard } from './PipelineBoard'
import { Bar, Count, PageHead, Panel, PanelHead, Quiet, Segmented } from './ui'

export function ReportsDesk({
  leads,
  active,
  query,
  today,
  loading,
  moving,
  onQuery,
  onReload,
  onSelect,
  onMove,
}: {
  /** Every record, for the totals. */
  leads: CrmLead[]
  /** Without archived records, for the board. */
  active: CrmLead[]
  query: CrmQuery
  today: string
  loading: boolean
  moving: ReadonlySet<string>
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onSelect: (id: string) => void
  onMove: (id: string, stage: StageId) => void
}) {
  const pipeline = query.view === 'pipeline'

  return (
    <>
      <PageHead page="reports" title="Reports">
        <Segmented
          tabs
          label="Report views"
          value={pipeline ? 'pipeline' : 'summary'}
          onChange={(id) => onQuery(id === 'pipeline' ? { view: 'pipeline', id: '' } : { view: '', q: '', owner: '', type: '', id: '' })}
          options={[
            { id: 'summary', label: 'Summary' },
            { id: 'pipeline', label: 'Pipeline' },
          ]}
        />
      </PageHead>
      {pipeline ? (
        <PipelineBoard
          leads={active}
          query={query}
          today={today}
          loading={loading}
          moving={moving}
          onQuery={onQuery}
          onReload={onReload}
          onSelect={onSelect}
          onMove={onMove}
        />
      ) : (
        <Summary leads={leads} />
      )}
    </>
  )
}

function Summary({ leads }: { leads: CrmLead[] }) {
  const summary = useMemo(() => computeBusinessSummary(leads), [leads])
  const stages = useMemo(
    () => STAGES.map((stage) => ({ id: stage.id, count: leads.filter((lead) => lead.status === stage.id).length })),
    [leads],
  )
  const sources = useMemo(() => tally(leads, sourceLabel).slice(0, 8), [leads])
  const types = useMemo(() => tally(leads, (lead) => LEAD_TYPES.find((type) => type.id === leadType(lead))!.label), [leads])
  const most = Math.max(1, ...stages.map((stage) => stage.count))
  const topReason = Math.max(1, ...summary.topReasons.map((item) => item.count))
  const collectedShare = summary.bookedValue > 0 ? Math.min(1, summary.collected / summary.bookedValue) : 0
  const cash = (value: number) => money(value) ?? '—'

  return (
    <>
      <div className="crm-stagger mt-6 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section data-hue="mango" aria-label="Booked value" className="relative overflow-hidden rounded-[1.25rem] bg-crm-deep p-6 text-white shadow-crm-lift sm:p-7">
          <div className="absolute inset-0 bg-[radial-gradient(26rem_18rem_at_100%_-5%,color-mix(in_oklab,var(--crm-coral)_38%,transparent),transparent_70%),radial-gradient(24rem_16rem_at_62%_120%,color-mix(in_oklab,var(--crm-violet)_30%,transparent),transparent_70%)]" aria-hidden />
          <div className="relative">
            <p className="text-sm opacity-80">Booked value</p>
            <p className="crm-figure mt-2 text-4xl leading-none font-semibold sm:text-5xl">
              <Count value={summary.bookedValue} format={cash} />
            </p>
            <p className="mt-2 text-sm opacity-80">
              {summary.bookedCount} {summary.bookedCount === 1 ? 'booking' : 'bookings'}
            </p>
            <div className="mt-8 h-2.5 overflow-hidden rounded-full bg-white/20" role="img" aria-label={`${Math.round(collectedShare * 100)}% of booked value collected`}>
              {collectedShare > 0 ? <span className="crm-grow block h-full rounded-full bg-crm-hue" style={{ width: `${collectedShare * 100}%` }} /> : null}
            </div>
            <dl className="mt-4 flex flex-wrap justify-between gap-x-8 gap-y-3">
              <div>
                <dt className="flex items-center gap-2 text-[13px] opacity-80">
                  <span className="size-2 rounded-full bg-crm-hue" aria-hidden />
                  Collected
                </dt>
                <dd className="crm-figure mt-1 text-xl font-semibold">{cash(summary.collected)}</dd>
              </div>
              <div className="text-right">
                <dt className="flex items-center justify-end gap-2 text-[13px] opacity-80">
                  <span className="size-2 rounded-full bg-white/45" aria-hidden />
                  Balance due
                </dt>
                <dd className="crm-figure mt-1 text-xl font-semibold">{cash(summary.outstanding)}</dd>
              </div>
            </dl>
          </div>
        </section>
        <div className="crm-stagger grid grid-cols-2 gap-4">
          <Tile hue="lagoon" icon={Percent} label="Conversion" note={`of ${summary.totalLeads} records`} className="col-span-2">
            {summary.conversionRate !== null ? <Count value={summary.conversionRate} format={(value) => `${value}%`} /> : '—'}
          </Tile>
          <Tile hue="leaf" icon={TrendingUp} label="Est. margin" note={summary.marginPercent !== null ? `${summary.marginPercent}% of quoted` : 'Needs a quote and cost'}>
            {summary.marginCount > 0 ? cash(summary.marginTotal) : '—'}
          </Tile>
          <Tile hue="orchid" icon={CircleX} label="Lost / Cancelled" note="Closed without a trip">
            {summary.lostCount} / {summary.cancelledCount}
          </Tile>
        </div>
      </div>

      <div className="crm-stagger mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Panel>
          <PanelHead title="Records by stage" count={leads.length} />
          <ul className="px-5 pb-4">
            {stages.map((stage) => (
              <li key={stage.id} title={`${stage.id}: ${stage.count}`} className="grid min-h-9 grid-cols-[5.5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
                <span className="text-crm-soft">{stage.id}</span>
                <Bar stage={stage.id} share={stage.count / most} />
                <span className={cx('text-right font-semibold tabular-nums', stage.count === 0 && 'text-crm-faint')}>{stage.count}</span>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <PanelHead title="Where enquiries come from" />
          <Tally rows={sources} />
        </Panel>
        <Panel>
          <PanelHead title="Individuals and groups" />
          <Tally rows={types} />
        </Panel>
        <Panel>
          <PanelHead title="Why trips fell through" />
          {summary.topReasons.length === 0 ? (
            <Quiet icon={<MessageSquareText aria-hidden />}>No lost or cancelled reasons recorded yet.</Quiet>
          ) : (
            <ul className="grid gap-4 px-5 pb-5">
              {summary.topReasons.map((item) => (
                <li key={item.reason}>
                  <span className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
                    <span className="min-w-0">{item.reason}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{item.count}</span>
                  </span>
                  <Bar share={item.count / topReason} />
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}

type TallyRow = { label: string; count: number; booked: number }

/** Counts records under each label, with how many of them were booked. */
function tally(leads: CrmLead[], labelOf: (lead: CrmLead) => string): TallyRow[] {
  const rows = new Map<string, TallyRow>()
  for (const lead of leads) {
    const label = labelOf(lead)
    const row = rows.get(label) ?? { label, count: 0, booked: 0 }
    row.count += 1
    if (lead.status === 'Booked' || lead.status === 'Traveling' || lead.status === 'Completed') row.booked += 1
    rows.set(label, row)
  }
  return [...rows.values()].sort((a, b) => b.count - a.count)
}

function Tally({ rows }: { rows: TallyRow[] }) {
  const most = Math.max(1, ...rows.map((row) => row.count))
  return (
    <ul className="grid gap-4 px-5 pb-5">
      {rows.map((row) => (
        <li key={row.label}>
          <span className="mb-1.5 flex items-baseline justify-between gap-4 text-sm">
            <span className="min-w-0 truncate">{row.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold">{row.count}</span>
              <span className="text-crm-faint"> · {row.booked} booked</span>
            </span>
          </span>
          <Bar share={row.count / most} />
        </li>
      ))}
    </ul>
  )
}

function Tile({ hue, icon: Icon, label, note, className, children }: { hue: CrmHue; icon: LucideIcon; label: string; note: string; className?: string; children: ReactNode }) {
  return (
    <div data-hue={hue} className={cx('crm-tint flex flex-col justify-between rounded-2xl p-4 shadow-crm-card shadow-crm-card sm:p-5', className)}>
      <p className="flex items-center justify-between gap-2 text-sm font-medium">
        {label}
        <Icon className="size-4 shrink-0" aria-hidden />
      </p>
      <div className="mt-3">
        <p className="crm-figure text-2xl leading-none font-semibold sm:text-3xl">{children}</p>
        <p className="mt-2 text-[13px]">{note}</p>
      </div>
    </div>
  )
}
