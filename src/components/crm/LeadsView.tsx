import { motion } from 'framer-motion'
import { ArrowDown, ArrowUp, Download, Flag, Inbox, Plus, SearchX } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { STAGES, archiveReason, isEnquiryStage, leadCode, replyClock, stageHint, type CrmLead } from '../../../shared/crm'
import type { DeskRules } from '../../../shared/settings'
import { downloadLeadsCsv } from '../../lib/crmCsv'
import { ago, cx, dueLabel, formatDay, fullName, isClosed, isDepartingSoon, isDue, isUnread, lateness, matchesOwner, matchesSearch, matchesType, todayYmd, tripMeta, tripName } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { FilterBar } from './FilterBar'
import { Avatar, Badge, Button, ButtonLink, EmptyState, Highlight, PageHead, Panel, StageBadge, TypeTag } from './ui'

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
  rules,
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
  /** Every record, archived ones too. */
  leads: CrmLead[]
  rules: DeskRules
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
  const filterKey = `${kind}|${query.stage}|${query.due}|${query.unread}|${query.soon}|${query.late}|${query.archived}|${query.owner}|${query.q}`
  const [paging, setPaging] = useState<{ key: string; limit: number }>({ key: filterKey, limit: PAGE })
  const limit = paging.key === filterKey ? paging.limit : PAGE
  const setLimit = (next: number) => setPaging({ key: filterKey, limit: next })
  const needle = query.q.trim().toLowerCase()

  const [active, archived] = useMemo(() => {
    const mine = leads.filter((lead) => bookings !== isEnquiryStage(lead.status))
    return [mine.filter((lead) => archiveReason(lead, rules) === null), mine.filter((lead) => archiveReason(lead, rules) !== null)]
  }, [bookings, leads, rules])
  const queue = query.archived ? archived : active
  // Counts follow the search and the assignee, so a tab never promises rows it will not show.
  const scoped = useMemo(() => queue.filter((lead) => matchesOwner(lead, query.owner) && matchesType(lead, query.type) && matchesSearch(lead, needle)), [needle, query.owner, query.type, queue])
  const visible = useMemo(() => {
    const value = SORT[sort.key]
    return scoped
      .filter((lead) => {
        if (query.archived) return true
        if (query.due) return isDue(lead, today)
        if (!bookings && query.late) return replyClock(lead, rules) !== null
        if (!bookings && query.unread) return isUnread(lead)
        if (bookings && query.soon) return isDepartingSoon(lead, today)
        return !query.stage || lead.status === query.stage
      })
      .sort((a, b) => value(a).localeCompare(value(b)) * (sort.down ? -1 : 1))
  }, [bookings, query.archived, query.due, query.late, query.soon, query.stage, query.unread, rules, scoped, sort, today])

  const inArchive = (list: CrmLead[]) => list.filter((lead) => matchesOwner(lead, query.owner) && matchesType(lead, query.type) && matchesSearch(lead, needle)).length
  const archivedHits = query.archived ? 0 : inArchive(archived)
  const plain = !query.due && !query.unread && !query.soon && !query.late && !query.archived
  const clear = { stage: '', due: false, unread: false, soon: false, late: false, archived: false } as const
  const elsewhere = needle ? leads.filter((lead) => bookings === isEnquiryStage(lead.status) && matchesSearch(lead, needle)).length : 0
  const filtered = Boolean(query.stage || needle || query.owner || query.type || !plain)
  const stages = STAGES.filter((stage) => bookings !== isEnquiryStage(stage.id))
  const hint = query.archived ? 'Put away by someone, or quiet for a while. New activity brings a record back.' : query.stage && plain ? stageHint(query.stage) : null

  function header(key: SortKey, label: string, className?: string) {
    const active = sort.key === key
    const Arrow = sort.down ? ArrowDown : ArrowUp
    return (
      <th scope="col" aria-sort={active ? (sort.down ? 'descending' : 'ascending') : undefined} className={cx('px-3 py-0 font-medium', className)}>
        <button
          type="button"
          className="-mx-1.5 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-1.5 transition-colors whitespace-nowrap hover:text-crm-ink"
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
      <PageHead page={bookings ? 'bookings' : 'enquiries'} title={bookings ? 'Bookings' : 'Enquiries'}>
        <FilterBar query={query} leads={queue} placeholder="Search name, number, trip or phone" loading={loading} onQuery={onQuery} onReload={onReload} />
        {visible.length > 0 ? (
          <Button onClick={() => downloadLeadsCsv(visible, `${kind}-${todayYmd()}.csv`)}>
            <Download className="size-4" aria-hidden />
            Export
          </Button>
        ) : null}
        {!bookings && onNewEnquiry ? (
          <Button variant="primary" onClick={onNewEnquiry} className="max-lg:flex-1 lg:hidden">
            <Plus className="size-4" aria-hidden />
            New enquiry
          </Button>
        ) : null}
      </PageHead>

      <div className="no-scrollbar crm-in -mx-4 mt-5 flex gap-1 overflow-x-auto px-4 py-1 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by stage">
        <Tab pressed={!query.stage && plain} count={query.archived ? inArchive(active) : scoped.length} onClick={() => onQuery(clear)}>
          All
        </Tab>
        {!bookings ? (
          <>
            <Tab pressed={query.unread && !query.due} count={query.archived ? 0 : scoped.filter(isUnread).length} onClick={() => onQuery({ ...clear, unread: !query.unread })}>
              Unread
            </Tab>
            <Tab pressed={query.late} tone="bad" count={query.archived ? 0 : scoped.filter((lead) => replyClock(lead, rules)).length} onClick={() => onQuery({ ...clear, late: !query.late })}>
              Reply due
            </Tab>
          </>
        ) : null}
        {stages.map((stage) => (
          <Tab
            key={stage.id}
            pressed={query.stage === stage.id && plain}
            count={query.archived ? 0 : scoped.filter((lead) => lead.status === stage.id).length}
            onClick={() => onQuery({ ...clear, stage: stage.id })}
          >
            {stage.id}
          </Tab>
        ))}
        {bookings ? (
          <Tab pressed={query.soon && !query.due} count={query.archived ? 0 : scoped.filter((lead) => isDepartingSoon(lead, today)).length} onClick={() => onQuery({ ...clear, soon: !query.soon })}>
            Departing soon
          </Tab>
        ) : null}
        <Tab pressed={query.due} tone="bad" count={query.archived ? 0 : scoped.filter((lead) => isDue(lead, today)).length} onClick={() => onQuery({ ...clear, due: !query.due })}>
          Follow-up due
        </Tab>
        <Tab pressed={query.archived} count={query.archived ? scoped.length : archivedHits} onClick={() => onQuery({ ...clear, archived: !query.archived })}>
          Archived
        </Tab>
      </div>
      {hint ? <p className="mt-2 text-[13px] text-crm-faint">{hint}</p> : null}

      <Panel className="crm-in mt-3 overflow-hidden" aria-busy={loading}>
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
                <Button variant="primary" onClick={() => onQuery({ ...clear, section: bookings ? 'enquiries' : 'bookings', owner: '', type: '' })}>
                  Show in {bookings ? 'Enquiries' : 'Bookings'}
                </Button>
              ) : null}
              {archivedHits > 0 && needle ? <Button onClick={() => onQuery({ ...clear, archived: true })}>Show {archivedHits} in the archive</Button> : null}
              <Button onClick={() => onQuery({ ...clear, q: '', owner: '', type: '' })}>Clear filters</Button>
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
              <thead className="border-b border-crm-line text-[13px] text-crm-faint">
                <tr>
                  {header('name', 'Customer', cx('pl-5!', bookings ? 'w-[24%]' : 'w-[27%]'))}
                  <th scope="col" className="px-3 font-medium">
                    Trip
                  </th>
                  {header('stage', 'Stage', 'w-32')}
                  {header('owner', 'Assignee', 'hidden w-40 xl:table-cell')}
                  {header('follow', 'Follow-up', 'w-36')}
                  {header('received', 'Received', cx('hidden w-32', bookings ? '2xl:table-cell' : 'xl:table-cell'))}
                  {bookings ? (
                    <th scope="col" className="w-28 px-3 font-medium">
                      Itinerary
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, limit).map((lead) => (
                  <motion.tr
                    layout="position"
                    transition={{ type: 'spring', stiffness: 500, damping: 42 }}
                    key={lead.id}
                    onClick={() => onSelect(lead.id)}
                    className={cx(
                      'cursor-pointer border-b border-crm-line/70 transition-colors duration-200 last:border-b-0',
                      lead.id === query.id ? 'bg-crm-accent-soft' : 'hover:bg-crm-sunken',
                    )}
                  >
                    <td className="py-3.5 pr-3 pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar name={fullName(lead)} />
                        <div className="min-w-0">
                          <LeadName lead={lead} onSelect={onSelect} />
                          <p className="truncate text-[13px] text-crm-faint">{leadCode(lead)} · {lead.phone ?? lead.email ?? 'No contact details'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <p className="flex items-center gap-2 font-medium">
                        <span className="truncate">{tripName(lead)}</span>
                        <TypeTag lead={lead} />
                      </p>
                      <p className="truncate text-[13px] text-crm-faint">{tripMeta(lead)}</p>
                    </td>
                    <td className="px-3 py-3">
                      <StageBadge status={lead.status} />
                    </td>
                    <td className="hidden truncate px-3 py-3 xl:table-cell">
                      {lead.desk.owner ? (
                        <span className="flex items-center gap-2">
                          <Avatar name={lead.desk.owner} size="sm" />
                          <span className="truncate">{lead.desk.owner}</span>
                        </span>
                      ) : (
                        <span className="text-crm-faint">Unassigned</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {replyClock(lead, rules) ? <ReplyBadge lead={lead} rules={rules} /> : <Due lead={lead} today={today} />}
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
                  </motion.tr>
                ))}
              </tbody>
            </table>

            <ul className="md:hidden">
              {visible.slice(0, limit).map((lead) => (
                <li key={lead.id} className="border-b border-crm-line/70 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onSelect(lead.id)}
                    className="grid w-full cursor-pointer grid-cols-1 gap-2.5 px-4 py-4 text-left transition-colors duration-150 active:bg-crm-sunken"
                  >
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-[15px] font-semibold">
                          {lead.desk.openedAt ? null : <Unread />}
                          <span className="truncate">{fullName(lead)}</span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2 text-sm text-crm-soft">
                          <span className="truncate">{tripName(lead)}</span>
                          <TypeTag lead={lead} />
                        </span>
                      </span>
                      <StageBadge status={lead.status} />
                    </span>
                    <span className="flex items-center justify-between gap-3 text-[13px] text-crm-faint">
                      <span className="truncate">
                        {leadCode(lead)} · {lead.desk.owner ?? 'Unassigned'}
                      </span>
                      {replyClock(lead, rules) ? <ReplyBadge lead={lead} rules={rules} /> : lead.desk.followUpOn && !isClosed(lead.status) ? <Due lead={lead} today={today} /> : <span>{ago(lead.createdAt)}</span>}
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
        className={cx('truncate text-crm-ink hover:text-crm-accent-strong', lead.desk.openedAt ? 'font-medium' : 'font-semibold')}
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
    <span title="Unread" className="crm-ping relative size-2 shrink-0 rounded-full bg-crm-accent">
      <span className="sr-only">Unread</span>
    </span>
  )
}

/** How long a new website enquiry has left, or how late the first reply is. */
export function ReplyBadge({ lead, rules }: { lead: CrmLead; rules: DeskRules }) {
  const clock = replyClock(lead, rules)
  if (!clock) return null
  return <Badge tone={clock.state === 'late' ? 'bad' : 'warn'}>{clock.state === 'late' ? `Reply ${lateness(clock.dueAt)} late` : `Reply in ${lateness(clock.dueAt)}`}</Badge>
}

export function Due({ lead, today }: { lead: CrmLead; today: string }) {
  if (!lead.desk.followUpOn) return <span className="text-crm-faint">None</span>
  if (isClosed(lead.status)) return <span className="text-crm-faint">{formatDay(lead.desk.followUpOn)}</span>
  const due = dueLabel(lead.desk.followUpOn, today)
  if (due.tone === 'bad' || due.tone === 'warn') return <Badge tone={due.tone}>{due.text}</Badge>
  return <span className="whitespace-nowrap text-crm-soft">{due.text}</span>
}

function Tab({ pressed, count, tone, onClick, children }: { pressed: boolean; count: number; tone?: 'bad'; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'relative isolate inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-sm font-medium whitespace-nowrap transition-colors duration-200 sm:min-h-8 sm:text-[13px]',
        pressed ? 'text-white' : 'text-crm-soft hover:bg-crm-accent-soft hover:text-crm-accent-strong',
      )}
    >
      {pressed ? <Highlight id="stage-filter" className="crm-solid rounded-full bg-crm-deep [--crm-solid:var(--crm-deep)]" /> : null}
      {children}
      <span className={cx('text-xs tabular-nums', pressed ? 'opacity-75' : tone === 'bad' && count > 0 ? 'font-semibold text-crm-bad' : 'text-crm-faint')}>{count}</span>
    </button>
  )
}
