import { useEffect, useState, type FormEvent } from 'react'
import { DOCUMENT_KINDS, type TravelerTrip } from '../../../shared/journey'
import { Link } from '../portal/Link'
import { navigate } from '../../lib/navigate'
import { longDate, rupees } from '../../lib/tripFormat'
import { actOnTrip, loadTrips, openTripLink, requestTripLink, travelerSession, travelerSignOut, TravelerSignedOut } from '../../lib/travelerClient'
import { dayPhotos } from '../../lib/tripLook'
import { DayPlan } from './DayPlan'

const panel = 'rounded-[1.75rem] bg-white shadow-[0_16px_40px_rgba(11,20,38,0.07)] ring-1 ring-primary/[0.05]'
const field =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-background px-4 text-base text-primary transition-colors focus:border-navy/50 focus:outline-none'
const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40'
const quiet = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-semibold text-navy'

export function TripsPage({ token }: { token: string }) {
  const [email, setEmail] = useState<string | null>(null)
  const [trips, setTrips] = useState<TravelerTrip[] | null>(null)
  const [selected, setSelected] = useState('')
  const [address, setAddress] = useState('')
  const [note, setNote] = useState('')
  const [asking, setAsking] = useState<'itinerary' | 'quote' | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let gone = false
    const start = async () => {
      try {
        if (token) {
          const signed = await openTripLink(token)
          if (gone) return
          setEmail(signed)
          navigate('/trips', { replace: true })
        } else {
          const signed = await travelerSession()
          if (gone) return
          setEmail(signed)
        }
      } catch (reason: unknown) {
        if (gone) return
        setError(reason instanceof Error ? reason.message : 'That link has expired. Ask for another.')
        setEmail(null)
      } finally {
        if (!gone) setReady(true)
      }
    }
    void start()
    return () => {
      gone = true
    }
  }, [token])

  useEffect(() => {
    if (!email) return
    let gone = false
    loadTrips()
      .then((list) => {
        if (gone) return
        setTrips(list)
        setSelected((current) => current || list[0]?.id || '')
      })
      .catch((reason: unknown) => {
        if (gone) return
        if (reason instanceof TravelerSignedOut) {
          setEmail(null)
          setTrips(null)
          return
        }
        setError(reason instanceof Error ? reason.message : 'Your trips could not be loaded.')
      })
    return () => {
      gone = true
    }
  }, [email])

  async function sendLink(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      setSent(await requestTripLink(address))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The link could not be sent.')
    } finally {
      setPending(false)
    }
  }

  async function act(action: string, detail?: string) {
    const trip = trips?.find((item) => item.id === selected)
    if (!trip) return
    setPending(true)
    setError(null)
    try {
      const updated = await actOnTrip(trip.id, action, detail)
      setTrips((current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)))
      setAsking(null)
      setNote('')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) {
        setEmail(null)
        setTrips(null)
        return
      }
      setError(reason instanceof Error ? reason.message : 'That did not save.')
    } finally {
      setPending(false)
    }
  }

  const trip = trips?.find((item) => item.id === selected) ?? null
  const price = rupees(trip?.quote?.amount ?? null)

  return (
    <div className="min-h-screen bg-background">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-4 focus:py-3">
        Skip to content
      </a>
      <header className="border-b border-primary/10">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5">
          <Link href="/" className="font-display text-2xl text-primary">
            JourneyCook
          </Link>
          {email ? (
            <button
              type="button"
              className="text-sm font-semibold text-navy"
              onClick={() => {
                void travelerSignOut().finally(() => {
                  setEmail(null)
                  setTrips(null)
                  setSent(null)
                })
              }}
            >
              Sign out
            </button>
          ) : null}
        </div>
      </header>
      <main id="content" className="mx-auto max-w-3xl px-5 py-12">
        {!ready ? <p className="text-sm text-secondary">Opening your trips…</p> : null}
        {ready && !email ? (
          <div className="max-w-lg">
            <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Your trips</p>
            <h1 className="mt-3 font-display text-5xl leading-none text-primary">The plan, when it is ready.</h1>
            <p className="mt-4 text-sm leading-relaxed text-secondary">Use the email you gave the desk. We send a link. It is not a password.</p>
            {sent ? (
              <p className="mt-6 text-sm leading-relaxed text-primary">{sent}</p>
            ) : (
              <form className="mt-8" onSubmit={(event) => void sendLink(event)}>
                <label className="text-sm font-semibold text-primary" htmlFor="trip-email">
                  Email
                </label>
                <input id="trip-email" type="email" autoComplete="email" required value={address} onChange={(event) => setAddress(event.target.value)} className={field} />
                <button type="submit" disabled={pending} className={`${cta} mt-4`}>
                  {pending ? 'Sending…' : 'Email me a link'}
                </button>
              </form>
            )}
            {error ? <p className="mt-4 text-sm text-danger">{error}</p> : null}
          </div>
        ) : null}
        {email && !trips ? <p className="text-sm text-secondary">Opening your trips…</p> : null}
        {email && trips && trips.length === 0 ? (
          <div>
            <h1 className="font-display text-5xl leading-none text-primary">No trip on this email yet.</h1>
            <p className="mt-4 text-sm leading-relaxed text-secondary">When the desk opens one, it will be here.</p>
          </div>
        ) : null}
        {trip ? (
          <article className="grid gap-8">
            <header>
              <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Your trip</p>
              <h1 className="mt-3 font-display text-5xl leading-none text-primary">{trip.title}</h1>
              <p className="mt-4 max-w-prose text-sm leading-relaxed text-secondary">
                {trip.destination ? `${trip.destination}. ` : ''}
                {trip.statusLabel}.
              </p>
              {trip.start ? (
                <p className="mt-2 text-sm text-primary">
                  {longDate(trip.start)}
                  {trip.end ? ` to ${longDate(trip.end)}` : ''}
                </p>
              ) : null}
              {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
            </header>
            {trips && trips.length > 1 ? (
              <label className="text-sm font-semibold text-primary" htmlFor="which-trip">
                Trip
                <select id="which-trip" value={selected} onChange={(event) => setSelected(event.target.value)} className={field}>
                  {trips.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {trip.phase === 'preparing' ? (
              <section className={`${panel} p-7`}>
                <h2 className="font-display text-4xl text-primary">The desk is writing the days.</h2>
                <p className="mt-3 text-sm leading-relaxed text-secondary">You will get an email when there is something to approve. The days stay off this page until then.</p>
              </section>
            ) : (
              <section className={`${panel} p-7`}>
                <h2 className="font-display text-4xl text-primary">{trip.phase === 'final' ? 'The itinerary' : 'The proposed itinerary'}</h2>
                <div className="mt-8">
                  <DayPlan days={trip.days} photos={dayPhotos(trip)} />
                </div>
                {trip.phase === 'awaiting_approval' ? (
                  <div className="mt-8">
                    {asking === 'itinerary' ? (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          void act('request_changes', note)
                        }}
                      >
                        <label className="text-sm font-semibold text-primary" htmlFor="change-note">
                          What should change
                        </label>
                        <textarea id="change-note" required rows={3} value={note} onChange={(event) => setNote(event.target.value)} className={field} />
                        <div className="mt-3 flex gap-3">
                          <button type="submit" disabled={pending} className={cta}>
                            Send the note
                          </button>
                          <button type="button" className={quiet} onClick={() => setAsking(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        <button type="button" disabled={pending} className={cta} onClick={() => void act('approve')}>
                          Approve the itinerary
                        </button>
                        <button type="button" className={quiet} onClick={() => setAsking('itinerary')}>
                          Ask for a change
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
                {trip.phase === 'changes_requested' ? <p className="mt-6 text-sm leading-relaxed text-secondary">The desk has your note and is revising the days.</p> : null}
              </section>
            )}
            {trip.quote && trip.phase !== 'preparing' && trip.phase !== 'awaiting_approval' && trip.phase !== 'changes_requested' ? (
              <section className={`${panel} p-7`}>
                <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Quote</p>
                <h2 className="mt-3 font-display text-4xl text-primary">{price ?? trip.quote.title}</h2>
                {price && trip.quote.title ? <p className="mt-3 text-sm text-primary">{trip.quote.title}</p> : null}
                {trip.quote.summary ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">{trip.quote.summary}</p> : null}
                {trip.quote.includes ? <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">{trip.quote.includes}</p> : null}
                {trip.quote.validUntil ? <p className="mt-3 text-sm text-secondary">Valid until {longDate(trip.quote.validUntil)}.</p> : null}
                {trip.quote.responseNote ? <p className="mt-3 text-sm text-primary">You asked: {trip.quote.responseNote}</p> : null}
                {trip.phase === 'quote_ready' ? (
                  <div className="mt-6">
                    {asking === 'quote' ? (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          void act('decline_quote', note)
                        }}
                      >
                        <label className="text-sm font-semibold text-primary" htmlFor="quote-note">
                          What should change
                        </label>
                        <textarea id="quote-note" required rows={3} value={note} onChange={(event) => setNote(event.target.value)} className={field} />
                        <div className="mt-3 flex gap-3">
                          <button type="submit" disabled={pending} className={cta}>
                            Send the note
                          </button>
                          <button type="button" className={quiet} onClick={() => setAsking(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex flex-wrap gap-3">
                        <button type="button" disabled={pending} className={cta} onClick={() => void act('accept_quote')}>
                          Approve the quote
                        </button>
                        <button type="button" className={quiet} onClick={() => setAsking('quote')}>
                          Send it back
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
              </section>
            ) : null}
            {trip.documents.length > 0 ? <Documents tripId={trip.id} documents={trip.documents} /> : null}
          </article>
        ) : null}
      </main>
    </div>
  )
}

function Documents({ tripId, documents }: { tripId: string; documents: TravelerTrip['documents'] }) {
  const visas = documents.filter((document) => document.kind === 'visa')
  const vouchers = documents.filter((document) => document.kind !== 'visa')
  return (
    <>
      {vouchers.length > 0 ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Documents</p>
          <h2 className="mt-3 font-display text-4xl text-primary">Ready to download.</h2>
          <FileList tripId={tripId} documents={vouchers} />
        </section>
      ) : null}
      {visas.length > 0 ? (
        <section className={`${panel} p-7`}>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Visa</p>
          <h2 className="mt-3 font-display text-4xl text-primary">The paper visa.</h2>
          <FileList tripId={tripId} documents={visas} />
        </section>
      ) : null}
    </>
  )
}

function FileList({ tripId, documents }: { tripId: string; documents: TravelerTrip['documents'] }) {
  return (
    <ul className="mt-6 grid gap-3">
      {documents.map((document) => (
        <li key={document.id} className="flex flex-wrap items-baseline justify-between gap-2">
          <a className="text-sm font-semibold text-navy" href={`/api/traveler/file?lead=${tripId}&doc=${document.id}`}>
            {document.name}
          </a>
          <span className="text-sm text-secondary">{DOCUMENT_KINDS.find((item) => item.id === document.kind)?.label ?? document.kind}</span>
        </li>
      ))}
    </ul>
  )
}
