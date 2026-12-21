import { CheckCircle2, Pencil, UserPlus, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { TravelerTrip } from '../../../../shared/journey'
import { accountTravelers, type CustomerDocument, type SavedCompanion, type TravelerProfile } from '../../../../shared/travelerAccount'
import { navigate } from '../../../lib/navigate'
import { travelReadiness } from '../../../lib/travelReady'
import { setTripTravelers, TravelerSignedOut } from '../../../lib/travelerClient'
import { cta, eyebrow, panel, quiet, StatusPill, textLink } from './ui'

/** Who is on this trip: one lead traveler and the people coming along, picked from the saved travelers. */
export function TripTravelers({
  trip,
  email,
  profile,
  companions,
  documents,
  locked,
  onUpdated,
  onError,
}: {
  trip: TravelerTrip
  email: string
  profile: TravelerProfile | null
  companions: SavedCompanion[]
  documents: CustomerDocument[]
  /** True once the trip is over. */
  locked: boolean
  onUpdated: (trip: TravelerTrip, message: string) => void
  onError: (message: string) => void
}) {
  const roster = useMemo(
    () => (profile ? accountTravelers({ email, profile, companions }) : []),
    [email, profile, companions],
  )
  const onTrip = (ref: string | null) => (ref ? trip.party.some((member) => member.ref === ref) : false)
  const startPicked = () => {
    const linked = roster.filter((person) => onTrip(person.ref)).map((person) => person.ref)
    return linked.length > 0 ? linked : ['self']
  }
  const startLead = () => trip.party.find((member) => member.role === 'organizer' && member.ref)?.ref ?? 'self'

  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState<string[]>(startPicked)
  const [lead, setLead] = useState<string>(startLead)
  const [busy, setBusy] = useState(false)

  function open() {
    setPicked(startPicked())
    setLead(startLead())
    setEditing(true)
  }

  function toggle(ref: string) {
    const next = picked.includes(ref) ? picked.filter((item) => item !== ref) : [...picked, ref]
    setPicked(next)
    if (!next.includes(lead)) setLead(next[0] ?? 'self')
  }

  async function save() {
    if (picked.length === 0) return onError('Choose at least one traveler.')
    setBusy(true)
    try {
      const updated = await setTripTravelers(trip.id, picked, picked.includes(lead) ? lead : picked[0]!)
      setEditing(false)
      onUpdated(updated, 'Travelers saved. Your advisor has been told.')
    } catch (reason) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'The travelers did not save.')
    } finally {
      setBusy(false)
    }
  }

  const readinessOf = (ref: string | null) => {
    const person = ref ? roster.find((item) => item.ref === ref) : null
    return person ? travelReadiness(person.passport, documents, person.ref) : null
  }

  return (
    <section id="travelers" aria-labelledby="trip-travelers-title" className={`${panel} scroll-mt-36 p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={eyebrow}>Who's travelling</p>
          <h2 id="trip-travelers-title" className="mt-1 font-display text-2xl text-primary">
            {trip.party.length === 1 ? '1 traveler' : `${trip.party.length} travelers`}
          </h2>
        </div>
        {!editing && !locked && roster.length > 0 ? (
          <button type="button" onClick={open} className={quiet}>
            <Pencil className="size-4" aria-hidden />
            Change
          </button>
        ) : null}
      </div>

      {editing ? (
        <div className="mt-4">
          <fieldset>
            <legend className="text-sm text-secondary">Tick everyone coming, and choose the lead traveler.</legend>
            <ul className="mt-3 grid gap-2">
              {roster.map((person) => {
                const checked = picked.includes(person.ref)
                const readiness = travelReadiness(person.passport, documents, person.ref)
                return (
                  <li key={person.ref} className={`rounded-2xl p-3 ring-1 transition-colors ${checked ? 'bg-sand/50 ring-accent/30' : 'bg-white ring-primary/10'}`}>
                    <label className="flex cursor-pointer items-start gap-3">
                      <input type="checkbox" checked={checked} onChange={() => toggle(person.ref)} className="mt-1 size-4 accent-[#2B3990]" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-primary">
                          {person.name}
                          {person.ref === 'self' ? ' (you)' : ''}
                        </span>
                        <span className="block text-xs text-secondary">{person.relation || 'Saved traveler'}</span>
                        <span className={`mt-1 block text-xs ${readiness.ready ? 'text-[#1C6B3A]' : 'text-accent-dark'}`}>
                          {readiness.ready ? 'Passport and documents ready' : `Missing: ${readiness.missing.slice(0, 2).join(', ')}${readiness.missing.length > 2 ? '…' : ''}`}
                        </span>
                      </span>
                    </label>
                    {checked ? (
                      <label className="mt-2 ml-7 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-primary">
                        <input type="radio" name={`lead-${trip.id}`} checked={lead === person.ref} onChange={() => setLead(person.ref)} className="size-4 accent-[#2B3990]" />
                        Lead traveler
                      </label>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </fieldset>
          <p className="mt-3 text-xs text-secondary">
            Someone missing?{' '}
            <button type="button" onClick={() => navigate('/dashboard?tab=travelers')} className={textLink}>
              Add them on Travelers
            </button>{' '}
            first. Travelers with an email saved can also see this trip on their own dashboard.
          </p>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className={quiet}>
              Cancel
            </button>
            <button type="button" onClick={() => void save()} disabled={busy || picked.length === 0} className={cta}>
              {busy ? 'Saving…' : 'Save travelers'}
            </button>
          </div>
        </div>
      ) : trip.party.length === 0 ? (
        <div className="mt-4 rounded-2xl bg-background/70 p-4 text-sm text-secondary">
          <Users className="mb-2 size-5 text-accent-dark" aria-hidden />
          No travelers on this trip yet.
          {!locked && roster.length > 0 ? (
            <button type="button" onClick={open} className={`${cta} mt-3 w-full justify-center`}>
              <UserPlus className="size-4" aria-hidden />
              Choose who's travelling
            </button>
          ) : null}
        </div>
      ) : (
        <ul className="mt-4 grid gap-2">
          {trip.party.map((member, index) => {
            const readiness = readinessOf(member.ref)
            return (
              <li key={`${member.name}-${index}`} className="flex items-start gap-3 rounded-2xl bg-background/70 p-3">
                <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-white">
                  {member.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((part) => part[0]?.toUpperCase() ?? '')
                    .join('')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-primary">{member.name}</span>
                    {member.role === 'organizer' ? <StatusPill tone="ok">Lead</StatusPill> : null}
                  </span>
                  {readiness ? (
                    readiness.ready ? (
                      <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#1C6B3A]">
                        <CheckCircle2 className="size-3.5" aria-hidden />
                        Ready to travel
                      </span>
                    ) : (
                      <span className="mt-0.5 block text-xs text-accent-dark">Missing: {readiness.missing.slice(0, 2).join(', ')}{readiness.missing.length > 2 ? '…' : ''}</span>
                    )
                  ) : (
                    <span className="mt-0.5 block text-xs text-secondary">Added by your advisor</span>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
