import { CheckCircle2, Eye, EyeOff, FileText, Pencil, Plus, ShieldCheck, Trash2, UserRound, Users } from 'lucide-react'
import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { CUSTOMER_DOC_KINDS, GENDERS, readPassport, type CustomerDocument, type Gender, type PassportDetails } from '../../../../shared/travelerAccount'
import { navigate } from '../../../lib/navigate'
import { passportExpiryStatus } from '../../../lib/passport'
import { maskPassport, travelReadiness } from '../../../lib/travelReady'
import { saveTravelerCompanions, saveTravelerProfile, TravelerSignedOut, type SavedCompanion, type TravelerProfile } from '../../../lib/travelerClient'
import { cta, eyebrow, field, PageHead, panel, quiet, StatusPill, textLink } from './ui'

type Draft = PassportDetails & { name: string; relation: string; email: string; phone: string; meal: string }

const NEW_ID = 'new'
const SHOWN_DOCS = ['passport_front', 'passport_back', 'visa', 'photo'] as const

function draftOf(person: SavedCompanion | null): Draft {
  return {
    name: person?.name ?? '',
    relation: person?.relation ?? '',
    email: person?.email ?? '',
    phone: person?.phone ?? '',
    meal: person?.meal ?? '',
    ...readPassport(person ?? { nationality: 'Indian' }),
  }
}

function toCompanion(id: string, draft: Draft): SavedCompanion {
  return { id, ...draft, passportLast4: draft.passportNumber.slice(-4) }
}

