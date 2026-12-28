import { AlarmClock, Bell, CheckCheck, CircleCheck, CircleX, MessageSquareText, RefreshCw, RotateCcw, UsersRound, Wallet, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { replyClock, type CrmLead } from '../../../shared/crm'
import type { ActivityEvent, EventKind } from '../../../shared/events'
import type { DeskRules } from '../../../shared/settings'
import type { CrmHue } from '../../config/brand'
import { ago, cx, formatStamp, fullName, tripName } from '../../lib/crmFormat'
import type { Activity } from '../../lib/recordClient'
import { ReplyBadge } from './LeadsView'
import { Avatar, Button, EmptyState, IconButton, Notice, PageHead, Panel, PanelHead, Segmented, Skeleton } from './ui'

const LOOK: Record<EventKind, { icon: LucideIcon; hue: CrmHue }> = {
  plan_approved: { icon: CircleCheck, hue: 'leaf' },
  plan_changes: { icon: RotateCcw, hue: 'mango' },
  quote_accepted: { icon: CircleCheck, hue: 'leaf' },
  quote_declined: { icon: CircleX, hue: 'coral' },
  message: { icon: MessageSquareText, hue: 'orchid' },
  travelers: { icon: UsersRound, hue: 'lagoon' },
  payment_reported: { icon: Wallet, hue: 'mango' },
  payment_received: { icon: Wallet, hue: 'leaf' },
  payment_refunded: { icon: Wallet, hue: 'coral' },
}

export type ActivityScope = 'mine' | 'all'

export function ActivityDesk({
  activity,
  late,
  rules,
  admin,
  scope,
  error,
  loading,
  onScope,
  onReload,
  onRead,
  onOpenTrip,
  onOpenLead,
  onPayments,
}: {
  activity: Activity | null
  /** Website enquiries close to or past the reply time that this person should answer. */
  late: CrmLead[]
  rules: DeskRules
  admin: boolean
  scope: ActivityScope
  error: string | null
  loading: boolean
  onScope: (scope: ActivityScope) => void
  onReload: () => void
  onRead: (ids: string[]) => void
  onOpenTrip: (id: string) => void
  onOpenLead: (id: string) => void
  onPayments: () => void
}) {
  const [limit, setLimit] = useState(40)
  const events = activity?.events ?? []
  const unread = events.filter((event) => !event.read)
  const waiting = activity?.paymentsWaiting ?? 0

  function openEvent(event: ActivityEvent) {
    if (!event.read) onRead([event.id])
    if (event.kind === 'payment_reported') onPayments()
    else onOpenTrip(event.leadId)
  }

  return (
    <>
      <PageHead page="activity" title="Activity">
        {admin ? (
          <Segmented
            label="Whose trips"
            value={scope}
            onChange={onScope}
            options={[
              { id: 'mine', label: 'Mine' },
              { id: 'all', label: 'Everyone' },
            ]}
          />
        ) : null}
        <IconButton label="Refresh" onClick={onReload} disabled={loading} className="bg-crm-panel shadow-crm-card">
          <RefreshCw className={cx('size-4', loading && 'animate-spin')} aria-hidden />
        </IconButton>
        {unread.length > 0 ? (
          <Button onClick={() => onRead(unread.map((event) => event.id))}>
            <CheckCheck className="size-4" aria-hidden />
            Mark all read
          </Button>
        ) : null}
      </PageHead>

      <div className="crm-stagger mt-6 grid grid-cols-[minmax(0,1fr)] gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}

        {late.length > 0 || waiting > 0 ? (
          <Panel>
            <PanelHead title="Needs you now" count={late.length + (waiting > 0 ? 1 : 0)} />
            <ul className="px-2 pb-2">
              {waiting > 0 ? (
                <li>
                  <button type="button" onClick={onPayments} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-200 hover:bg-crm-sunken">
                    <Dot icon={Wallet} hue="mango" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{waiting === 1 ? 'A payment is waiting to be confirmed' : `${waiting} payments are waiting to be confirmed`}</span>
                      <span className="block text-[13px] text-crm-faint">Check your bank or UPI app, then confirm in Finance.</span>
                    </span>
                  </button>
                </li>
              ) : null}
              {late.map((lead) => (
                <li key={lead.id}>
                  <button type="button" onClick={() => onOpenLead(lead.id)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-200 hover:bg-crm-sunken">
                    <Dot icon={AlarmClock} hue={replyClock(lead, rules)?.state === 'late' ? 'coral' : 'mango'} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{fullName(lead)} is waiting for a first reply</span>
                      <span className="block truncate text-[13px] text-crm-faint">
                        {tripName(lead)} · {lead.desk.owner ?? 'Unassigned'}
                      </span>
                    </span>
                    <ReplyBadge lead={lead} rules={rules} />
                  </button>
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}

        {activity === null ? (
          error ? null : (
            <div role="status" aria-label="Loading activity">
              <Skeleton className="h-72" />
            </div>
          )
        ) : (
          <Panel className="overflow-hidden">
            {events.length === 0 ? (
              <EmptyState
                icon={<Bell aria-hidden />}
                title="Nothing new yet"
                body={scope === 'all' ? 'Approvals, messages and changes from customers show here.' : 'When a customer approves, asks for changes or writes on a trip assigned to you, it shows here.'}
              />
            ) : (
              <>
                <PanelHead title="From customers" hint="The last 60 days" count={unread.length > 0 ? unread.length : undefined} />
                <ul className="px-2 pb-2">
                  {events.slice(0, limit).map((event) => (
                    <li key={event.id}>
                      <button
                        type="button"
                        onClick={() => openEvent(event)}
                        className="flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-200 hover:bg-crm-sunken"
                      >
                        <Dot icon={(LOOK[event.kind] ?? LOOK.message).icon} hue={(LOOK[event.kind] ?? LOOK.message).hue} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className={cx('flex min-w-0 items-center gap-2 text-sm', event.read ? 'font-medium' : 'font-semibold')}>
                              {event.read ? null : (
                                <span className="size-2 shrink-0 rounded-full bg-crm-accent">
                                  <span className="sr-only">New</span>
                                </span>
                              )}
                              <span className="truncate">
                                {event.title} · {event.customer}
                              </span>
                            </span>
                            <time dateTime={event.at} title={formatStamp(event.at)} className="shrink-0 text-[13px] text-crm-faint">
                              {ago(event.at)}
                            </time>
                          </span>
                          {event.detail ? <span className="mt-0.5 line-clamp-2 text-sm text-crm-soft">{event.detail}</span> : null}
                          <span className="mt-1 flex items-center gap-1.5 text-[13px] text-crm-faint">
                            <span className="truncate">{event.trip}</span>
                            {scope === 'all' ? (
                              <>
                                {event.owner ? <Avatar name={event.owner} size="sm" /> : null}
                                <span className="truncate">{event.owner ?? 'Unassigned'}</span>
                              </>
                            ) : null}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {events.length > limit ? (
                  <div className="px-5 pb-5">
                    <Button onClick={() => setLimit(limit + 40)}>Show more</Button>
                  </div>
                ) : null}
              </>
            )}
          </Panel>
        )}
      </div>
    </>
  )
}

function Dot({ icon: Icon, hue }: { icon: LucideIcon; hue: CrmHue }) {
  return (
    <span data-hue={hue} className="crm-tint inline-flex size-9 shrink-0 items-center justify-center rounded-xl" aria-hidden>
      <Icon className="size-4" />
    </span>
  )
}
