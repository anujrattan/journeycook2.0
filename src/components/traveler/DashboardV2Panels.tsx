import { AlertTriangle, CheckCircle2, Circle, Send } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { JourneyMessage, TravelerTrip } from '../../../shared/journey'
import {
  sendTravelerTripMessage,
  TravelerSignedOut,
  type CustomerDocument,
  type SavedCompanion,
  type TravelerProfile,
} from '../../lib/travelerClient'
import { navigate } from '../../lib/navigate'
import { passportExpiryStatus } from '../../lib/passport'

import { cta, eyebrow, field, panel, ProgressBar } from './dashboard/ui'

function formatStamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(date)
}

export function TripChecklistPanel({
  trip,
  profile,
  companions,
  vaultDocs = [],
}: {
  trip: TravelerTrip
  profile: TravelerProfile | null
  companions: SavedCompanion[]
  vaultDocs?: CustomerDocument[]
}) {
  const hasFlight = trip.documents.some((doc) => doc.kind === 'flight' || doc.kind === 'ticket')
  const hasHotel = trip.documents.some((doc) => doc.kind === 'hotel' || doc.kind === 'voucher')
  const hasPassport =
    vaultDocs.some((doc) => doc.kind === 'passport_front') &&
    vaultDocs.some((doc) => doc.kind === 'passport_back')
  const hasGovId = vaultDocs.some((doc) => doc.kind === 'national_id')
  const hasVisa = trip.documents.some((doc) => doc.kind === 'visa') || vaultDocs.some((doc) => doc.kind === 'visa')
  const hasInsurance =
    trip.documents.some((doc) => doc.kind === 'insurance') || vaultDocs.some((doc) => doc.kind === 'insurance')
  const balanceDone = trip.total !== null && trip.balance !== null && trip.balance <= 0
  const emergencyDone = Boolean(profile?.emergencyName && profile?.emergencyPhone)
  const passportsFlagged = companions.filter((c) => {
    const status = passportExpiryStatus(c.passportExpiry).state
    return status === 'expired' || status === 'soon'
  }).length
  const passportsOk =
    hasPassport || (companions.length > 0 && passportsFlagged === 0 && companions.some((c) => Boolean(c.passportExpiry)))

  const checks = [
    { label: 'Itinerary approved', done: !['preparing', 'awaiting_approval', 'changes_requested'].includes(trip.phase) },
    { label: 'Quote approved', done: trip.quote?.status === 'accepted' },
    { label: 'Dates confirmed', done: Boolean(trip.start) },
    { label: 'Full balance settled', done: balanceDone },
    { label: 'Flight ticket uploaded', done: hasFlight },
    { label: 'Hotel voucher uploaded', done: hasHotel },
    { label: 'Government ID saved in vault', done: hasGovId },
    { label: 'Visa document ready', done: hasVisa },
    { label: 'Travel insurance uploaded', done: hasInsurance },
    { label: 'Emergency contact saved in Profile', done: emergencyDone },
    {
      label: passportsFlagged > 0 ? `Passport alert: ${passportsFlagged} expiring within 6 months` : 'Passports uploaded / checked',
      done: passportsOk,
      warn: passportsFlagged > 0,
    },
  ]

  const doneCount = checks.filter((item) => item.done).length

  return (
    <section aria-labelledby={`ready-${trip.id}`} className={`${panel} p-5 sm:p-6`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className={eyebrow}>Pre-departure checklist</p>
          <h3 id={`ready-${trip.id}`} className="mt-1 font-display text-2xl text-primary">Trip readiness</h3>
        </div>
        <span className="text-xs font-semibold text-secondary tabular-nums">
          {doneCount}/{checks.length} ready
        </span>
      </div>
      <div className="mt-4">
        <ProgressBar value={(doneCount / checks.length) * 100} label={`${doneCount} of ${checks.length} checks ready`} />
      </div>
      <ul className="mt-5 grid gap-3">
        {checks.map((item) => (
          <li key={item.label} className="flex items-start gap-2.5 text-sm">
            {item.done ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden />
            ) : item.warn ? (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-primary/25" aria-hidden />
            )}
            <span className={item.done ? 'text-primary' : item.warn ? 'font-semibold text-accent-dark' : 'text-secondary'}>
              {item.label}
              <span className="sr-only">{item.done ? ' (done)' : item.warn ? ' (needs attention)' : ' (to do)'}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function TripMessagesPanel({
  tripId,
  messages,
  onUpdated,
  onError,
}: {
  tripId: string
  messages: JourneyMessage[]
  onUpdated: (trip: TravelerTrip) => void
  onError: (message: string | null) => void
}) {
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages.length])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (!draft.trim()) return
    setSending(true)
    onError(null)
    try {
      const updated = await sendTravelerTripMessage(tripId, draft.trim())
      onUpdated(updated)
      setDraft('')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Your message could not be sent.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section aria-labelledby={`msgs-${tripId}`} className={`${panel} p-5 sm:p-7`}>
      <p className={eyebrow}>Advisor messages</p>
      <h3 id={`msgs-${tripId}`} className="mt-1 font-display text-3xl text-primary">Notes with your desk</h3>
      {messages.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-background/70 p-4 text-sm leading-relaxed text-secondary">
          Have a question about hotels, transfers or timings? Write to your JourneyCook advisor here. Replies also arrive by email.
        </p>
      ) : (
        <ul ref={listRef} className="mt-5 grid max-h-[28rem] gap-3 overflow-y-auto overscroll-contain pr-1" aria-label="Conversation">
          {messages.map((msg) => (
            <li
              key={msg.id}
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                msg.sender === 'traveler'
                  ? 'ml-auto bg-ink text-white'
                  : 'mr-auto bg-sand/70 text-primary'
              }`}
            >
              <p className={`text-[11px] font-semibold ${msg.sender === 'traveler' ? 'text-white/70' : 'text-accent-dark'}`}>
                {msg.senderName} · {formatStamp(msg.at)}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{msg.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(event) => void onSubmit(event)} className="mt-5 grid gap-3">
        <textarea
          rows={2}
          maxLength={2000}
          placeholder="Write a message to your advisor…"
          aria-label="Message to your advisor"
          aria-describedby={`msg-hint-${tripId}`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
          className={`${field} py-3`}
        />
        <div className="flex items-center justify-between gap-3">
          <p id={`msg-hint-${tripId}`} className="hidden text-xs text-secondary sm:block">
            Press Ctrl or ⌘ + Enter to send.
          </p>
          <button type="submit" disabled={sending || !draft.trim()} className={cta}>
            <Send className="size-4" aria-hidden />
            {sending ? 'Sending…' : 'Send message'}
          </button>
        </div>
      </form>
    </section>
  )
}
