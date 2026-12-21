import { ArrowRight, BellRing, CalendarDays, FileText, Inbox, MessagesSquare, PlaneTakeoff, RefreshCw, type LucideIcon } from 'lucide-react'
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { CLOSED_STAGES, STAGES, isEnquiryStage, type CrmLead } from '../../../shared/crm'
import { ago, cx, daysBetween, formatDay, formatToday, fullName, greeting, isClosed, isDepartingSoon, isDue, isUnread, money, tripName } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { computeBusinessSummary } from '../../lib/crmReport'
import { Due } from './LeadsView'
import { Avatar, Button, IconButton, PageHead, Panel, PanelHead, StageBadge } from './ui'

const OPEN_STAGES = STAGES.filter((stage) => !CLOSED_STAGES.includes(stage.id))

export function Dashboard({
  leads,
  name,
  today,
  loading,
  onQuery,
  onReload,
  onSelect,
  onOpenTrip,
}: {
  leads: CrmLead[]
  name: string
  today: string
  loading: boolean
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onSelect: (id: string) => void
  onOpenTrip: (id: string) => void
}) {
  const view = useMemo(() => {
    const open = leads.filter((lead) => !isClosed(lead.status))
    const followUps = open.filter((lead) => lead.desk.followUpOn).sort((a, b) => a.desk.followUpOn!.localeCompare(b.desk.followUpOn!))
    const departures = open
      .filter((lead) => lead.booking?.start && lead.booking.start >= today)
      .sort((a, b) => a.booking!.start!.localeCompare(b.booking!.start!))
    return {
      unread: open.filter(isUnread),
      due: open.filter((lead) => isDue(lead, today)),
      quoted: open.filter((lead) => lead.status === 'Quoted'),
      soon: open.filter((lead) => isDepartingSoon(lead, today)),
      followUps,
      departures,
      waiting: leads
        .filter((lead) => (lead.inbox?.unread ?? 0) > 0)
        .sort((a, b) => b.inbox!.lastAt.localeCompare(a.inbox!.lastAt)),
      latest: [...leads]
        .filter((lead) => isEnquiryStage(lead.status))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
      stages: OPEN_STAGES.map((stage) => ({ id: stage.id, count: open.filter((lead) => lead.status === stage.id).length })),
      open: open.length,
      summary: computeBusinessSummary(leads),
    }
  }, [leads, today])

  const late = view.due.filter((lead) => lead.desk.followUpOn! < today).length
  const dueEnquiries = view.due.filter((lead) => isEnquiryStage(lead.status)).length
  const dueBookings = view.due.length - dueEnquiries
  const dueNote =
    late > 0
      ? `${late} overdue${dueEnquiries > 0 && dueBookings > 0 ? ` · ${dueEnquiries} enq, ${dueBookings} bkg` : ''}`
      : dueEnquiries > 0 && dueBookings > 0
        ? `${dueEnquiries} enquiries, ${dueBookings} bookings`
        : 'None overdue'
  const most = Math.max(1, ...view.stages.map((stage) => stage.count))
  const first = name.includes('@') ? '' : name.split(' ')[0]

  return (
    <>
      <PageHead title={first ? `${greeting()}, ${first}` : greeting()} hint={formatToday()}>
        <IconButton label="Refresh" onClick={onReload} disabled={loading} className="border border-crm-line bg-crm-panel">
          <RefreshCw className={cx('size-4', loading && 'animate-spin motion-reduce:animate-none')} aria-hidden />
        </IconButton>
      </PageHead>

      <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        <Stat icon={Inbox} label="New to read" value={view.unread.length} note={`${view.open} open in total`} to={{ section: 'enquiries', unread: true }} onQuery={onQuery} />
        <Stat
          icon={BellRing}
          label="Follow-ups due"
          value={view.due.length}
          note={dueNote}
          alert={late > 0}
          to={{ section: dueEnquiries > 0 || view.due.length === 0 ? 'enquiries' : 'bookings', due: true }}
          onQuery={onQuery}
        />
        <Stat icon={FileText} label="Quotes out" value={view.quoted.length} note="Waiting on the customer" to={{ section: 'bookings', stage: 'Quoted' }} onQuery={onQuery} />
        <Stat icon={PlaneTakeoff} label="Departing soon" value={view.soon.length} note="In the next 30 days" to={{ section: 'bookings', soon: true }} onQuery={onQuery} />
      </div>

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          {view.waiting.length > 0 ? (
            <Panel aria-label="Traveler messages waiting for a reply" className="border-crm-accent/40">
              <PanelHead title={`Traveler messages (${view.waiting.length})`} hint="Waiting for a reply from the desk">
                <a {...linkTo({ section: 'messages' }, onQuery)} className="-mr-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-crm-soft hover:bg-crm-sunken hover:text-crm-ink sm:min-h-9">
                  Open inbox
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              </PanelHead>
              <ul>
                {view.waiting.slice(0, 4).map((lead) => (
                  <li key={lead.id} className="border-b border-crm-line last:border-b-0">
                    <a
                      {...linkTo({ section: 'messages', id: lead.id }, onQuery)}
                      className="flex items-start gap-3 px-5 py-3 transition-colors duration-100 hover:bg-crm-canvas"
                    >
                      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-crm-accent-soft text-crm-accent-strong">
                        <MessagesSquare className="size-4" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{fullName(lead)}</span>
                          <span className="shrink-0 text-[13px] text-crm-faint">{ago(lead.inbox!.lastAt)}</span>
                        </span>
                        <span className="block truncate text-[13px] text-crm-faint">{tripName(lead)}</span>
                        <span className="mt-0.5 line-clamp-2 text-[13px] text-crm-ink">{lead.inbox!.lastText}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel>
            <PanelHead title="Follow-ups" hint="Oldest first" />
            {view.followUps.length === 0 ? (
              <Quiet>No follow-ups set. Add a date on any enquiry and it shows here.</Quiet>
            ) : (
              <ul>
                {view.followUps.slice(0, 7).map((lead) => (
                  <Row key={lead.id} lead={lead} onSelect={onSelect} end={<Due lead={lead} today={today} />} />
                ))}
              </ul>
            )}
            {view.followUps.length > 7 ? <p className="border-t border-crm-line px-5 py-3 text-[13px] text-crm-faint">{view.followUps.length - 7} more with a date set</p> : null}
          </Panel>
          <Panel>
            <PanelHead title="Latest enquiries">
              <Button variant="ghost" onClick={() => onQuery({ section: 'enquiries' })} className="-mr-2">
                View all
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </PanelHead>
            {view.latest.length === 0 ? (
              <Quiet>Requests from your website forms arrive here.</Quiet>
            ) : (
              <ul>
                {view.latest.map((lead) => (
                  <Row
                    key={lead.id}
                    lead={lead}
                    onSelect={onSelect}
                    end={
                      <>
                        <StageBadge status={lead.status} />
                        <span className="hidden w-20 text-right text-[13px] text-crm-faint sm:block">{ago(lead.createdAt)}</span>
                      </>
                    }
                  />
                ))}
              </ul>
            )}
          </Panel>
        </div>
        <div className="grid gap-4">
          <Panel>
            <PanelHead title="Open pipeline" hint={`${view.open} ${view.open === 1 ? 'record' : 'records'} by stage`}>
              <Button variant="ghost" onClick={() => onQuery({ section: 'pipeline' })} className="-mr-2">
                Open board
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </PanelHead>
            <ul className="px-3 py-3">
              {view.stages.map((stage) => {
                const share = view.open > 0 ? Math.round((stage.count / view.open) * 100) : 0
                return (
                  <li key={stage.id}>
                    <a
                      {...linkTo({ section: isEnquiryStage(stage.id) ? 'enquiries' : 'bookings', stage: stage.id }, onQuery)}
                      title={`${stage.id}: ${stage.count}, ${share}% of open records`}
                      className="group grid min-h-11 grid-cols-[6rem_minmax(0,1fr)_2rem] items-center gap-3 rounded-lg px-2 text-sm hover:bg-crm-canvas sm:min-h-10"
                    >
                      <span className="text-crm-soft group-hover:text-crm-ink">{stage.id}</span>
                      <span className="h-3 border-l border-crm-line" aria-hidden>
                        {stage.count > 0 ? <span className="block h-full rounded-r bg-crm-accent" style={{ width: `${(stage.count / most) * 100}%` }} /> : null}
                      </span>
                      <span className="text-right font-bold tabular-nums">{stage.count}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel>
            <PanelHead title="Upcoming departures" />
            {view.departures.length === 0 ? (
              <Quiet>Trips appear here once they have a start date.</Quiet>
            ) : (
              <ul>
                {view.departures.slice(0, 5).map((lead) => {
                  const start = lead.booking!.start!
                  const gap = daysBetween(today, start)
                  return (
                    <li key={lead.id} className="border-b border-crm-line last:border-b-0">
                      <button type="button" onClick={() => onOpenTrip(lead.id)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors duration-100 hover:bg-crm-canvas">
                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-crm-sunken text-crm-soft">
                          <CalendarDays className="size-4" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{tripName(lead)}</span>
                          <span className="block truncate text-[13px] text-crm-faint">{fullName(lead)}</span>
                        </span>
                        <span className="shrink-0 text-right text-sm">
                          <span className="block font-semibold">{formatDay(start)}</span>
                          <span className="block text-[13px] text-crm-faint">{gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : `In ${gap} days`}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel className="mt-4">
        <PanelHead title="Business summary" hint="Totals across loaded enquiries and bookings." />
        <dl className="grid grid-cols-2 gap-6 p-5 sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <dt className="text-[13px] text-crm-faint">Booked value</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{money(view.summary.bookedValue) ?? '—'}</dd>
            <dd className="text-[13px] text-crm-faint">{view.summary.bookedCount} booked</dd>
          </div>
          <div>
            <dt className="text-[13px] text-crm-faint">Collected</dt>
            <dd className="mt-1 text-lg font-bold text-crm-ok tabular-nums">{money(view.summary.collected) ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-crm-faint">Balance due</dt>
            <dd className={cx('mt-1 text-lg font-bold tabular-nums', view.summary.outstanding > 0 ? 'text-crm-warn' : 'text-crm-ink')}>
              {money(view.summary.outstanding) ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-crm-faint">Est. margin</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{view.summary.marginCount > 0 ? money(view.summary.marginTotal) : '—'}</dd>
            {view.summary.marginPercent !== null ? <dd className="text-[13px] text-crm-faint">{view.summary.marginPercent}% of quoted</dd> : null}
          </div>
          <div>
            <dt className="text-[13px] text-crm-faint">Conversion</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">{view.summary.conversionRate !== null ? `${view.summary.conversionRate}%` : '—'}</dd>
            <dd className="text-[13px] text-crm-faint">of {view.summary.totalLeads} records</dd>
          </div>
          <div>
            <dt className="text-[13px] text-crm-faint">Lost / Cancelled</dt>
            <dd className="mt-1 text-lg font-bold tabular-nums">
              {view.summary.lostCount} / {view.summary.cancelledCount}
            </dd>
          </div>
        </dl>
        {view.summary.topReasons.length > 0 ? (
          <div className="border-t border-crm-line px-5 py-3.5 text-[13px] text-crm-soft">
            <span className="font-semibold text-crm-ink">Top lost/cancel reasons: </span>
            {view.summary.topReasons.map((item) => `${item.reason} (${item.count})`).join(' · ')}
          </div>
        ) : null}
      </Panel>
    </>
  )
}

/** A real link, so it can open in a new tab, that navigates in place on a plain click. */
function linkTo(to: Partial<CrmQuery>, onQuery: (patch: Partial<CrmQuery>) => void) {
  return {
    href: writeQuery(to),
    onClick: (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return
      event.preventDefault()
      onQuery(to)
    },
  }
}

function Stat({
  icon: Icon,
  label,
  value,
  note,
  alert,
  to,
  onQuery,
}: {
  icon: LucideIcon
  label: string
  value: number
  note: string
  alert?: boolean
  to: Partial<CrmQuery>
  onQuery: (patch: Partial<CrmQuery>) => void
}) {
  return (
    <a
      {...linkTo(to, onQuery)}
      className="rounded-xl border border-crm-line bg-crm-panel p-4 transition-colors duration-150 hover:border-crm-control sm:p-5"
    >
      <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-crm-soft">
        {label}
        <Icon className="size-4 shrink-0 text-crm-faint" aria-hidden />
      </span>
      <span className="mt-2 block text-3xl font-bold tracking-tight">{value}</span>
      <span className={cx('mt-1 block text-[13px]', alert ? 'font-semibold text-crm-bad' : 'text-crm-faint')}>{note}</span>
    </a>
  )
}

function Row({ lead, end, onSelect }: { lead: CrmLead; end: ReactNode; onSelect: (id: string) => void }) {
  return (
    <li className="border-b border-crm-line last:border-b-0">
      <button type="button" onClick={() => onSelect(lead.id)} className="flex w-full cursor-pointer items-center gap-3 px-5 py-3 text-left transition-colors duration-100 hover:bg-crm-canvas">
        <Avatar name={fullName(lead)} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{fullName(lead)}</span>
          <span className="block truncate text-[13px] text-crm-faint">{tripName(lead)}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3 text-sm">{end}</span>
      </button>
    </li>
  )
}

function Quiet({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-sm text-crm-soft">{children}</p>
}
