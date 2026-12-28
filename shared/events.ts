/** The Activity feed: what customers did, shown to whoever the trip is assigned to. */

import { CLIENT_ID } from './crm'
import { insert, type Service } from './db'

export const EVENT_KINDS = {
  plan_approved: 'Itinerary approved',
  plan_changes: 'Changes asked for',
  quote_accepted: 'Quote accepted',
  quote_declined: 'Quote changes asked for',
  message: 'New message',
  travelers: 'Travelers updated',
  payment_reported: 'Payment to confirm',
  payment_received: 'Payment received',
  payment_refunded: 'Refund at the gateway',
} as const
export type EventKind = keyof typeof EVENT_KINDS

/** Only admins see money. */
const MONEY: readonly EventKind[] = ['payment_reported', 'payment_received', 'payment_refunded']

export type ActivityEvent = {
  id: string
  leadId: string
  kind: EventKind
  title: string
  detail: string | null
  actor: string | null
  at: string
  read: boolean
  customer: string
  trip: string
  owner: string | null
  adminOnly: boolean
}

export type EventRow = {
  id: string
  lead_id: string
  kind: string
  title: string
  detail: string | null
  actor: string | null
  admin_only: boolean
  created_at: string
}

/** Never throws. A missed entry must not undo what the customer just did. */
export async function recordEvent(db: Service, event: { leadId: string; kind: EventKind; detail?: string | null; actor?: string | null }): Promise<void> {
  await insert(
    db,
    'crm_events',
    {
      client_id: CLIENT_ID,
      lead_id: event.leadId,
      kind: event.kind,
      title: EVENT_KINDS[event.kind],
      detail: event.detail?.trim().slice(0, 500) || null,
      actor: event.actor?.slice(0, 180) || null,
      admin_only: MONEY.includes(event.kind),
    },
    {},
    'return=minimal',
  ).catch(() => undefined)
}
