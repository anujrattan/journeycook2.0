/** What one team member has on their plate, worked out from the records an admin already has loaded. */

import { isEnquiryStage, ownedBy, replyClock, type CrmLead, type Touch } from '../../shared/crm'
import type { DeskRules } from '../../shared/settings'
import { formatDay, isClosed, isDepartingSoon, isDue } from './crmFormat'

type Person = { name: string; email: string }

export type Deed = { at: string; text: string; lead: CrmLead }

export type Work = {
  /** Open records assigned to them, the most recently touched first. */
  open: CrmLead[]
  enquiries: number
  bookings: number
  /** Open records that need something from them now, the longest waiting first. */
  attention: { lead: CrmLead; reasons: string[] }[]
  replies: number
  followUps: number
  departing: CrmLead[]
  /** What they did, newest first. */
  deeds: Deed[]
  lastActive: string | null
}

export function workOf(leads: CrmLead[], person: Person, rules: DeskRules, today: string): Work {
  return workFor(leads.filter((lead) => ownedBy(lead.desk, person)), deedsOf(leads, person), rules, today)
}

/** The records nobody has taken yet. */
export function unassignedWork(leads: CrmLead[], rules: DeskRules, today: string): Work {
  return workFor(leads.filter((lead) => !lead.desk.owner), [], rules, today)
}

function workFor(mine: CrmLead[], deeds: Deed[], rules: DeskRules, today: string): Work {
  const open = mine.filter((lead) => !lead.archivedAt && !isClosed(lead.status)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const late = (lead: CrmLead) => replyClock(lead, rules) !== null
  const waiting = (lead: CrmLead) => (lead.inbox?.unread ?? 0) > 0
  const since = (lead: CrmLead) => (late(lead) ? lead.createdAt : waiting(lead) ? lead.inbox!.lastAt : (lead.desk.followUpOn ?? lead.updatedAt))
  const attention = open
    .flatMap((lead) => {
      const reasons = [
        ...(late(lead) ? ['First reply due'] : []),
        ...(waiting(lead) ? ['Message to answer'] : []),
        ...(isDue(lead, today) ? [lead.desk.followUpOn! < today ? 'Follow-up overdue' : 'Follow-up today'] : []),
      ]
      return reasons.length > 0 ? [{ lead, reasons }] : []
    })
    .sort((a, b) => since(a.lead).localeCompare(since(b.lead)))
  const enquiries = open.filter((lead) => isEnquiryStage(lead.status)).length
  return {
    open,
    enquiries,
    bookings: open.length - enquiries,
    attention,
    replies: open.filter((lead) => late(lead) || waiting(lead)).length,
    followUps: open.filter((lead) => isDue(lead, today)).length,
    departing: open.filter((lead) => isDepartingSoon(lead, today)).sort((a, b) => a.booking!.start!.localeCompare(b.booking!.start!)),
    deeds,
    lastActive: deeds[0]?.at ?? null,
  }
}

function deedsOf(leads: CrmLead[], { name, email }: Person): Deed[] {
  // Older history has no login on it, but some of its lines end with a name.
  const theirs = (touch: Touch) => (touch.byEmail ? touch.byEmail.toLowerCase() === email.toLowerCase() : Boolean(touch.note?.endsWith(` by ${name}`)))
  return leads
    .flatMap((lead) => lead.desk.touches.flatMap((touch, at, all) => (theirs(touch) ? [{ at: touch.at, text: describeTouch(touch, all[at - 1]), lead }] : [])))
    .sort((a, b) => b.at.localeCompare(a.at))
}

/** One line of history in words. A save keeps the whole state, so the change is found by comparing it with the one before. */
export function describeTouch(touch: Touch, before: Touch | undefined): string {
  const changes = before
    ? [
        ...(touch.status !== before.status ? [`Moved to ${touch.status}`] : []),
        ...(touch.owner !== before.owner ? [touch.owner ? `Assigned to ${touch.owner}` : 'Unassigned'] : []),
        ...(touch.followUpOn !== before.followUpOn ? [touch.followUpOn ? `Follow-up set for ${formatDay(touch.followUpOn)}` : 'Follow-up cleared'] : []),
        ...(touch.priority !== before.priority ? [`Priority set to ${touch.priority}`] : []),
      ]
    : []
  const note = touch.note && touch.by ? touch.note.replace(new RegExp(` by ${touch.by.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') : touch.note
  return [...changes, ...(note ? [note] : [])].join(' · ') || 'Saved with no changes'
}
