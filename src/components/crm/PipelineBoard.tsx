import { Flag } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { CrmHue } from '../../config/brand'
import { CLOSED_STAGES, STAGES, isStage, type CrmLead, type StageId } from '../../../shared/crm'
import { cx, fullName, isClosed, isDue, matchesOwner, matchesSearch, matchesType, tripName } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { FilterBar } from './FilterBar'
import { Due } from './LeadsView'
import { Avatar, Count, Panel, Segmented, StageBadge, TypeTag } from './ui'

const UNASSIGNED = 'Unassigned'

/** Team board for leaders: open work by stage, or by the person holding it. */
export function PipelineBoard({
  leads,
  query,
  today,
  loading,
  moving,
  onQuery,
  onReload,
  onSelect,
  onMove,
}: {
  leads: CrmLead[]
  query: CrmQuery
  today: string
  loading: boolean
  /** Ids whose new stage is still being saved. */
  moving: ReadonlySet<string>
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onSelect: (id: string) => void
  onMove: (id: string, stage: StageId) => void
}) {
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<string | null>(null)
  const [showClosed, setShowClosed] = useState(false)
  const [group, setGroup] = useState<'stage' | 'person'>('person')
  const needle = query.q.trim().toLowerCase()
  const visible = leads.filter((lead) => matchesOwner(lead, query.owner) && matchesType(lead, query.type) && matchesSearch(lead, needle))
  const open = visible.filter((lead) => showClosed || !isClosed(lead.status))
  const stages = STAGES.filter((stage) => showClosed || !CLOSED_STAGES.includes(stage.id))
  const people = useMemo(() => {
    const names = [...new Set(open.map((lead) => lead.desk.owner?.trim() || UNASSIGNED))]
    return names.sort((a, b) => (a === UNASSIGNED ? 1 : b === UNASSIGNED ? -1 : a.localeCompare(b)))
  }, [open])
  const team = useMemo(() => {
    const rows = people.map((name) => {
      const held = open.filter((lead) => (lead.desk.owner?.trim() || UNASSIGNED) === name)
      return {
        name,
        open: held.length,
        overdue: held.filter((lead) => isDue(lead, today) && lead.desk.followUpOn! < today).length,
        urgent: held.filter((lead) => lead.desk.priority === 'urgent').length,
      }
    })
    return rows
  }, [open, people, today])
  const unassigned = open.filter((lead) => !lead.desk.owner?.trim()).length
  const overdue = open.filter((lead) => isDue(lead, today) && lead.desk.followUpOn! < today).length
  const urgent = open.filter((lead) => lead.desk.priority === 'urgent').length

  const columns =
    group === 'stage'
      ? stages.map((stage) => ({ id: stage.id, title: stage.id, cards: open.filter((lead) => lead.status === stage.id), dropStage: stage.id }))
      : people.map((name) => ({
          id: name,
          title: name,
          cards: open.filter((lead) => (lead.desk.owner?.trim() || UNASSIGNED) === name),
          dropStage: null,
        }))

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          label="Board grouping"
          value={group}
          onChange={setGroup}
          options={[
            { id: 'person', label: 'By person' },
            { id: 'stage', label: 'By stage' },
          ]}
        />
        <FilterBar query={query} leads={leads} placeholder="Search name, trip or phone" loading={loading} onQuery={onQuery} onReload={onReload} />
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="crm-stagger grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-2">
          <Metric hue="violet" label="Open work" value={open.length} />
          <Metric hue="mango" label="Unassigned" value={unassigned} alert={unassigned > 0} />
          <Metric hue="coral" label="Overdue" value={overdue} alert={overdue > 0} />
          <Metric hue="orchid" label="Urgent" value={urgent} alert={urgent > 0} />
        </div>
        <Panel className="crm-in overflow-hidden">
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">Open work by person</caption>
            <thead className="border-b border-crm-line text-[13px] text-crm-faint">
              <tr>
                <th scope="col" className="px-5 py-3 font-medium">Person</th>
                <th scope="col" className="w-14 px-2 py-3 text-right font-medium sm:w-20 sm:px-3">Open</th>
                <th scope="col" className="w-18 px-2 py-3 text-right font-medium sm:w-24 sm:px-3">Overdue</th>
                <th scope="col" className="w-18 py-3 pr-5 pl-2 text-right font-medium sm:w-24">Urgent</th>
              </tr>
            </thead>
            <tbody>
              {team.map((row) => (
                <tr key={row.name} className="border-b border-crm-line/70 last:border-b-0">
                  <td className="py-2.5 pr-2 pl-5 font-medium">
                    <span className="flex items-center gap-2.5">
                      {row.name === UNASSIGNED ? null : (
                        <span className="max-sm:hidden">
                          <Avatar name={row.name} size="sm" />
                        </span>
                      )}
                      <span className="truncate">{row.name}</span>
                    </span>
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums sm:px-3">{row.open}</td>
                  <td className={cx('px-2 py-2.5 text-right tabular-nums sm:px-3', row.overdue > 0 && 'font-semibold text-crm-bad')}>{row.overdue}</td>
                  <td className="py-2.5 pr-5 pl-3 text-right tabular-nums">{row.urgent}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      </div>

      <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-crm-soft sm:min-h-8">
        <input type="checkbox" className="size-4 accent-crm-accent-strong" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
        Show closed records
      </label>

      <div className="relative -mx-4 mt-3 flex snap-x [scrollbar-width:thin] scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-8 lg:-mx-8 lg:scroll-px-8 lg:px-8" tabIndex={0} role="region" aria-label="Team board">
        {columns.map((column) => (
          <section
            key={column.id}
            data-stage={group === 'stage' ? column.id : undefined}
            aria-label={`${column.title}, ${column.cards.length}`}
            onDragOver={(event) => {
              if (!dragging || !column.dropStage) return
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setOver(column.id)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current === column.id ? null : current))
            }}
            onDrop={(event) => {
              event.preventDefault()
              if (dragging && column.dropStage) onMove(dragging, column.dropStage)
              setDragging(null)
              setOver(null)
            }}
            className={cx(
              'flex w-[17rem] shrink-0 snap-start flex-col rounded-2xl transition-colors duration-200',
              over === column.id ? 'bg-crm-accent-soft outline-2 -outline-offset-2 outline-crm-accent' : group === 'stage' ? 'bg-[color-mix(in_oklab,var(--stage)_6%,white)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--stage)_12%,white)]' : 'bg-crm-shade/6',
            )}
          >
            <header className="flex items-center justify-between gap-2 px-4 pt-3.5 pb-2.5">
              {group === 'stage' ? (
                <StageBadge status={column.title} />
              ) : (
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                  {column.title === UNASSIGNED ? null : <Avatar name={column.title} size="sm" />}
                  <span className="truncate">{column.title}</span>
                </span>
              )}
              <span className="text-sm font-medium text-crm-faint tabular-nums">{column.cards.length}</span>
            </header>
            <ul className="flex min-h-24 flex-1 flex-col gap-2.5 px-2.5 pt-0.5 pb-2.5 md:max-h-[calc(100dvh-20rem)] md:overflow-y-auto">
              {column.cards.map((lead) => (
                <li
                  key={lead.id}
                  draggable={group === 'stage' && !moving.has(lead.id)}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move'
                    event.dataTransfer.setData('text/plain', fullName(lead))
                    setDragging(lead.id)
                  }}
                  onDragEnd={() => {
                    setDragging(null)
                    setOver(null)
                  }}
                  className={cx(
                    'crm-lift shrink-0 rounded-xl bg-crm-panel shadow-crm-card',
                    group === 'stage' && 'cursor-grab active:cursor-grabbing',
                    (dragging === lead.id || moving.has(lead.id)) && 'rotate-2 opacity-50',
                  )}
                >
                  <button type="button" onClick={() => onSelect(lead.id)} className="block w-full cursor-pointer rounded-t-xl px-3.5 pt-3.5 pb-2.5 text-left">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="truncate">{fullName(lead)}</span>
                      {lead.desk.priority === 'urgent' ? (
                        <span title="Urgent" className="shrink-0 text-crm-bad">
                          <Flag className="size-3.5 fill-current" aria-hidden />
                          <span className="sr-only">Urgent</span>
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-crm-faint">{tripName(lead)}</span>
                    <span className="mt-2 flex flex-wrap items-center gap-1.5">
                      {group === 'person' ? <StageBadge status={lead.status} /> : null}
                      <TypeTag lead={lead} />
                    </span>
                    {lead.desk.followUpOn ? (
                      <span className="mt-2 block text-[13px]">
                        <Due lead={lead} today={today} />
                      </span>
                    ) : null}
                  </button>
                  <div className="flex items-center justify-between gap-2 border-t border-crm-line/70 px-3.5 py-1">
                    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-crm-faint">
                      {lead.desk.owner ? <Avatar name={lead.desk.owner} size="sm" /> : null}
                      <span className="truncate">{lead.desk.owner ?? UNASSIGNED}</span>
                    </span>
                    <select
                      aria-label={`Move ${fullName(lead)} to stage`}
                      value={lead.status}
                      disabled={moving.has(lead.id)}
                      onChange={(event) => {
                        if (isStage(event.target.value)) onMove(lead.id, event.target.value)
                      }}
                      className="min-h-11 shrink-0 cursor-pointer rounded-md bg-transparent text-right text-[13px] font-medium text-crm-soft transition-colors hover:text-crm-accent-strong sm:min-h-8"
                    >
                      {STAGES.map((item) => (
                        <option key={item.id}>{item.id}</option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
              {column.cards.length === 0 ? <li className="m-auto py-6 text-[13px] text-crm-faint">Nothing here</li> : null}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

function Metric({ hue, label, value, alert = false }: { hue: CrmHue; label: string; value: number; alert?: boolean }) {
  return (
    <div data-hue={hue} className="crm-tint relative overflow-hidden rounded-2xl p-4 shadow-crm-card">
      <p className={cx('crm-figure text-3xl leading-none font-semibold', alert && 'text-crm-bad')}>
        <Count value={value} />
      </p>
      <p className="mt-2 text-[13px] font-medium">{label}</p>
    </div>
  )
}
