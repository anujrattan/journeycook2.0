import { ArrowRight, ArrowUpRight, BellRing, CalendarCheck, FileText, Inbox, PlaneTakeoff, RefreshCw, type LucideIcon } from 'lucide-react'
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { CLOSED_STAGES, STAGES, isEnquiryStage, type CrmLead } from '../../../shared/crm'
import type { CrmHue } from '../../config/brand'
import { ago, cx, daysBetween, formatDay, formatToday, fullName, greeting, isClosed, isDepartingSoon, isDue, isUnread, tripName } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { Due } from './LeadsView'
import { Avatar, Badge, Bar, Button, Count, IconButton, PageHead, Panel, PanelHead, Quiet, StageBadge } from './ui'

const OPEN_STAGES = STAGES.filter((stage) => !CLOSED_STAGES.includes(stage.id))

export function Dashboard({
  leads,
  name,
  today,
  loading,
  admin,
  onQuery,
  onReload,
  onSelect,
  onOpenTrip,
}: {
  leads: CrmLead[]
  name: string
  today: string
  loading: boolean
  admin: boolean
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
    }
  }, [leads, today])

  const late = view.due.filter((lead) => lead.desk.followUpOn! < today).length
  const dueEnquiries = view.due.filter((lead) => isEnquiryStage(lead.status)).length
  const dueBookings = view.due.length - dueEnquiries
  const dueNote = late > 0 ? `${late} overdue` : dueEnquiries > 0 && dueBookings > 0 ? `${dueEnquiries} enquiries, ${dueBookings} bookings` : 'None overdue'
  const most = Math.max(1, ...view.stages.map((stage) => stage.count))
  const first = name.includes('@') ? '' : name.split(' ')[0]

  return (
    <>
      <PageHead title={first ? `${greeting()}, ${first}` : greeting()} hint={formatToday()}>
        <IconButton label="Refresh" onClick={onReload} disabled={loading} className="bg-crm-panel shadow-crm-card">
          <RefreshCw className={cx('size-4', loading && 'animate-spin')} aria-hidden />
        </IconButton>
      </PageHead>

      <div className="crm-stagger mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
        <Stat hue="mango" icon={Inbox} label="New to read" value={view.unread.length} note={`${view.open} open`} to={{ section: 'enquiries', unread: true }} onQuery={onQuery} />
        <Stat
          hue="coral"
          icon={BellRing}
          label="Follow-ups due"
          value={view.due.length}
          note={dueNote}
          alert={late > 0}
          to={{ section: dueEnquiries > 0 || view.due.length === 0 ? 'enquiries' : 'bookings', due: true }}
          onQuery={onQuery}
        />
        <Stat hue="violet" icon={FileText} label="Quotes out" value={view.quoted.length} note="With customers" to={{ section: 'bookings', stage: 'Quoted' }} onQuery={onQuery} />
        <Stat hue="lagoon" icon={PlaneTakeoff} label="Departing soon" value={view.soon.length} note="Next 30 days" to={{ section: 'bookings', soon: true }} onQuery={onQuery} />
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="crm-stagger grid min-w-0 grid-cols-1 gap-4">
          {view.waiting.length > 0 ? (
            <Panel aria-label="Traveler messages waiting for a reply">
              <PanelHead title="Waiting for a reply" count={view.waiting.length}>
                <a
                  {...linkTo({ section: 'messages' }, onQuery)}
                  className="-mr-2 inline-flex min-h-11 items-center gap-2 rounded-[10px] px-3 text-sm font-medium text-crm-soft transition-colors duration-200 hover:bg-crm-accent-soft hover:text-crm-accent-strong sm:min-h-9"
                >
                  Open inbox
                  <ArrowRight className="size-4" aria-hidden />
                </a>
              </PanelHead>
              <ul className="px-2 pb-2">
                {view.waiting.slice(0, 4).map((lead) => (
                  <li key={lead.id}>
                    <a {...linkTo({ section: 'messages', id: lead.id }, onQuery)} className="flex items-start gap-3 rounded-xl px-3 py-3 transition-colors duration-200 hover:bg-crm-sunken">
                      <span className="relative">
                        <Avatar name={fullName(lead)} />
                        <span className="crm-ping absolute top-0 right-0 size-2.5 rounded-full bg-crm-accent" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{fullName(lead)}</span>
                          <span className="shrink-0 text-[13px] text-crm-faint">{ago(lead.inbox!.lastAt)}</span>
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-sm text-crm-soft">{lead.inbox!.lastText}</span>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          <Panel>
            <PanelHead title="Follow-ups" count={view.followUps.length > 0 ? view.followUps.length : undefined} />
            {view.followUps.length === 0 ? (
              <Quiet icon={<CalendarCheck aria-hidden />}>No follow-ups set. Add a date on any enquiry.</Quiet>
            ) : (
              <ul className="px-2 pb-2">
                {view.followUps.slice(0, 7).map((lead) => (
                  <Row key={lead.id} lead={lead} onSelect={onSelect} end={<Due lead={lead} today={today} />} />
                ))}
              </ul>
            )}
            {view.followUps.length > 7 ? <p className="px-5 pb-4 text-[13px] text-crm-faint">{view.followUps.length - 7} more with a date set</p> : null}
          </Panel>
          <Panel>
            <PanelHead title="Latest enquiries">
              <Button variant="ghost" onClick={() => onQuery({ section: 'enquiries' })} className="-mr-2">
                View all
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </PanelHead>
            {view.latest.length === 0 ? (
              <Quiet icon={<Inbox aria-hidden />}>Website enquiries arrive here.</Quiet>
            ) : (
              <ul className="px-2 pb-2">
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
        <div className="crm-stagger grid min-w-0 grid-cols-1 gap-4">
          <Panel>
            <PanelHead title="Open pipeline">
              {admin ? (
                <Button variant="ghost" onClick={() => onQuery({ section: 'reports', view: 'pipeline' })} className="-mr-2">
                  Open board
                  <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : null}
            </PanelHead>
            <p className="flex items-baseline gap-2 px-5 pb-2">
              <span className="crm-figure text-4xl font-semibold">
                <Count value={view.open} />
              </span>
              <span className="text-sm text-crm-soft">{view.open === 1 ? 'open record' : 'open records'}</span>
            </p>
            <ul className="px-3 pb-3">
              {view.stages.map((stage) => {
                const share = view.open > 0 ? Math.round((stage.count / view.open) * 100) : 0
                return (
                  <li key={stage.id}>
                    <a
                      {...linkTo({ section: isEnquiryStage(stage.id) ? 'enquiries' : 'bookings', stage: stage.id }, onQuery)}
                      title={`${stage.id}: ${stage.count}, ${share}% of open records`}
                      className="group grid min-h-11 grid-cols-[5.5rem_minmax(0,1fr)_1.75rem] items-center gap-3 rounded-xl px-2 text-sm transition-colors duration-200 hover:bg-crm-sunken sm:min-h-9"
                    >
                      <span className="text-crm-soft transition-colors group-hover:text-crm-ink">{stage.id}</span>
                      <Bar stage={stage.id} share={stage.count / most} />
                      <span className={cx('text-right font-semibold tabular-nums', stage.count === 0 && 'text-crm-faint')}>{stage.count}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          </Panel>
          <Panel>
            <PanelHead title="Upcoming departures" />
            {view.departures.length === 0 ? (
              <Quiet icon={<PlaneTakeoff aria-hidden />}>Trips with a start date show here.</Quiet>
            ) : (
              <ul className="px-2 pb-2">
                {view.departures.slice(0, 5).map((lead) => {
                  const start = lead.booking!.start!
                  const gap = daysBetween(today, start)
                  const day = Number(start.slice(8, 10))
                  const month = formatDay(start).replace(/\d+/, '').trim()
                  return (
                    <li key={lead.id}>
                      <button type="button" onClick={() => onOpenTrip(lead.id)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-200 hover:bg-crm-sunken">
                        <span data-hue="lagoon" className="crm-tint inline-flex size-11 shrink-0 flex-col items-center justify-center rounded-xl">
                          <span className="crm-figure text-base leading-none font-semibold">{day}</span>
                          <span className="mt-0.5 text-[11px] leading-none">{month}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{tripName(lead)}</span>
                          <span className="block truncate text-[13px] text-crm-faint">{fullName(lead)}</span>
                        </span>
                        <Badge tone={gap <= 7 ? 'warn' : 'neutral'}>{gap === 0 ? 'Today' : gap === 1 ? 'Tomorrow' : `In ${gap} days`}</Badge>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Panel>
        </div>
      </div>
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
  hue,
  icon: Icon,
  label,
  value,
  note,
  alert,
  to,
  onQuery,
}: {
  hue: CrmHue
  icon: LucideIcon
  label: string
  value: number
  note: string
  alert?: boolean
  to: Partial<CrmQuery>
  onQuery: (patch: Partial<CrmQuery>) => void
}) {
  return (
    <a {...linkTo(to, onQuery)} data-hue={hue} className="crm-lift crm-tint group relative block overflow-hidden rounded-2xl p-4 shadow-crm-card shadow-crm-card sm:p-5">
      <span className="flex items-start justify-between">
        <span
          className="inline-flex size-10 items-center justify-center rounded-xl crm-bright transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transform-none"
        >
          <Icon className="size-5" strokeWidth={1.8} aria-hidden />
        </span>
        <ArrowUpRight className="size-4 -translate-x-1 translate-y-1 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-0 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden />
      </span>
      <span className="crm-figure mt-4 block text-4xl leading-none font-semibold">
        <Count value={value} />
      </span>
      <span className="mt-2 block text-sm font-semibold">{label}</span>
      <span className={cx('text-[13px]', alert ? '-ml-1 mt-1 inline-block rounded-full bg-crm-panel px-2.5 py-0.5 font-semibold text-crm-bad' : 'mt-0.5 block')}>{note}</span>
    </a>
  )
}

function Row({ lead, end, onSelect }: { lead: CrmLead; end: ReactNode; onSelect: (id: string) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onSelect(lead.id)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-200 hover:bg-crm-sunken">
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
