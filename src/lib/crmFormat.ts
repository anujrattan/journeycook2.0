import { brand, type CrmHue } from '../config/brand'
import { CLOSED_STAGES, isEnquiryStage, leadCode, leadType, type CrmLead } from '../../shared/crm'

const { locale, timeZone, currency, dialCode } = brand.region

export type Tone = 'accent' | 'neutral' | 'ok' | 'warn' | 'bad'

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

/** Today in the agency's time zone, as YYYY-MM-DD. */
export function todayYmd(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export function shiftYmd(ymd: string, days: number): string {
  const date = new Date(`${ymd}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export function formatStamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone }).format(date)
}

export function formatDay(ymd: string, withYear = false): string {
  const date = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ymd
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: withYear ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(date)
}

export function formatToday(): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(new Date())
}

export function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone }).format(new Date()))
  if (hour < 12) return 'Good morning'
  return hour < 17 ? 'Good afternoon' : 'Good evening'
}

/** "Just now", "3 h ago", then a date. */
export function ago(iso: string): string {
  const minutes = Math.floor((Date.now() - Date.parse(iso)) / 60_000)
  if (Number.isNaN(minutes)) return '—'
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`
  const days = Math.floor(minutes / 1440)
  if (days < 7) return days === 1 ? 'Yesterday' : `${days} days ago`
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(new Date(iso))
}

/** The gap between now and a moment, either way: "20 min", "3 h", "2 days". */
export function lateness(iso: string): string {
  const minutes = Math.max(1, Math.round(Math.abs(Date.now() - Date.parse(iso)) / 60_000))
  if (minutes < 60) return `${minutes} min`
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`
  return `${Math.round(minutes / 1440)} days`
}

/** A follow-up date the way people say it, with a colour for how pressing it is. */
export function dueLabel(ymd: string, today: string): { text: string; tone: Tone } {
  const gap = daysBetween(today, ymd)
  if (gap < 0) return { text: gap === -1 ? '1 day overdue' : `${-gap} days overdue`, tone: 'bad' }
  if (gap === 0) return { text: 'Today', tone: 'warn' }
  if (gap === 1) return { text: 'Tomorrow', tone: 'neutral' }
  return { text: formatDay(ymd), tone: 'neutral' }
}

export function money(amount: number | null): string | null {
  if (amount === null) return null
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

export const currencySymbol =
  new Intl.NumberFormat(locale, { style: 'currency', currency }).formatToParts(0).find((part) => part.type === 'currency')?.value ?? currency

export function fullName(lead: CrmLead): string {
  return `${lead.firstName} ${lead.lastName}`.trim() || 'Unnamed customer'
}

export function tripName(lead: CrmLead): string {
  return lead.booking?.title ?? lead.trip.title ?? lead.trip.ask ?? 'General enquiry'
}

export function initials(value: string): string {
  const parts = value.split(/[\s@.]+/).filter(Boolean)
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts[1]![0]}` : value.slice(0, 2)
  return letters.toUpperCase()
}

const HUES: CrmHue[] = ['coral', 'mango', 'leaf', 'lagoon', 'orchid', 'violet']

/** The nth bright hue, starting over after the last. */
export function hueAt(index: number): CrmHue {
  return HUES[index % HUES.length]!
}

/** Older records hold the assignee's login email. Show the name the team page has, so one person is not listed twice. */
export function nameOwners(leads: CrmLead[], team: { email: string; name: string }[]): CrmLead[] {
  return leads.map((lead) => {
    const key = (lead.desk.ownerEmail ?? lead.desk.owner)?.trim().toLowerCase()
    const person = key ? team.find((item) => item.email.toLowerCase() === key) : undefined
    return !person || person.name === lead.desk.owner ? lead : { ...lead, desk: { ...lead.desk, owner: person.name } }
  })
}

/** The same person always gets the same colour. */
export function hueOf(value: string): CrmHue {
  let sum = 0
  for (const letter of value.trim().toLowerCase()) sum = (sum * 33 + letter.charCodeAt(0)) % 1009
  return hueAt(sum)
}

/** Ad links carry these short codes. Anything else is shown as it was written. */
const MEDIUMS: Record<string, string> = { cpc: 'paid ad', ppc: 'paid ad', paid: 'paid ad', ad: 'paid ad', paidsearch: 'paid ad', paid_social: 'paid ad', organic: 'search', social: 'post' }

/** Where the enquiry came from, in plain words. */
export function sourceLabel(lead: CrmLead): string {
  const origin = lead.origin
  if (!lead.fromWebsite) return origin?.source ?? 'Added by the team, source not chosen'
  if (!origin) return 'Website, source not recorded'
  if (origin.source) {
    const name = origin.source.charAt(0).toUpperCase() + origin.source.slice(1)
    return origin.medium ? `${name} (${MEDIUMS[origin.medium.toLowerCase()] ?? origin.medium})` : name
  }
  return origin.referrer ? origin.referrer : 'Came directly'
}

export function whatsappHref(phone: string, text?: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10) digits = `${dialCode}${digits}`
  if (digits.length < 11 || digits.length > 15) return null
  if (text && text.trim()) {
    return `https://wa.me/${digits}?text=${encodeURIComponent(text.trim())}`
  }
  return `https://wa.me/${digits}`
}

export function isClosed(status: string): boolean {
  return (CLOSED_STAGES as readonly string[]).includes(status)
}

/** A follow-up that is due today or already late, on work that is still open. */
export function isDue(lead: CrmLead, today: string): boolean {
  return Boolean(lead.desk.followUpOn && lead.desk.followUpOn <= today && !isClosed(lead.status))
}

/** Trip threads whose newest message is from the traveler, so the desk owes a reply. */
export function awaitsReply(lead: CrmLead): boolean {
  return lead.inbox?.lastSender === 'traveler'
}

/** Traveler messages the desk has not read or answered. */
export function unreadMessages(leads: CrmLead[]): number {
  return leads.reduce((sum, lead) => sum + (lead.inbox?.unread ?? 0), 0)
}

/** Shared unread definition used by CrmShell, Dashboard, and Enquiries filters. */
export function isUnread(lead: CrmLead): boolean {
  return isEnquiryStage(lead.status) && !lead.desk.openedAt
}

/** Open trips with a departure date in the next 30 days. */
export function isDepartingSoon(lead: CrmLead, today: string): boolean {
  if (isClosed(lead.status)) return false
  const start = lead.booking?.start
  return Boolean(start && start >= today && start <= shiftYmd(today, 30))
}

/** When they travel and how many. */
export function tripMeta(lead: CrmLead): string {
  const when = lead.booking?.start ? formatDay(lead.booking.start, true) : lead.trip.month
  const party = lead.trip.party ? (/^\d+$/.test(lead.trip.party) ? `${lead.trip.party} traveling` : /^\d+( to \d+|\+)$/.test(lead.trip.party) ? `${lead.trip.party} people` : lead.trip.party) : null
  return [when, party].filter(Boolean).join(' · ') || 'No dates yet'
}

export function matchesSearch(lead: CrmLead, needle: string): boolean {
  if (!needle) return true
  return [
    fullName(lead),
    leadCode(lead),
    lead.email,
    lead.phone,
    lead.company,
    lead.message,
    lead.notes,
    lead.trip.title,
    lead.trip.destination,
    lead.trip.offer,
    lead.trip.groupType,
    lead.trip.ask,
    lead.booking?.title,
    lead.desk.owner,
    lead.status,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(needle)
}

export function matchesType(lead: CrmLead, type: string): boolean {
  return !type || leadType(lead) === type
}

export function matchesOwner(lead: CrmLead, owner: string): boolean {
  if (!owner) return true
  if (owner === UNASSIGNED) return !lead.desk.owner
  return lead.desk.owner === owner
}

export const UNASSIGNED = '-'
