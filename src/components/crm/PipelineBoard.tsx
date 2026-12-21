import { Flag } from 'lucide-react'
import { useState } from 'react'
import { CLOSED_STAGES, STAGES, isStage, type CrmLead, type StageId } from '../../../shared/crm'
import { cx, fullName, matchesOwner, matchesSearch, tripName } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { FilterBar } from './FilterBar'
import { Due } from './LeadsView'
import { Avatar, PageHead, StageBadge } from './ui'

/** Every open record by stage. Drag a card, or use its stage menu on a phone or with the keyboard. */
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
  const [over, setOver] = useState<StageId | null>(null)
  const [showClosed, setShowClosed] = useState(false)
  const needle = query.q.trim().toLowerCase()
  const visible = leads.filter((lead) => matchesOwner(lead, query.owner) && matchesSearch(lead, needle))
  const stages = STAGES.filter((stage) => showClosed || !CLOSED_STAGES.includes(stage.id))

  return (
    <>
      <PageHead title="Pipeline" hint="Drag a card, or use the menu on it, to change its stage.">
        <FilterBar query={query} leads={leads} placeholder="Search name, trip or phone" loading={loading} onQuery={onQuery} onReload={onReload} />
      </PageHead>
      <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-crm-soft sm:min-h-8">
        <input type="checkbox" className="size-4 accent-crm-accent" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
        Show completed, lost and cancelled
      </label>

      <div className="relative -mx-4 mt-3 flex snap-x [scrollbar-width:thin] scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:scroll-px-8 lg:px-8" tabIndex={0} role="region" aria-label="Pipeline board">
        {stages.map((stage) => {
          const cards = visible.filter((lead) => lead.status === stage.id)
          return (
            <section
              key={stage.id}
              aria-label={`${stage.id}, ${cards.length}`}
              onDragOver={(event) => {
                if (!dragging) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                setOver(stage.id)
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current === stage.id ? null : current))
              }}
              onDrop={(event) => {
                event.preventDefault()
                if (dragging) onMove(dragging, stage.id)
                setDragging(null)
                setOver(null)
              }}
              className={cx(
                'flex w-[17rem] shrink-0 snap-start flex-col rounded-xl transition-colors duration-150',
                over === stage.id ? 'bg-crm-accent-soft outline-2 -outline-offset-2 outline-crm-accent' : 'bg-crm-sunken',
              )}
            >
              <header className="flex items-center justify-between px-3 pt-3 pb-2">
                <StageBadge status={stage.id} />
                <span className="pr-1 text-sm font-bold text-crm-soft tabular-nums">{cards.length}</span>
              </header>
              <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2 md:max-h-[calc(100dvh-20rem)] md:overflow-y-auto">
                {cards.map((lead) => (
                  <li
                    key={lead.id}
                    draggable={!moving.has(lead.id)}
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
                      'shrink-0 cursor-grab rounded-lg border border-crm-line bg-crm-panel transition-[border-color,opacity] duration-150 hover:border-crm-control active:cursor-grabbing',
                      (dragging === lead.id || moving.has(lead.id)) && 'opacity-50',
                    )}
                  >
                    <button type="button" onClick={() => onSelect(lead.id)} className="block w-full cursor-pointer rounded-t-lg px-3 pt-3 pb-2 text-left">
                      <span className="flex items-center gap-1.5 text-sm font-bold">
                        <span className="truncate">{fullName(lead)}</span>
                        {lead.desk.priority === 'urgent' ? (
                          <span title="Urgent" className="shrink-0 text-crm-bad">
                            <Flag className="size-3.5 fill-current" aria-hidden />
                            <span className="sr-only">Urgent</span>
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-crm-soft">{tripName(lead)}</span>
                      {lead.desk.followUpOn ? (
                        <span className="mt-2 block text-[13px]">
                          <Due lead={lead} today={today} />
                        </span>
                      ) : null}
                    </button>
                    <div className="flex items-center justify-between gap-2 border-t border-crm-line px-3 py-1">
                      <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-crm-faint">
                        {lead.desk.owner ? <Avatar name={lead.desk.owner} size="sm" /> : null}
                        <span className="truncate">{lead.desk.owner ?? 'Unassigned'}</span>
                      </span>
                      <select
                        aria-label={`Move ${fullName(lead)} to stage`}
                        value={lead.status}
                        disabled={moving.has(lead.id)}
                        onChange={(event) => {
                          if (isStage(event.target.value)) onMove(lead.id, event.target.value)
                        }}
                        className="min-h-11 shrink-0 cursor-pointer rounded-md bg-transparent text-right text-[13px] font-semibold text-crm-soft hover:text-crm-ink sm:min-h-8"
                      >
                        {STAGES.map((item) => (
                          <option key={item.id}>{item.id}</option>
                        ))}
                      </select>
                    </div>
                  </li>
                ))}
                {cards.length === 0 ? <li className="m-auto py-6 text-[13px] text-crm-faint">Nothing here</li> : null}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
