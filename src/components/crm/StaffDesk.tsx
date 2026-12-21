import { Check, Copy, Plus } from 'lucide-react'
import { useEffect, useEffectEvent, useState, type FormEvent } from 'react'
import { DeskMustChangePassword, DeskSignedOut, type DeskRole } from '../../lib/crmClient'
import { createStaff, fetchStaff, updateStaff, type DeskPerson } from '../../lib/staffClient'
import { ConfirmDialog, Drawer } from './DeskModal'
import { Avatar, Badge, Button, Field, Input, Notice, PageHead, Panel, Select, Skeleton } from './ui'

type Ask = { title: string; body: string; action: string; danger?: boolean; run: () => Promise<string> }

const ROLES: Record<DeskRole, string> = { admin: 'Admin', desk: 'Agent' }

function StatusBadge({ person }: { person: DeskPerson }) {
  if (person.disabled) return <Badge tone="bad">Deactivated</Badge>
  if (person.mustChangePassword) return <Badge tone="warn">Password not set</Badge>
  return <Badge tone="ok">Active</Badge>
}

export function StaffDesk({ email, onLocked }: { email: string; onLocked: (kind: 'signed-out' | 'password') => void }) {
  const [people, setPeople] = useState<DeskPerson[] | null>(null)
  const [starterPassword, setStarterPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [managing, setManaging] = useState<string | null>(null)
  const me = email.trim().toLowerCase()

  function refuse(reason: unknown, fallback: string): string | null {
    if (reason instanceof DeskSignedOut) {
      onLocked('signed-out')
      return null
    }
    if (reason instanceof DeskMustChangePassword) {
      onLocked('password')
      return null
    }
    return reason instanceof Error ? reason.message : fallback
  }

  const failed = useEffectEvent((reason: unknown) => setError(refuse(reason, 'The team could not be loaded.')))

  useEffect(() => {
    let cancelled = false
    fetchStaff()
      .then((result) => {
        if (cancelled) return
        setPeople(result.people)
        setStarterPassword(result.starterPassword)
      })
      .catch((reason: unknown) => {
        if (!cancelled) failed(reason)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const managed = people?.find((person) => person.id === managing) ?? null

  return (
    <>
      <PageHead title="Team" hint="Who can sign in, and what they can do.">
        <Button variant="primary" onClick={() => setAdding(true)} disabled={!people}>
          <Plus className="size-4" aria-hidden />
          Add member
        </Button>
      </PageHead>

      <div className="mt-6 grid gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {notice ? <Notice tone="ok">{notice}</Notice> : null}
        {people === null ? (
          error ? null : (
            <div role="status" aria-label="Loading team">
              <Skeleton className="h-72" />
            </div>
          )
        ) : (
          <Panel className="overflow-hidden">
            <table className="hidden w-full table-fixed text-left text-sm md:table">
              <caption className="sr-only">Team</caption>
              <thead className="h-10 border-b border-crm-line bg-crm-canvas text-[13px] text-crm-soft">
                <tr>
                  <th scope="col" className="w-[40%] pl-5 font-semibold">Member</th>
                  <th scope="col" className="px-3 font-semibold">Job title</th>
                  <th scope="col" className="w-24 px-3 font-semibold">Role</th>
                  <th scope="col" className="w-40 px-3 font-semibold">Status</th>
                  <th scope="col" className="w-28 px-3">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id} className="border-b border-crm-line last:border-b-0">
                    <td className="py-3 pr-3 pl-5">
                      <Member person={person} me={me} />
                    </td>
                    <td className="truncate px-3 py-3 text-crm-soft">{person.designation || '—'}</td>
                    <td className="px-3 py-3">{ROLES[person.role]}</td>
                    <td className="px-3 py-3">
                      <StatusBadge person={person} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      {person.email === me || person.protected ? null : (
                        <Button onClick={() => setManaging(person.id)} aria-label={`Manage ${person.name || person.email}`}>
                          Manage
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="md:hidden">
              {people.map((person) => (
                <li key={person.id} className="grid gap-3 border-b border-crm-line px-4 py-4 last:border-b-0">
                  <Member person={person} me={me} />
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-2 text-sm text-crm-soft">
                      {ROLES[person.role]}
                      <StatusBadge person={person} />
                    </span>
                    {person.email === me || person.protected ? null : (
                      <Button onClick={() => setManaging(person.id)} aria-label={`Manage ${person.name || person.email}`}>
                        Manage
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>

      {adding ? (
        <AddMember
          starterPassword={starterPassword}
          onClose={() => setAdding(false)}
          refuse={refuse}
          onCreated={(person) => setPeople((current) => [person, ...(current ?? []).filter((item) => item.id !== person.id)])}
        />
      ) : null}
      {managed ? (
        <ManageMember
          person={managed}
          starterPassword={starterPassword}
          refuse={refuse}
          onClose={() => setManaging(null)}
          onSaved={(person, message) => {
            setPeople((current) => (current ?? []).map((item) => (item.id === person.id ? person : item)))
            setNotice(message)
          }}
        />
      ) : null}
    </>
  )
}

function Member({ person, me }: { person: DeskPerson; me: string }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={person.name || person.email} />
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {person.name || person.email}
          {person.email === me ? <span className="ml-2 text-[13px] font-medium text-crm-faint">You</span> : null}
        </p>
        <p className="truncate text-[13px] text-crm-faint">{person.email}</p>
      </div>
    </div>
  )
}

function StarterPassword({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  if (!value) return null
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-crm-sunken py-2 pr-2 pl-4">
      <div className="min-w-0">
        <p className="text-[13px] text-crm-faint">Temporary password</p>
        <p className="truncate text-sm font-bold">{value}</p>
      </div>
      <Button
        onClick={() => {
          navigator.clipboard.writeText(value).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  )
}

function AddMember({
  starterPassword,
  onClose,
  onCreated,
  refuse,
}: {
  starterPassword: string
  onClose: () => void
  onCreated: (person: DeskPerson) => void
  refuse: (reason: unknown, fallback: string) => string | null
}) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [designation, setDesignation] = useState('')
  const [role, setRole] = useState<DeskRole>('desk')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<DeskPerson | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const person = await createStaff({ firstName, lastName, email, designation, role })
      onCreated(person)
      setCreated(person)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The member could not be added.'))
    } finally {
      setPending(false)
    }
  }

  if (created) {
    return (
      <Drawer
        title={`${created.name} can now sign in`}
        onClose={onClose}
        footer={
          <div className="flex justify-end">
            <Button variant="primary" onClick={onClose}>
              Done
            </Button>
          </div>
        }
      >
        <div className="grid gap-5 text-sm leading-relaxed text-crm-soft">
          <p>
            Send them the temporary password below. They sign in with <span className="font-semibold text-crm-ink">{created.email}</span> and choose their own password the first time.
          </p>
          <StarterPassword value={starterPassword} />
          <p>Every new member gets this same password, so ask them to sign in soon.</p>
        </div>
      </Drawer>
    )
  }

  return (
    <Drawer
      title="Add a team member"
      subtitle="They start with a temporary password and replace it at first sign-in."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="member-form" variant="primary" busy={pending}>
            Add member
          </Button>
        </div>
      }
    >
      <form id="member-form" onSubmit={onSubmit} autoComplete="off" className="grid gap-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="member-first">
            <Input id="member-first" value={firstName} maxLength={40} required onChange={(event) => setFirstName(event.target.value)} />
          </Field>
          <Field label="Last name" htmlFor="member-last">
            <Input id="member-last" value={lastName} maxLength={40} required onChange={(event) => setLastName(event.target.value)} />
          </Field>
        </div>
        <Field label="Work email" htmlFor="member-email">
          <Input id="member-email" type="email" autoComplete="off" value={email} maxLength={200} required onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Job title" htmlFor="member-title">
          <Input id="member-title" value={designation} maxLength={80} required onChange={(event) => setDesignation(event.target.value)} />
        </Field>
        <Field label="Role" htmlFor="member-role" hint={role === 'admin' ? 'Can do everything, including managing the team.' : 'Can work on enquiries, bookings and contacts.'}>
          <Select id="member-role" value={role} onChange={(event) => setRole(event.target.value === 'admin' ? 'admin' : 'desk')}>
            <option value="desk">Agent</option>
            <option value="admin">Admin</option>
          </Select>
        </Field>
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </form>
    </Drawer>
  )
}

function ManageMember({
  person,
  starterPassword,
  onClose,
  onSaved,
  refuse,
}: {
  person: DeskPerson
  starterPassword: string
  onClose: () => void
  onSaved: (person: DeskPerson, message: string) => void
  refuse: (reason: unknown, fallback: string) => string | null
}) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const name = person.name || person.email
  const promote = person.role !== 'admin'

  function change(patch: Parameters<typeof updateStaff>[1], message: string) {
    return async () => {
      onSaved(await updateStaff(person.id, patch), message)
      return message
    }
  }

  async function confirm() {
    if (!ask) return
    setPending(true)
    setError(null)
    try {
      setDone(await ask.run())
    } catch (reason: unknown) {
      setDone(null)
      setError(refuse(reason, 'The change did not save.'))
    } finally {
      setPending(false)
      setAsk(null)
    }
  }

  const actions: (Ask & { label: string; hint: string })[] = [
    {
      label: promote ? 'Make admin' : 'Make agent',
      hint: promote ? 'Lets them manage the team as well.' : 'Removes access to the team page.',
      title: promote ? `Make ${name} an admin?` : `Make ${name} an agent?`,
      body: promote ? 'They will be able to add, change and deactivate team members.' : 'They keep enquiries, bookings and contacts, but can no longer manage the team.',
      action: promote ? 'Make admin' : 'Make agent',
      run: change({ role: promote ? 'admin' : 'desk' }, `${name} is now ${promote ? 'an admin' : 'an agent'}.`),
    },
    {
      label: 'Reset password',
      hint: 'Puts them back on the temporary password.',
      title: `Reset ${name}’s password?`,
      body: 'Their current password stops working. They sign in with the temporary password and choose a new one.',
      action: 'Reset password',
      run: change({ resetPassword: true }, `${name}’s password was reset to the temporary one.`),
    },
    person.disabled
      ? {
          label: 'Reactivate',
          hint: 'Lets them sign in again.',
          title: `Reactivate ${name}?`,
          body: 'They will be able to sign in again.',
          action: 'Reactivate',
          run: change({ disabled: false }, `${name} can sign in again.`),
        }
      : {
          label: 'Deactivate',
          hint: 'Stops them signing in. Their records stay.',
          title: `Deactivate ${name}?`,
          body: 'They will no longer be able to sign in. You can reactivate them at any time.',
          action: 'Deactivate',
          danger: true,
          run: change({ disabled: true }, `${name} can no longer sign in.`),
        },
  ]

  return (
    <Drawer title={name} subtitle={person.email} onClose={onClose}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge>{ROLES[person.role]}</Badge>
        <StatusBadge person={person} />
        {person.designation ? <span className="text-sm text-crm-soft">{person.designation}</span> : null}
      </div>
      <div className="mt-5 grid gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {done ? <Notice tone="ok">{done}</Notice> : null}
        {person.mustChangePassword && !person.disabled ? <StarterPassword value={starterPassword} /> : null}
        <ul className="rounded-xl border border-crm-line">
          {actions.map((item) => (
            <li key={item.label} className="flex items-center justify-between gap-4 border-b border-crm-line px-4 py-3.5 last:border-b-0">
              <p className="text-[13px] text-crm-soft">{item.hint}</p>
              <Button onClick={() => setAsk(item)} className={item.danger ? 'text-crm-bad!' : undefined}>
                {item.label}
              </Button>
            </li>
          ))}
        </ul>
      </div>
      {ask ? <ConfirmDialog title={ask.title} body={ask.body} action={ask.action} danger={ask.danger} busy={pending} onConfirm={() => void confirm()} onClose={() => setAsk(null)} /> : null}
    </Drawer>
  )
}
