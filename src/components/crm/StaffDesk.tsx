import { useEffect, useRef, useState, type FormEvent } from 'react'
import { DeskMustChangePassword, DeskSignedOut, type DeskRole } from '../../lib/crmClient'
import { createStaff, fetchStaff, updateStaff, type DeskPerson } from '../../lib/staffClient'

const fieldClass =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-background px-4 text-base text-primary focus:border-navy/50 focus:outline-none'

const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40'

const quiet =
  'inline-flex min-h-10 cursor-pointer items-center justify-center rounded-full px-4 text-sm font-semibold text-navy hover:bg-background disabled:cursor-not-allowed disabled:opacity-40'

function roleLabel(role: DeskRole): string {
  return role === 'admin' ? 'Admin' : 'Desk'
}

function statusLabel(person: DeskPerson): string {
  if (person.disabled) return 'Disabled'
  if (person.mustChangePassword) return 'Needs a new password'
  return 'Active'
}

export function StaffDesk({ email, onLocked }: { email: string; onLocked: (kind: 'signed-out' | 'password') => void }) {
  const [people, setPeople] = useState<DeskPerson[] | null>(null)
  const [starterPassword, setStarterPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [designation, setDesignation] = useState('')
  const [role, setRole] = useState<DeskRole>('desk')
  const [confirm, setConfirm] = useState<{ id: string; label: string; run: () => Promise<string> } | null>(null)
  const [copied, setCopied] = useState(false)
  const onLockedRef = useRef(onLocked)
  onLockedRef.current = onLocked

  useEffect(() => {
    let cancelled = false
    fetchStaff()
      .then((result) => {
        if (cancelled) return
        setPeople(result.people)
        setStarterPassword(result.starterPassword)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof DeskSignedOut) {
          onLockedRef.current('signed-out')
          return
        }
        if (reason instanceof DeskMustChangePassword) {
          onLockedRef.current('password')
          return
        }
        setError(reason instanceof Error ? reason.message : 'The desk could not load logins.')
      })
    return () => {
      cancelled = true
    }
  }, [])

  function lockIfNeeded(reason: unknown): boolean {
    if (reason instanceof DeskSignedOut) {
      onLockedRef.current('signed-out')
      return true
    }
    if (reason instanceof DeskMustChangePassword) {
      onLockedRef.current('password')
      return true
    }
    return false
  }

  async function onCreate(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      const person = await createStaff({ firstName, lastName, email: loginEmail, designation, role })
      setPeople((current) => (current ? [person, ...current.filter((item) => item.id !== person.id)] : [person]))
      setFirstName('')
      setLastName('')
      setLoginEmail('')
      setDesignation('')
      setRole('desk')
      setNotice(`${person.name} can sign in as ${person.email}. They use the starter password once, then choose their own.`)
    } catch (reason: unknown) {
      if (!lockIfNeeded(reason)) setError(reason instanceof Error ? reason.message : 'The login could not be created.')
    } finally {
      setPending(false)
    }
  }

  async function apply(run: () => Promise<string>) {
    setPending(true)
    setError(null)
    setNotice(null)
    try {
      setNotice(await run())
      setConfirm(null)
    } catch (reason: unknown) {
      if (!lockIfNeeded(reason)) setError(reason instanceof Error ? reason.message : 'The login did not update.')
    } finally {
      setPending(false)
    }
  }

  async function copyStarter() {
    try {
      await navigator.clipboard.writeText(starterPassword)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="mt-8 grid gap-8">
      <section className="rounded-[1.75rem] bg-white p-6 shadow-[0_16px_40px_rgba(11,20,38,0.07)] ring-1 ring-primary/[0.05] sm:p-8">
        <h2 className="font-display text-4xl text-primary">Add a login</h2>
        <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">
          Enter the person, their work email, and what they do. They all start with the same password, then replace it
          the first time they sign in. Until they do, anyone who knows that password can open their login, so tell them
          to sign in soon.
        </p>
        {starterPassword ? (
          <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-primary">
            <span>
              Starter password: <span className="font-semibold">{starterPassword}</span>
            </span>
            <button type="button" className={quiet} onClick={() => void copyStarter()}>
              {copied ? 'Copied' : 'Copy'}
            </button>
          </p>
        ) : null}
        <form onSubmit={onCreate} autoComplete="off" className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="text-sm text-secondary" htmlFor="staff-first">
            First name
            <input id="staff-first" value={firstName} maxLength={40} required onChange={(event) => setFirstName(event.target.value)} className={fieldClass} />
          </label>
          <label className="text-sm text-secondary" htmlFor="staff-last">
            Last name
            <input id="staff-last" value={lastName} maxLength={40} required onChange={(event) => setLastName(event.target.value)} className={fieldClass} />
          </label>
          <label className="text-sm text-secondary" htmlFor="staff-email">
            Email
            <input
              id="staff-email"
              type="email"
              autoComplete="off"
              value={loginEmail}
              maxLength={200}
              required
              onChange={(event) => setLoginEmail(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-secondary" htmlFor="staff-designation">
            Designation
            <input
              id="staff-designation"
              value={designation}
              maxLength={80}
              required
              onChange={(event) => setDesignation(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-secondary sm:col-span-2" htmlFor="staff-role">
            Role
            <select id="staff-role" value={role} onChange={(event) => setRole(event.target.value === 'admin' ? 'admin' : 'desk')} className={fieldClass}>
              <option value="desk">Desk — enquiries and contacts</option>
              <option value="admin">Admin — also adds and removes logins</option>
            </select>
          </label>
          <div className="sm:col-span-2">
            <button type="submit" disabled={pending} className={cta}>
              {pending ? 'Saving…' : 'Add login'}
            </button>
          </div>
        </form>
      </section>

      {error ? <p className="text-sm text-accent-dark">{error}</p> : null}
      {notice ? <p className="text-sm text-navy">{notice}</p> : null}

      <section>
        <h2 className="font-display text-4xl text-primary">People</h2>
        {people === null && !error ? <p className="mt-4 text-sm text-secondary">Loading logins…</p> : null}
        <ul className="mt-4 grid gap-3">
          {(people ?? []).map((person) => {
            const mine = person.email === email.trim().toLowerCase()
            const frozen = mine || person.protected
            return (
              <li key={person.id} className="rounded-2xl bg-white px-5 py-4 ring-1 ring-primary/10">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary">
                      {person.name || person.email}
                      {mine ? <span className="ml-2 text-sm font-medium text-secondary">You</span> : null}
                    </p>
                    <p className="truncate text-sm text-secondary">{person.email}</p>
                    <p className="mt-1 text-sm text-secondary">
                      {person.designation ? `${person.designation} · ` : ''}
                      {roleLabel(person.role)} · {statusLabel(person)}
                    </p>
                  </div>
                  {frozen ? null : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={quiet}
                        disabled={pending}
                        onClick={() =>
                          setConfirm({
                            id: person.id,
                            label: person.role === 'admin' ? `Make ${person.name} Desk?` : `Make ${person.name} an admin?`,
                            run: async () => {
                              const next = await updateStaff(person.id, { role: person.role === 'admin' ? 'desk' : 'admin' })
                              setPeople((current) => (current ?? []).map((item) => (item.id === next.id ? next : item)))
                              return `${next.name} is now ${roleLabel(next.role)}.`
                            },
                          })
                        }
                      >
                        {person.role === 'admin' ? 'Make desk' : 'Make admin'}
                      </button>
                      <button
                        type="button"
                        className={quiet}
                        disabled={pending}
                        onClick={() =>
                          setConfirm({
                            id: person.id,
                            label: `Reset ${person.name} to the starter password?`,
                            run: async () => {
                              const next = await updateStaff(person.id, { resetPassword: true })
                              setPeople((current) => (current ?? []).map((item) => (item.id === next.id ? next : item)))
                              return `${next.name} uses the starter password again, then chooses a new one.`
                            },
                          })
                        }
                      >
                        Reset password
                      </button>
                      <button
                        type="button"
                        className={quiet}
                        disabled={pending}
                        onClick={() =>
                          setConfirm({
                            id: person.id,
                            label: person.disabled ? `Enable ${person.name}?` : `Disable ${person.name}?`,
                            run: async () => {
                              const next = await updateStaff(person.id, { disabled: !person.disabled })
                              setPeople((current) => (current ?? []).map((item) => (item.id === next.id ? next : item)))
                              return next.disabled ? `${next.name} can no longer sign in.` : `${next.name} can sign in again.`
                            },
                          })
                        }
                      >
                        {person.disabled ? 'Enable' : 'Disable'}
                      </button>
                    </div>
                  )}
                </div>
                {confirm?.id === person.id ? (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <p className="text-sm text-primary">{confirm.label}</p>
                    <button type="button" className={cta} disabled={pending} onClick={() => void apply(confirm.run)}>
                      {pending ? 'Saving…' : 'Confirm'}
                    </button>
                    <button type="button" className={quiet} disabled={pending} onClick={() => setConfirm(null)}>
                      Cancel
                    </button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