/** The lead traveler (the account holder) and everyone who comes along, each with their passport and documents. */
export function TravelersTab({
  knownAs,
  profile,
  companions,
  documents,
  onSaved,
  onError,
}: {
  /** Their name on a trip, for someone who has not filled in a profile. */
  knownAs: string
  profile: TravelerProfile | null
  companions: SavedCompanion[]
  documents: CustomerDocument[]
  onSaved: (message: string) => void
  onError: (message: string | null) => void
}) {
  const [editing, setEditing] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const selfName = profile?.name || [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || knownAs

  async function guard(key: string, work: () => Promise<unknown>, done: string) {
    setBusy(key)
    onError(null)
    try {
      await work()
      setEditing(null)
      setConfirmRemove(null)
      onSaved(done)
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard%3Ftab%3Dtravelers', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Your travelers did not save.')
    } finally {
      setBusy(null)
    }
  }

  const saveSelf = (draft: Draft) => {
    const passport: PassportDetails = readPassport(draft)
    return guard('self', () => saveTravelerProfile({ passport }), 'Your passport details are saved.')
  }

  const saveCompanion = (id: string, draft: Draft) => {
    const next = id === NEW_ID ? [...companions, toCompanion(crypto.randomUUID(), draft)] : companions.map((item) => (item.id === id ? toCompanion(id, draft) : item))
    return guard(id, () => saveTravelerCompanions(next), `${draft.name.trim()} is saved.`)
  }

  const removeCompanion = (person: SavedCompanion) =>
    guard(person.id, () => saveTravelerCompanions(companions.filter((item) => item.id !== person.id)), `${person.name} was removed.`)

  return (
    <div>
      <PageHead
        eyebrow="Who travels"
        title="Travelers"
        description={
          <>
            You are the lead traveler. Add the people who come along once, with their passport and documents, then pick them for any booking.
            <span className="mt-2 flex items-center gap-1.5 text-xs text-secondary">
              <ShieldCheck className="size-3.5 shrink-0 text-navy" aria-hidden />
              Passport details are visible only to you and your JourneyCook advisor, and are shown masked here.
            </span>
          </>
        }
        actions={
          <button type="button" onClick={() => setEditing(NEW_ID)} disabled={companions.length >= 20 || editing === NEW_ID} className={quiet}>
            <Plus className="size-4" aria-hidden />
            Add a traveler
          </button>
        }
      />

      <section aria-labelledby="lead-title">
        <h2 id="lead-title" className={eyebrow}>
          Lead traveler
        </h2>
        <div className="mt-3">
          <TravelerCard
            holderId="self"
            title={selfName ? `${selfName} (you)` : 'You'}
            subtitle={profile?.email ?? ''}
            passport={profile?.passport ?? readPassport({})}
            documents={documents}
            editing={editing === 'self'}
            busy={busy === 'self'}
            onEdit={() => setEditing('self')}
          >
            <TravelerForm
              self
              initial={{ ...draftOf(null), name: selfName, email: profile?.email ?? '', phone: profile?.phone ?? '', meal: profile?.meal ?? '', ...(profile?.passport ?? readPassport({})) }}
              busy={busy === 'self'}
              onCancel={() => setEditing(null)}
              onSubmit={saveSelf}
            />
          </TravelerCard>
        </div>
      </section>

      <section aria-labelledby="companions-title" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="companions-title" className={eyebrow}>
            Accompanying travelers · {companions.length}
          </h2>
        </div>
        <div className="mt-3 grid gap-4">
          {editing === NEW_ID ? (
            <section className={`${panel} p-5 sm:p-6`} aria-label="New traveler">
              <p className="font-display text-2xl text-primary">New traveler</p>
              <p className="mt-1 text-sm text-secondary">Use the name exactly as it is printed on their passport.</p>
              <div className="mt-5">
                <TravelerForm initial={draftOf(null)} busy={busy === NEW_ID} onCancel={() => setEditing(null)} onSubmit={(draft) => saveCompanion(NEW_ID, draft)} />
              </div>
            </section>
          ) : null}

          {companions.length === 0 && editing !== NEW_ID ? (
            <div className={`${panel} p-8 text-center`}>
              <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-sand text-accent-dark">
                <Users className="size-5" aria-hidden />
              </span>
              <p className="mt-4 font-display text-2xl text-primary">No one added yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-secondary">
                Add your spouse, children, parents or friends with their passport details. Next time, you just tick who is coming.
              </p>
              <button type="button" onClick={() => setEditing(NEW_ID)} className={`${cta} mt-5`}>
                <Plus className="size-4" aria-hidden />
                Add your first traveler
              </button>
            </div>
          ) : null}

          {companions.map((person) => (
            <TravelerCard
              key={person.id}
              holderId={person.id}
              title={person.name}
              subtitle={[person.relation, person.email].filter(Boolean).join(' · ')}
              passport={readPassport(person)}
              documents={documents}
              editing={editing === person.id}
              busy={busy === person.id}
              onEdit={() => setEditing(person.id)}
              remove={
                confirmRemove === person.id ? (
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-secondary">Remove {person.name}?</span>
                    <button type="button" onClick={() => void removeCompanion(person)} disabled={busy !== null} className={`${quiet} text-accent-dark!`}>
                      Yes, remove
                    </button>
                    <button type="button" onClick={() => setConfirmRemove(null)} className={quiet}>
                      Keep
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Remove ${person.name}`}
                    onClick={() => setConfirmRemove(person.id)}
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background hover:text-accent-dark"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                )
              }
            >
              <TravelerForm initial={draftOf(person)} busy={busy === person.id} onCancel={() => setEditing(null)} onSubmit={(draft) => saveCompanion(person.id, draft)} />
            </TravelerCard>
          ))}
        </div>
      </section>
    </div>
  )
}

function TravelerCard({
  holderId,
  title,
  subtitle,
  passport,
  documents,
  editing,
  busy,
  onEdit,
  remove,
  children,
}: {
  holderId: string
  title: string
  subtitle: string
  passport: PassportDetails
  documents: CustomerDocument[]
  editing: boolean
  busy: boolean
  onEdit: () => void
  remove?: ReactNode
  children: ReactNode
}) {
  const [reveal, setReveal] = useState(false)
  const readiness = travelReadiness(passport, documents, holderId)
  const expiry = passportExpiryStatus(passport.passportExpiry)
  const own = documents.filter((doc) => (doc.holderId || 'self') === holderId)
  const initials = title
    .split(/\s+/)
    .filter((part) => /^[a-z]/i.test(part))
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

  return (
    <article className={`${panel} p-5 sm:p-6`} aria-label={title}>
      <div className="flex flex-wrap items-start gap-4">
        <span aria-hidden className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-ink font-display text-lg text-white">
          {initials || <UserRound className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-2xl leading-tight text-primary">{title}</h3>
          {subtitle ? <p className="truncate text-sm text-secondary">{subtitle}</p> : null}
          <div className="mt-2">
            {readiness.ready ? (
              <StatusPill tone="live">
                <CheckCircle2 className="size-3.5" aria-hidden />
                Ready for international travel
              </StatusPill>
            ) : (
              <StatusPill tone="attention">{readiness.missing.length === 1 ? '1 thing to add' : `${readiness.missing.length} things to add`}</StatusPill>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          {editing ? null : (
            <button type="button" onClick={onEdit} disabled={busy} aria-label={`Edit ${title}'s details`} className={`${quiet} min-w-11 px-3! sm:px-4!`}>
              <Pencil className="size-4" aria-hidden />
              <span className="hidden sm:inline">Edit details</span>
            </button>
          )}
          {remove}
        </div>
      </div>

      {editing ? (
        <div className="mt-6 border-t border-primary/[0.08] pt-6">{children}</div>
      ) : (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-primary/[0.08] pt-5 text-sm sm:grid-cols-4">
            <Fact label="Passport">
              {passport.passportNumber ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="font-mono tracking-wide">{reveal ? passport.passportNumber : maskPassport(passport.passportNumber)}</span>
                  <button
                    type="button"
                    onClick={() => setReveal((value) => !value)}
                    aria-label={reveal ? 'Hide passport number' : 'Show passport number'}
                    className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-background"
                  >
                    {reveal ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </span>
              ) : null}
            </Fact>
            <Fact label="Expires">
              {passport.passportExpiry ? (
                <span className={expiry.state === 'ok' ? '' : 'font-semibold text-accent-dark'}>
                  {formatDate(passport.passportExpiry)}
                  {expiry.state !== 'ok' ? ` · ${expiry.label}` : ''}
                </span>
              ) : null}
            </Fact>
            <Fact label="Date of birth">{passport.dob ? formatDate(passport.dob) : null}</Fact>
            <Fact label="Nationality">{passport.nationality || null}</Fact>
          </dl>

          <div className="mt-5 rounded-2xl bg-background/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-primary">Documents</p>
              <button type="button" onClick={() => navigate(`/dashboard?tab=documents&holder=${encodeURIComponent(holderId)}`)} className={textLink}>
                Upload or view
              </button>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {SHOWN_DOCS.map((kind) => {
                const has = own.some((doc) => doc.kind === kind)
                const label = CUSTOMER_DOC_KINDS.find((item) => item.id === kind)?.label ?? kind
                return (
                  <li key={kind}>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${has ? 'bg-[#E6F6EC] text-[#1C6B3A]' : 'bg-white text-secondary ring-1 ring-primary/10'}`}
                    >
                      {has ? <CheckCircle2 className="size-3.5" aria-hidden /> : <FileText className="size-3.5" aria-hidden />}
                      {label}
                      <span className="sr-only">{has ? ', uploaded' : ', not uploaded'}</span>
                    </span>
                  </li>
                )
              })}
              {own.length > 0 ? <li className="self-center text-xs text-secondary">{own.length} in the vault</li> : null}
            </ul>
          </div>

          {!readiness.ready ? (
            <p className="mt-4 text-sm text-secondary">
              <span className="font-semibold text-primary">Needed for international trips: </span>
              {readiness.missing.join(', ')}.
            </p>
          ) : null}
        </>
      )}
    </article>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-secondary">{label}</dt>
      <dd className="mt-0.5 truncate font-semibold text-primary">{children ?? <span className="font-normal text-secondary">Not added</span>}</dd>
    </div>
  )
}

function TravelerForm({
  initial,
  self = false,
  busy,
  onCancel,
  onSubmit,
}: {
  initial: Draft
  self?: boolean
  busy: boolean
  onCancel: () => void
  onSubmit: (draft: Draft) => void
}) {
  const [draft, setDraft] = useState<Draft>(initial)
  const [problem, setProblem] = useState<string | null>(null)
  const id = useId()
  const set = (patch: Partial<Draft>) => setDraft((current) => ({ ...current, ...patch }))
  const today = new Date().toISOString().slice(0, 10)

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!self && !draft.name.trim()) return setProblem('Add their name as it appears on the passport.')
    if (draft.passportIssueDate && draft.passportIssueDate > today) return setProblem('The passport issue date cannot be in the future.')
    if (draft.passportIssueDate && draft.passportExpiry && draft.passportExpiry <= draft.passportIssueDate)
      return setProblem('The expiry date must be after the issue date.')
    if (draft.dob && draft.dob > today) return setProblem('The date of birth cannot be in the future.')
    setProblem(null)
    onSubmit(draft)
  }

  return (
    <form onSubmit={submit} className="grid gap-6" noValidate>
      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <legend className="mb-3 text-sm font-semibold text-primary">About them</legend>
        {self ? (
          <p className="text-sm text-secondary sm:col-span-2 lg:col-span-3">
            Your name, phone and meal preference come from your{' '}
            <button type="button" onClick={() => navigate('/dashboard?tab=profile')} className={textLink}>
              profile
            </button>
            .
          </p>
        ) : (
          <>
            <Labeled id={`${id}-name`} label="Full name (as on passport)">
              <input id={`${id}-name`} required maxLength={80} value={draft.name} onChange={(event) => set({ name: event.target.value })} className={field} autoComplete="off" />
            </Labeled>
            <Labeled id={`${id}-relation`} label="Relation to you">
              <input id={`${id}-relation`} maxLength={40} list="relation-options" placeholder="e.g. Spouse, Child, Parent" value={draft.relation} onChange={(event) => set({ relation: event.target.value })} className={field} />
            </Labeled>
          </>
        )}
        <Labeled id={`${id}-gender`} label="Gender">
          <select id={`${id}-gender`} value={draft.gender} onChange={(event) => set({ gender: event.target.value as Gender })} className={field}>
            <option value="">Select</option>
            {GENDERS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Labeled>
        <Labeled id={`${id}-dob`} label="Date of birth">
          <input id={`${id}-dob`} type="date" max={today} value={draft.dob} onChange={(event) => set({ dob: event.target.value })} className={field} />
        </Labeled>
        <Labeled id={`${id}-nationality`} label="Nationality">
          <input id={`${id}-nationality`} maxLength={60} list="nationality-options" value={draft.nationality} onChange={(event) => set({ nationality: event.target.value })} className={field} />
        </Labeled>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="mb-3 text-sm font-semibold text-primary">Passport</legend>
        <Labeled id={`${id}-number`} label="Passport number" hint="Letters and numbers only.">
          <input
            id={`${id}-number`}
            maxLength={20}
            autoComplete="off"
            spellCheck={false}
            value={draft.passportNumber}
            onChange={(event) => set({ passportNumber: event.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() })}
            className={`${field} font-mono tracking-wide`}
          />
        </Labeled>
        <Labeled id={`${id}-place`} label="Place of issue">
          <input id={`${id}-place`} maxLength={80} placeholder="e.g. Chandigarh" value={draft.passportIssuePlace} onChange={(event) => set({ passportIssuePlace: event.target.value })} className={field} />
        </Labeled>
        <Labeled id={`${id}-issued`} label="Date of issue">
          <input id={`${id}-issued`} type="date" max={today} value={draft.passportIssueDate} onChange={(event) => set({ passportIssueDate: event.target.value })} className={field} />
        </Labeled>
        <Labeled id={`${id}-expiry`} label="Date of expiry" hint="Most countries need 6 months' validity.">
          <input id={`${id}-expiry`} type="date" value={draft.passportExpiry} onChange={(event) => set({ passportExpiry: event.target.value })} className={field} />
        </Labeled>
      </fieldset>

      {self ? null : (
        <fieldset className="grid gap-3 sm:grid-cols-3">
          <legend className="mb-3 text-sm font-semibold text-primary">Contact and preferences</legend>
          <Labeled id={`${id}-email`} label="Email (optional)" hint="With an email, they can also see the trips they are on.">
            <input id={`${id}-email`} type="email" maxLength={180} value={draft.email} onChange={(event) => set({ email: event.target.value })} className={field} />
          </Labeled>
          <Labeled id={`${id}-phone`} label="Mobile (optional)">
            <input id={`${id}-phone`} type="tel" maxLength={40} value={draft.phone} onChange={(event) => set({ phone: event.target.value })} className={field} />
          </Labeled>
          <Labeled id={`${id}-meal`} label="Meal preference">
            <input id={`${id}-meal`} maxLength={80} list="meal-options" placeholder="e.g. Vegetarian" value={draft.meal} onChange={(event) => set({ meal: event.target.value })} className={field} />
          </Labeled>
        </fieldset>
      )}

      <datalist id="relation-options">
        {['Spouse', 'Child', 'Parent', 'Sibling', 'Friend', 'Colleague'].map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="nationality-options">
        {['Indian', 'American', 'British', 'Canadian', 'Australian', 'Emirati', 'Singaporean'].map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      {problem ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
          {problem}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className={quiet}>
          Cancel
        </button>
        <button type="submit" disabled={busy} className={cta}>
          {busy ? 'Saving…' : 'Save details'}
        </button>
      </div>
    </form>
  )
}

function Labeled({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-xs font-semibold text-primary">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-secondary">{hint}</p> : null}
    </div>
  )
}

function formatDate(ymd: string): string {
  const date = new Date(`${ymd}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return ymd
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date)
}
