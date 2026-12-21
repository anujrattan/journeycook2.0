import { ArrowDown, ArrowUp, Download, Flag, Inbox, Plus, SearchX } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { STAGES, isEnquiryStage, stageHint, type CrmLead } from '../../../shared/crm'
import { downloadLeadsCsv } from '../../lib/crmCsv'
import { ago, cx, dueLabel, formatDay, fullName, isClosed, isDepartingSoon, isDue, isUnread, matchesOwner, matchesSearch, todayYmd, tripName, type Tone } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { FilterBar } from './FilterBar'
import { Avatar, Button, ButtonLink, EmptyState, PageHead, Panel, StageBadge } from './ui'

type SortKey = 'name' | 'stage' | 'owner' | 'follow' | 'received'
const PAGE = 50
const STAGE_ORDER = new Map<string, number>(STAGES.map((stage, index) => [stage.id, index]))

const SORT: Record<SortKey, (lead: CrmLead) => string> = {
  name: (lead) => fullName(lead).toLowerCase(),
  stage: (lead) => String(STAGE_ORDER.get(lead.status) ?? 99).padStart(2, '0'),
  // Blanks go last when ascending.
  owner: (lead) => lead.desk.owner?.toLowerCase() ?? '\uffff',
  follow: (lead) => lead.desk.followUpOn ?? '9999',
  received: (lead) => lead.createdAt,
}

