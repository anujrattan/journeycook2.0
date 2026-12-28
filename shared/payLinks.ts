/** Payment links made at Razorpay: one ask for one amount on one trip. Shared by the server, the CRM and the dashboard. */

import { paidTotal } from './finance'
import type { JourneyPayment } from './journey'

export type PayLink = {
  id: string
  leadId: string
  invoiceId: string | null
  /** Our own reference, such as PAY-7K2M9Q. */
  code: string
  /** The Razorpay page the customer opens. */
  url: string
  amount: number
  purpose: string
  dueDate: string | null
  /** Whether it can still be paid. */
  status: 'open' | 'cancelled' | 'expired'
  sentAt: string | null
  createdBy: string | null
  createdAt: string
}

export type PayLinkRow = {
  id: string
  lead_id: string
  invoice_id: string | null
  code: string
  gateway_link_id: string
  url: string
  amount: number
  purpose: string
  due_date: string | null
  status: PayLink['status']
  sent_at: string | null
  created_by: string | null
  created_at: string
}

export function toPayLink(row: PayLinkRow): PayLink {
  return {
    id: row.id,
    leadId: row.lead_id,
    invoiceId: row.invoice_id,
    code: row.code,
    url: row.url,
    amount: row.amount,
    purpose: row.purpose,
    dueDate: row.due_date,
    status: row.status,
    sentAt: row.sent_at,
    createdBy: row.created_by,
    createdAt: row.created_at,
  }
}

/** What has come in on a link. Refunds are kept apart from links, so they never reopen one. */
export function linkReceived(link: Pick<PayLink, 'id'>, payments: Pick<JourneyPayment, 'linkId' | 'amount' | 'refund'>[]): number {
  return paidTotal(payments.filter((payment) => payment.linkId === link.id && !payment.refund))
}

export type PayLinkState = 'open' | 'overdue' | 'paid' | 'part' | 'cancelled' | 'expired'

/** "part" is a closed link that less money came in on, some way other than Razorpay. */
export function linkState(link: PayLink, received: number, today: string): PayLinkState {
  if (received >= link.amount) return 'paid'
  if (received > 0) return 'part'
  if (link.status !== 'open') return link.status
  return link.dueDate && link.dueDate < today ? 'overdue' : 'open'
}

/** What a link still asks for. A link takes one full payment, so any money on it closes it. */
export function linkLeft(link: Pick<PayLink, 'status' | 'amount'>, received: number): number {
  return link.status === 'open' && received === 0 ? link.amount : 0
}

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'

/** A reference that is easy to read out, with no letters that look alike. */
export function newLinkCode(): string {
  let code = ''
  while (code.length < 6) {
    // Bytes past the last whole run of letters would make the first ones more likely.
    for (const byte of crypto.getRandomValues(new Uint8Array(12))) if (byte < 248 && code.length < 6) code += LETTERS[byte % LETTERS.length]
  }
  return `PAY-${code}`
}
