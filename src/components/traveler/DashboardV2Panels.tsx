import { AlertTriangle, CheckCircle2, Circle, Plus, Send, ShieldCheck, Trash2, Users } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { JourneyMessage, TravelerTrip } from '../../../shared/journey'
import {
  saveTravelerCompanions,
  sendTravelerTripMessage,
  TravelerSignedOut,
  type CustomerDocument,
  type SavedCompanion,
  type TravelerProfile,
} from '../../lib/travelerClient'
import { navigate } from '../../lib/navigate'
import { passportExpiryStatus } from '../../lib/passport'

const panel = 'rounded-[1.75rem] bg-white shadow-[0_16px_40px_rgba(11,20,38,0.06)] ring-1 ring-primary/[0.05]'
const field =
  'mt-1.5 min-h-11 w-full rounded-xl border border-primary/12 bg-background px-3.5 text-sm text-primary transition-colors focus:border-navy focus:outline-none'
const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-45'
const quiet =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary/12 bg-white px-4 text-sm font-semibold text-primary transition-colors hover:border-primary/35 disabled:opacity-45'

function formatStamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(date)
}

export function TravelersRosterTab({
  initialCompanions,
  onSaved,
  onError,
}: {
  initialCompanions: SavedCompanion[]
  onSaved: (message: string) => void
  onError: (message: string | null) => void
}) {
  const [list, setList] = useState<SavedCompanion[]>(initialCompanions)
  const [saving, setSaving] = useState(false)

  function addCompanion() {
    setList((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: '',
        relation: '',
        email: '',
        phone: '',
        dob: '',
        meal: '',
        nationality: 'Indian',
        passportExpiry: '',
        passportLast4: '',
      },
    ])
  }

  function patch(id: string, change: Partial<SavedCompanion>) {
    setList((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)))
  }

  function remove(id: string) {
    setList((current) => current.filter((item) => item.id !== id))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    onError(null)
    try {
      const cleaned = list.filter((item) => item.name.trim().length > 0)
      const next = await saveTravelerCompanions(cleaned)
      setList(next.companions)
      onSaved('Saved co-travelers updated.')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Could not save co-travelers.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className={`${panel} p-6 sm:p-8`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-sand text-accent-dark">
            <Users className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-3xl text-primary">Saved travelers & passports</h2>
            <p className="mt-1 max-w-prose text-sm text-secondary">
              Store family or frequent co-travelers for faster trip planning and automatic 6-month passport expiry reminders.
            </p>
            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted">
              <ShieldCheck className="size-3.5 text-navy" aria-hidden />
              For your privacy, we only save passport expiry date and optional last 4 digits — never full passport numbers.
            </p>
          </div>
        </div>
        <button type="button" onClick={addCompanion} disabled={list.length >= 20} className={quiet}>
          <Plus className="size-4" aria-hidden />
          Add traveler
        </button>
      </div>

      <form onSubmit={(event) => void onSubmit(event)} className="mt-7 grid gap-4">
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-primary/15 bg-background/60 p-8 text-center">
            <p className="text-sm text-secondary">No saved travelers yet. Add family members or friends you travel with often.</p>
          </div>
        ) : (
          <ul className="grid gap-4">
            {list.map((person, index) => {
              const expiry = passportExpiryStatus(person.passportExpiry)
              return (
                <li key={person.id} className="rounded-2xl border border-primary/[0.08] bg-background/40 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-[0.14em] text-accent-dark uppercase">
                      Traveler {index + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      {expiry.state === 'expired' || expiry.state === 'soon' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-xs font-semibold text-accent-dark">
                          <AlertTriangle className="size-3.5" aria-hidden />
                          {expiry.label}
                        </span>
                      ) : expiry.state === 'ok' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1 text-xs font-semibold text-navy">
                          <CheckCircle2 className="size-3.5" aria-hidden />
                          {expiry.label}
                        </span>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Remove traveler ${index + 1}`}
                        onClick={() => remove(person.id)}
                        className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-white hover:text-accent-dark"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label className="text-xs font-semibold text-primary">
                      Full name
                      <input
                        required
                        maxLength={80}
                        value={person.name}
                        onChange={(event) => patch(person.id, { name: event.target.value })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary">
                      Relation
                      <input
                        maxLength={40}
                        placeholder="e.g. Self, Spouse, Child"
                        value={person.relation}
                        onChange={(event) => patch(person.id, { relation: event.target.value })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary">
                      Meal preference
                      <input
                        maxLength={80}
                        placeholder="e.g. Veg, Jain, Non-veg"
                        value={person.meal}
                        onChange={(event) => patch(person.id, { meal: event.target.value })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary">
                      Date of birth
                      <input
                        type="date"
                        value={person.dob}
                        onChange={(event) => patch(person.id, { dob: event.target.value })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary">
                      Passport expiry date
                      <input
                        type="date"
                        value={person.passportExpiry}
                        onChange={(event) => patch(person.id, { passportExpiry: event.target.value })}
                        className={field}
                      />
                    </label>
                    <label className="text-xs font-semibold text-primary">
                      Passport last 4 (optional)
                      <input
                        maxLength={4}
                        placeholder="e.g. 4821"
                        value={person.passportLast4}
                        onChange={(event) =>
                          patch(person.id, { passportLast4: event.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4) })
                        }
                        className={field}
                      />
                    </label>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className={cta}>
            {saving ? 'Saving…' : 'Save travelers'}
          </button>
        </div>
      </form>
    </section>
  )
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
    <section className={`${panel} p-7`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Pre-departure checklist</p>
          <h3 className="mt-1 font-display text-3xl text-primary">Trip readiness</h3>
        </div>
        <span className="rounded-full bg-sand px-3.5 py-1 text-xs font-semibold text-accent-dark tabular-nums">
          {doneCount} / {checks.length} ready
        </span>
      </div>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {checks.map((item) => (
          <li key={item.label} className="flex items-start gap-2.5 text-sm">
            {item.done ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden />
            ) : item.warn ? (
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-dark" aria-hidden />
            ) : (
              <Circle className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            )}
            <span className={item.done ? 'text-primary' : item.warn ? 'font-semibold text-accent-dark' : 'text-secondary'}>
              {item.label}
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
    <section className={`${panel} p-7`}>
      <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Advisor messages</p>
      <h3 className="mt-1 font-display text-3xl text-primary">Notes with your desk</h3>
      {messages.length === 0 ? (
        <p className="mt-4 text-sm text-secondary">Have a question about hotels, transfers, or timings? Write a note directly to your JourneyCook advisor.</p>
      ) : (
        <ul className="mt-5 grid gap-3">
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
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className={`${field} py-3`}
        />
        <div className="flex justify-end">
          <button type="submit" disabled={sending || !draft.trim()} className={cta}>
            <Send className="size-4" aria-hidden />
            {sending ? 'Sending…' : 'Send message'}
          </button>
        </div>
      </form>
    </section>
  )
}