export function LeadsView({
  kind,
  leads,
  query,
  today,
  loading,
  onQuery,
  onReload,
  onSelect,
  onOpenTrip,
  onNewEnquiry,
}: {
  kind: 'enquiries' | 'bookings'
  leads: CrmLead[]
  query: CrmQuery
  today: string
  loading: boolean
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onSelect: (id: string) => void
  onOpenTrip: (id: string) => void
  onNewEnquiry?: () => void
}) {
  const bookings = kind === 'bookings'
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'received', down: true })
  const filterKey = `${kind}|${query.stage}|${query.due}|${query.unread}|${query.soon}|${query.owner}|${query.q}`
  const [paging, setPaging] = useState<{ key: string; limit: number }>({ key: filterKey, limit: PAGE })
  const limit = paging.key === filterKey ? paging.limit : PAGE
  const setLimit = (next: number) => setPaging({ key: filterKey, limit: next })
  const needle = query.q.trim().toLowerCase()

  const queue = useMemo(() => leads.filter((lead) => bookings !== isEnquiryStage(lead.status)), [bookings, leads])
  // Counts follow the search and the assignee, so a tab never promises rows it will not show.
  const scoped = useMemo(() => queue.filter((lead) => matchesOwner(lead, query.owner) && matchesSearch(lead, needle)), [needle, query.owner, queue])
  const visible = useMemo(() => {
    const value = SORT[sort.key]
    return scoped
      .filter((lead) => {
        if (query.due) return isDue(lead, today)
        if (!bookings && query.unread) return isUnread(lead)
        if (bookings && query.soon) return isDepartingSoon(lead, today)
        return !query.stage || lead.status === query.stage
      })
      .sort((a, b) => value(a).localeCompare(value(b)) * (sort.down ? -1 : 1))
  }, [bookings, query.due, query.soon, query.stage, query.unread, scoped, sort, today])

  const elsewhere = needle ? leads.filter((lead) => bookings === isEnquiryStage(lead.status) && matchesSearch(lead, needle)).length : 0
  const filtered = Boolean(query.stage || needle || query.due || query.unread || query.soon || query.owner)
  const stages = STAGES.filter((stage) => bookings !== isEnquiryStage(stage.id))
  const hint = query.stage && !query.due && !query.unread && !query.soon ? stageHint(query.stage) : null

  function header(key: SortKey, label: string, className?: string) {
    const active = sort.key === key
    const Arrow = sort.down ? ArrowDown : ArrowUp
    return (
      <th scope="col" aria-sort={active ? (sort.down ? 'descending' : 'ascending') : undefined} className={cx('px-3 py-0 font-semibold', className)}>
        <button
          type="button"
          className="-mx-1.5 inline-flex min-h-10 cursor-pointer items-center gap-1 rounded px-1.5 whitespace-nowrap hover:text-crm-ink"
          onClick={() => setSort({ key, down: active ? !sort.down : key === 'received' })}
        >
          {label}
          <Arrow className={cx('size-3.5', !active && 'opacity-0')} aria-hidden />
        </button>
      </th>
    )
  }

  return (
    <>
      <PageHead
        title={bookings ? 'Bookings' : 'Enquiries'}
        hint={bookings ? 'Trips that have been quoted, held or confirmed.' : 'New requests. They move to Bookings once you send a quote.'}
      >
        <FilterBar query={query} leads={queue} placeholder="Search name, trip or phone" loading={loading} onQuery={onQuery} onReload={onReload} />
        {visible.length > 0 ? (
          <Button onClick={() => downloadLeadsCsv(visible, `${kind}-${todayYmd()}.csv`)}>
            <Download className="size-4" aria-hidden />
            Export CSV
          </Button>
        ) : null}
        {!bookings && onNewEnquiry ? (
          <Button variant="primary" onClick={onNewEnquiry}>
            <Plus className="size-4" aria-hidden />
            New enquiry
          </Button>
        ) : null}
      </PageHead>

      <div className="mt-6 flex flex-wrap gap-1.5" role="group" aria-label="Filter by stage">
        <Tab pressed={!query.stage && !query.due && !query.unread && !query.soon} count={scoped.length} onClick={() => onQuery({ stage: '', due: false, unread: false, soon: false })}>
          All
        </Tab>
        {!bookings ? (
          <Tab pressed={query.unread && !query.due} count={scoped.filter(isUnread).length} onClick={() => onQuery({ unread: !query.unread, stage: '', due: false, soon: false })}>
            Unread
          </Tab>
        ) : null}
        {stages.map((stage) => (
          <Tab
            key={stage.id}
            pressed={query.stage === stage.id && !query.due && !query.unread && !query.soon}
            count={scoped.filter((lead) => lead.status === stage.id).length}
            onClick={() => onQuery({ stage: stage.id, due: false, unread: false, soon: false })}
          >
            {stage.id}
          </Tab>
        ))}
        {bookings ? (
          <Tab pressed={query.soon && !query.due} count={scoped.filter((lead) => isDepartingSoon(lead, today)).length} onClick={() => onQuery({ soon: !query.soon, stage: '', due: false, unread: false })}>
            Departing soon
          </Tab>
        ) : null}
        <Tab pressed={query.due} tone="bad" count={scoped.filter((lead) => isDue(lead, today)).length} onClick={() => onQuery({ due: !query.due, stage: '', unread: false, soon: false })}>
          Follow-up due
        </Tab>
      </div>
      {hint ? <p className="mt-3 text-sm text-crm-soft">{hint}</p> : null}

      <Panel className="mt-4 overflow-hidden" aria-busy={loading}>
        {visible.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={<SearchX aria-hidden />}
              title="No matches"
              body={
                elsewhere > 0
                  ? `Nothing here, but ${elsewhere === 1 ? 'one record matches' : `${elsewhere} records match`} in ${bookings ? 'Enquiries' : 'Bookings'}.`
                  : 'Try a different search or clear the filters.'
              }
            >
              {elsewhere > 0 ? (
                <Button variant="primary" onClick={() => onQuery({ section: bookings ? 'enquiries' : 'bookings', stage: '', due: false, unread: false, soon: false, owner: '' })}>
                  Show in {bookings ? 'Enquiries' : 'Bookings'}
                </Button>
              ) : null}
              <Button onClick={() => onQuery({ stage: '', q: '', due: false, unread: false, soon: false, owner: '' })}>Clear filters</Button>
            </EmptyState>
          ) : (
            <EmptyState
              icon={<Inbox aria-hidden />}
              title={bookings ? 'No bookings yet' : 'No enquiries yet'}
              body={bookings ? 'A trip appears here once its quote has been sent.' : 'Requests from your website forms arrive here.'}
            >
              {bookings ? null : (
                <ButtonLink href="/enquire" target="_blank" rel="noreferrer">
                  Open the enquiry form
                </ButtonLink>
              )}
            </EmptyState>
          )
        ) : (
          <>
            <table className="hidden w-full table-fixed text-left text-sm md:table">
              <caption className="sr-only">{bookings ? 'Bookings' : 'Enquiries'}</caption>
              <thead className="border-b border-crm-line bg-crm-canvas text-[13px] text-crm-soft">
                <tr>
                  {header('name', 'Customer', cx('pl-5!', bookings ? 'w-[24%]' : 'w-[27%]'))}
                  <th scope="col" className="px-3 font-semibold">
                    Trip
                  </th>
                  {header('stage', 'Stage', 'w-32')}
                  {header('owner', 'Assignee', 'hidden w-40 xl:table-cell')}
                  {header('follow', 'Follow-up', 'w-36')}
                  {header('received', 'Received', cx('hidden w-32', bookings ? '2xl:table-cell' : 'xl:table-cell'))}
                  {bookings ? (
                    <th scope="col" className="w-28 px-3 font-semibold">
                      Itinerary
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => onSelect(lead.id)}
                    className={cx(
                      'cursor-pointer border-b border-crm-line transition-colors duration-100 last:border-b-0',
                      lead.id === query.id ? 'bg-crm-accent-soft' : 'hover:bg-crm-canvas',
                    )}
                  >
                    <td className="py-3 pr-3 pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar name={fullName(lead)} />
                        <div className="min-w-0">
                          <LeadName lead={lead} onSelect={onSelect} />
                          <p className="truncate text-[13px] text-crm-faint">{lead.company ?? lead.phone ?? lead.email ?? 'No contact details'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="truncate font-medium">{tripName(lead)}</p>
                      <p className="truncate text-[13px] text-crm-faint">{tripMeta(lead)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <StageBadge status={lead.status} />
                    </td>
                    <td className="hidden truncate px-3 py-3 xl:table-cell">
                      {lead.desk.owner ?? <span className="text-crm-faint">Unassigned</span>}
                    </td>
                    <td className="px-3 py-3">
                      <Due lead={lead} today={today} />
                    </td>
                    <td className={cx('hidden px-3 py-3 text-crm-soft', bookings ? '2xl:table-cell' : 'xl:table-cell')}>{ago(lead.createdAt)}</td>
                    {bookings ? (
                      <td className="px-3 py-3">
                        {lead.booking ? (
                          <Button
                            onClick={(event) => {
                              event.stopPropagation()
                              onOpenTrip(lead.id)
                            }}
                            aria-label={`Open itinerary, ${fullName(lead)}`}
                          >
                            Open
                          </Button>
                        ) : (
                          <span className="text-crm-faint">Not started</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden">
              {visible.slice(0, limit).map((lead) => (
                <li key={lead.id} className="border-b border-crm-line last:border-b-0">
                  <button type="button" onClick={() => onSelect(lead.id)} className="grid w-full cursor-pointer gap-2 px-4 py-3.5 text-left active:bg-crm-sunken">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-[15px] font-bold">
                          {lead.desk.openedAt ? null : <Unread />}
                          <span className="truncate">{fullName(lead)}</span>
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-crm-soft">{tripName(lead)}</span>
                      </span>
                      <StageBadge status={lead.status} />
                    </span>
                    <span className="flex items-center justify-between gap-3 text-[13px] text-crm-faint">
                      <span className="truncate">{lead.desk.owner ?? 'Unassigned'}</span>
                      {lead.desk.followUpOn && !isClosed(lead.status) ? <Due lead={lead} today={today} /> : <span>{ago(lead.createdAt)}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Panel>
      {visible.length > 0 ? (
        <div className="mt-4 flex items-center justify-between gap-4 text-[13px] text-crm-soft">
          <p>
            Showing {Math.min(limit, visible.length)} of {visible.length}
          </p>
          {visible.length > limit ? <Button onClick={() => setLimit(limit + PAGE)}>Show more</Button> : null}
        </div>
      ) : null}
    </>
  )
}

function LeadName({ lead, onSelect }: { lead: CrmLead; onSelect: (id: string) => void }) {
  const urgent = lead.desk.priority === 'urgent' && !isClosed(lead.status)
  return (
    <span className="flex items-center gap-2">
      {lead.desk.openedAt ? null : <Unread />}
      <a
        href={writeQuery({ section: isEnquiryStage(lead.status) ? 'enquiries' : 'bookings', id: lead.id })}
        onClick={(event) => {
          event.stopPropagation()
          if (event.metaKey || event.ctrlKey || event.shiftKey) return
          event.preventDefault()
          onSelect(lead.id)
        }}
        className={cx('truncate text-crm-ink hover:text-crm-accent', lead.desk.openedAt ? 'font-semibold' : 'font-bold')}
      >
        {fullName(lead)}
      </a>
      {urgent ? (
        <span title="Urgent" className="shrink-0 text-crm-bad">
          <Flag className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">Urgent</span>
        </span>
      ) : null}
    </span>
  )
}

function Unread() {
  return (
    <span title="Unread" className="size-2 shrink-0 rounded-full bg-crm-accent">
      <span className="sr-only">Unread</span>
    </span>
  )
}

const DUE_TEXT: Record<Tone, string> = {
  accent: 'text-crm-accent',
  neutral: 'text-crm-soft',
  ok: 'text-crm-ok',
  warn: 'font-semibold text-crm-warn',
  bad: 'font-semibold text-crm-bad',
}

export function Due({ lead, today }: { lead: CrmLead; today: string }) {
  if (!lead.desk.followUpOn) return <span className="text-crm-faint">None set</span>
  if (isClosed(lead.status)) return <span className="text-crm-faint">{formatDay(lead.desk.followUpOn)}</span>
  const due = dueLabel(lead.desk.followUpOn, today)
  return <span className={cx('whitespace-nowrap', DUE_TEXT[due.tone])}>{due.text}</span>
}

function tripMeta(lead: CrmLead): string {
  const when = lead.booking?.start ? formatDay(lead.booking.start, true) : lead.trip.month
  const party = lead.trip.party ? (/^\d+$/.test(lead.trip.party) ? `${lead.trip.party} traveling` : lead.trip.party) : null
  return [when, party].filter(Boolean).join(' · ') || 'No dates yet'
}

function Tab({ pressed, count, tone, onClick, children }: { pressed: boolean; count: number; tone?: 'bad'; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm whitespace-nowrap transition-colors duration-150 sm:min-h-8 sm:text-[13px]',
        pressed ? 'bg-crm-ink font-semibold text-white' : 'border border-crm-line bg-crm-panel font-medium text-crm-soft hover:text-crm-ink',
      )}
    >
      {children}
      <span className={cx('tabular-nums', pressed ? 'opacity-70' : tone === 'bad' && count > 0 ? 'font-bold text-crm-bad' : 'text-crm-faint')}>{count}</span>
    </button>
  )
}
