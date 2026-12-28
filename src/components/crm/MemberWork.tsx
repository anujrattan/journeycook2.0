import { ArrowLeft, CircleCheck, Eye, History, Inbox, PlaneTakeoff, UserRoundCog } from 'lucide-react'
import { useMemo, useState } from 'react'
import { STAGES, leadCode, type CrmLead } from '../../../shared/crm'
import type { DeskRules } from '../../../shared/settings'
import { viewAs } from '../../lib/crmClient'
import { ago, formatDay, formatStamp, fullName, tripName } from '../../lib/crmFormat'
import type { DeskPerson } from '../../lib/staffClient'
import { workOf } from '../../lib/teamWork'
import { LeadRows, Two } from './LeadRows'
import { Avatar, Badge, Bar, Button, Panel, PanelHead, Quiet, StageBadge } from './ui'

const FEW = 8

/** One team member's work, for admins: what they hold, what is waiting on them, and what they did. */
export function MemberWork({
  person,
  leads,
  rules,
  today,
  me,
  onBack,
  onManage,
  onOpenLead,
}: {
  person: DeskPerson
  leads: CrmLead[]
  rules: DeskRules
  today: string
  me: string
  onBack: () => void
  /** Null for logins that cannot be changed here. */
  onManage: (() => void) | null
  onOpenLead: (lead: CrmLead) => void
}) {
  const work = useMemo(() => workOf(leads, person, rules, today), [leads, person, rules, today])
  const [all, setAll] = useState(false)
  const [allDeeds, setAllDeeds] = useState(false)
  const reasons = new Map(work.attention.map((item) => [item.lead.id, item.reasons]))
  const stages = STAGES.map((stage) => ({ id: stage.id, count: work.open.filter((lead) => lead.status === stage.id).length })).filter((stage) => stage.count > 0)
  const most = Math.max(1, ...stages.map((stage) => stage.count))
  const first = person.name.split(' ')[0]
  const deeds = allDeeds ? work.deeds.slice(0, 100) : work.deeds.slice(0, FEW)
  const to = (lead: CrmLead) => ({ section: lead.booking ? ('bookings' as const) : ('enquiries' as const), id: lead.id })

  const figures = [
    { label: 'Enquiries', value: work.enquiries },
    { label: 'Bookings', value: work.bookings },
    { label: 'Replies waiting', value: work.replies, alert: work.replies > 0 },
    { label: 'Follow-ups due', value: work.followUps, alert: work.followUps > 0 },
  ]

  return (
    <>
      <Button variant="ghost" onClick={onBack} className="-ml-3">
        <ArrowLeft className="size-4" aria-hidden />
        Team
      </Button>
      <header className="crm-in mt-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar name={person.name || person.email} size="lg" />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold sm:text-[1.75rem]">{person.name || person.email}</h1>
            <p className="mt-0.5 text-sm text-crm-soft">
              {[person.designation, person.role === 'admin' ? 'Admin' : 'Team member', work.lastActive ? `last active ${ago(work.lastActive)}` : 'no work recorded yet'].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {person.role === 'desk' && !person.disabled ? (
            <Button onClick={() => viewAs(person.email)}>
              <Eye className="size-4" aria-hidden />
              See {first}’s view
            </Button>
          ) : null}
          {onManage ? (
            <Button onClick={onManage}>
              <UserRoundCog className="size-4" aria-hidden />
              Manage login
            </Button>
          ) : null}
        </div>
      </header>

      {person.disabled && work.open.length > 0 ? (
        <p role="status" className="mt-5 rounded-xl bg-crm-warn-soft px-4 py-3 text-sm text-crm-warn">
          This login is deactivated, and {work.open.length === 1 ? 'one open record is' : `${work.open.length} open records are`} still assigned to them. Only admins can see those until someone else takes them.
        </p>
      ) : null}

      <Panel aria-label="Workload" className="mt-5">
        <dl className="grid grid-cols-2 divide-crm-line sm:grid-cols-4 sm:divide-x">
          {figures.map((figure) => (
            <div key={figure.label} className="flex flex-col-reverse px-5 py-4">
              <dt className="text-sm text-crm-soft">{figure.label}</dt>
              <dd className={`crm-figure text-3xl font-semibold ${figure.alert ? 'text-crm-bad' : ''}`}>{figure.value}</dd>
            </div>
          ))}
        </dl>
      </Panel>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Panel>
            <PanelHead title="Needs attention" count={work.attention.length || undefined} />
            {work.attention.length === 0 ? (
              <Quiet icon={<CircleCheck aria-hidden />}>Nothing is waiting on {person.email === me ? 'you' : first}.</Quiet>
            ) : (
              <LeadRows
                caption="Needs attention"
                leads={work.attention.slice(0, FEW).map((item) => item.lead)}
                middle={{ label: 'Why', cell: (lead) => <span className="text-crm-bad">{reasons.get(lead.id)!.join(', ')}</span> }}
                end={{ label: 'Since', cell: (lead) => <Two top={reasons.get(lead.id)![0]!.startsWith('Follow-up') ? formatDay(lead.desk.followUpOn!) : ago(lead.inbox?.unread ? lead.inbox.lastAt : lead.createdAt)} under={lead.status} /> }}
                to={to}
                onOpen={onOpenLead}
              />
            )}
            {work.attention.length > FEW ? <p className="px-5 pb-4 text-[13px] text-crm-faint">{work.attention.length - FEW} more below</p> : null}
          </Panel>

          <Panel>
            <PanelHead title="Working on" count={work.open.length || undefined}>
              {work.open.length > FEW ? (
                <Button variant="ghost" onClick={() => setAll(!all)} className="-mr-2">
                  {all ? 'Show fewer' : 'Show all'}
                </Button>
              ) : null}
            </PanelHead>
            {work.open.length === 0 ? (
              <Quiet icon={<Inbox aria-hidden />}>No open records are assigned to {person.email === me ? 'you' : first}.</Quiet>
            ) : (
              <LeadRows
                caption="Open records"
                leads={all ? work.open : work.open.slice(0, FEW)}
                middle={{ label: 'Follow-up', cell: (lead) => (lead.desk.followUpOn ? formatDay(lead.desk.followUpOn, true) : <span className="text-crm-faint">Not set</span>) }}
                end={{ label: 'Status', cell: (lead) => <Two top={<StageBadge status={lead.status} />} under={`Changed ${ago(lead.updatedAt)}`} /> }}
                to={to}
                onOpen={onOpenLead}
              />
            )}
          </Panel>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-4">
          {stages.length > 0 ? (
            <Panel>
              <PanelHead title="By stage" />
              <ul className="grid gap-3 px-5 pb-5">
                {stages.map((stage) => (
                  <li key={stage.id} className="grid grid-cols-[5.5rem_minmax(0,1fr)_1.5rem] items-center gap-3 text-sm">
                    <span className="text-crm-soft">{stage.id}</span>
                    <Bar stage={stage.id} share={stage.count / most} />
                    <span className="text-right font-semibold tabular-nums">{stage.count}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {work.departing.length > 0 ? (
            <Panel>
              <PanelHead title="Departing soon" />
              <ul className="px-2 pb-2">
                {work.departing.slice(0, 5).map((lead) => (
                  <li key={lead.id}>
                    <button type="button" onClick={() => onOpenLead(lead)} className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors duration-200 hover:bg-crm-sunken">
                      <PlaneTakeoff className="size-4 shrink-0 text-crm-faint" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{tripName(lead)}</span>
                        <span className="block truncate text-[13px] text-crm-faint">{fullName(lead)}</span>
                      </span>
                      <Badge>{formatDay(lead.booking!.start!)}</Badge>
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel>
            <PanelHead title="Recent work" />
            {deeds.length === 0 ? (
              <Quiet icon={<History aria-hidden />}>What {person.email === me ? 'you do' : `${first} does`} on records shows here.</Quiet>
            ) : (
              <ol className="px-5 pb-4">
                {deeds.map((deed, index) => (
                  <li key={`${deed.lead.id}-${deed.at}-${index}`} className="border-b border-crm-line/70 py-3 last:border-b-0">
                    <p className="line-clamp-2 text-sm">{deed.text}</p>
                    <p className="mt-0.5 text-[13px] text-crm-faint">
                      <button type="button" onClick={() => onOpenLead(deed.lead)} className="cursor-pointer font-medium text-crm-soft underline-offset-4 hover:text-crm-accent-strong hover:underline">
                        {fullName(deed.lead)}
                      </button>{' '}
                      · {leadCode(deed.lead)} · <time dateTime={deed.at}>{formatStamp(deed.at)}</time>
                    </p>
                  </li>
                ))}
              </ol>
            )}
            {work.deeds.length > FEW ? (
              <Button variant="ghost" onClick={() => setAllDeeds(!allDeeds)} className="mx-2 mb-3">
                {allDeeds ? 'Show less' : 'Show more'}
              </Button>
            ) : null}
          </Panel>
        </div>
      </div>
    </>
  )
}
