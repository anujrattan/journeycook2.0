import { Check, Copy, Inbox, Plus } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { CrmLead } from '../../../shared/crm'
import type { DeskRules } from '../../../shared/settings'
import { DeskMustChangePassword, DeskSignedOut, type DeskRole } from '../../lib/crmClient'
import { ago, UNASSIGNED } from '../../lib/crmFormat'
import { writeQuery, type CrmQuery } from '../../lib/crmQuery'
import { createStaff, fetchStaff, updateStaff, type DeskPerson, type SavedPerson } from '../../lib/staffClient'
import { unassignedWork, workOf, type Work } from '../../lib/teamWork'
import { ConfirmDialog, Drawer } from './DeskModal'
import { MemberWork } from './MemberWork'
import { Avatar, Badge, Button, Field, Input, Notice, PageHead, Panel, Select, Skeleton } from './ui'

type Ask = { title: string; body: string; action: string; danger?: boolean; run: () => Promise<string> }

const ROLES: Record<DeskRole, string> = { admin: 'Admin', desk: 'Team member' }

function StatusBadge({ person }: { person: DeskPerson }) {
  if (person.disabled) return <Badge tone="bad">Deactivated</Badge>
  if (person.mustChangePassword) return <Badge tone="warn">Password not set</Badge>
  return <Badge tone="ok">Active</Badge>
}

export function StaffDesk({
  email,
  member,
  leads,
  active,
  rules,
  today,
  onMember,
  onOpen,
  onLocked,
}: {
  email: string
  /** The email of the member whose work is open. */
  member: string
  /** Every record, for what people did. */
  leads: CrmLead[]
  /** Records that are not archived, for what is left to do. */
  active: CrmLead[]
  rules: DeskRules
  today: string
  onMember: (email: string) => void
  onOpen: (next: Partial<CrmQuery>) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [people, setPeople] = useState<DeskPerson[] | null>(null)
  const [error, setError] = useState<string | null>(null)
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
        setPeople(result)
      })
      .catch((reason: unknown) => {
        if (!cancelled) failed(reason)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const managed = people?.find((person) => person.id === managing) ?? null
  const opened = member ? people?.find((person) => person.email === member.toLowerCase()) : undefined
  const work = useMemo(() => new Map((people ?? []).map((person) => [person.id, workOf(leads, person, rules, today)])), [leads, people, rules, today])
  const loose = useMemo(() => unassignedWork(active, rules, today), [active, rules, today])
  const fixed = (person: DeskPerson) => person.email === me || person.protected
  const manage = managed ? (
    <ManageMember
      person={managed}
      refuse={refuse}
      onClose={() => setManaging(null)}
      onSaved={(person) => setPeople((current) => (current ?? []).map((item) => (item.id === person.id ? person : item)))}
    />
  ) : null

  if (opened) {
    return (
      <>
        <MemberWork
          key={opened.id}
          person={opened}
          leads={leads}
          rules={rules}
          today={today}
          me={me}
          onBack={() => onMember('')}
          onManage={fixed(opened) ? null : () => setManaging(opened.id)}
          onOpenLead={(lead) => onOpen({ section: lead.booking ? 'bookings' : 'enquiries', id: lead.id })}
        />
        {manage}
      </>
    )
  }

  return (
    <>
      <PageHead page="people" title="Team">
        <Button variant="primary" onClick={() => setAdding(true)} disabled={!people}>
          <Plus className="size-4" aria-hidden />
          Add member
        </Button>
      </PageHead>

      <div className="mt-6 grid gap-4">
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {people === null ? (
          error ? null : (
            <div role="status" aria-label="Loading team">
              <Skeleton className="h-72" />
            </div>
          )
        ) : (
          <>
            {loose.open.length > 0 ? (
              <Panel className="crm-in flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
                <span data-hue="mango" className="crm-tint inline-flex size-10 shrink-0 items-center justify-center rounded-xl">
                  <Inbox className="size-5" aria-hidden />
                </span>
                <p className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold">{loose.open.length === 1 ? 'One open record has' : `${loose.open.length} open records have`} no assignee</span>
                  <span className="text-crm-soft">Everyone on the team can see these until someone takes them.</span>
                </p>
                <Button onClick={() => onOpen({ section: loose.enquiries > 0 ? 'enquiries' : 'bookings', owner: UNASSIGNED })}>Assign them</Button>
              </Panel>
            ) : null}
            <Panel className="crm-in overflow-hidden">
              <table className="hidden w-full table-fixed text-left text-sm lg:table">
                <caption className="sr-only">Team and what each person is working on</caption>
                <thead className="h-11 border-b border-crm-line text-[13px] text-crm-faint">
                  <tr>
                    <th scope="col" className="pl-5 font-medium">Member</th>
                    <th scope="col" className="w-24 px-3 text-right font-medium">Enquiries</th>
                    <th scope="col" className="w-24 px-3 text-right font-medium">Bookings</th>
                    <th scope="col" className="w-28 px-3 text-right font-medium">Replies due</th>
                    <th scope="col" className="w-32 px-3 text-right font-medium">Follow-ups due</th>
                    <th scope="col" className="w-32 px-3 font-medium">Last active</th>
                    <th scope="col" className="w-36 px-3 font-medium">Login</th>
                    <th scope="col" className="w-28 px-3">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((person) => {
                    const held = work.get(person.id)!
                    return (
                      <tr key={person.id} onClick={() => onMember(person.email)} className="cursor-pointer border-b border-crm-line/70 transition-colors duration-200 last:border-b-0 hover:bg-crm-sunken">
                        <td className="py-3 pr-3 pl-5">
                          <Member person={person} me={me} onOpen={() => onMember(person.email)} />
                        </td>
                        <Figure value={held.enquiries} />
                        <Figure value={held.bookings} />
                        <Figure value={held.replies} alert />
                        <Figure value={held.followUps} alert />
                        <td className="px-3 py-3 text-crm-soft">{held.lastActive ? ago(held.lastActive) : '—'}</td>
                        <td className="px-3 py-3">
                          <StatusBadge person={person} />
                        </td>
                        <td className="px-3 py-3 text-right" onClick={(event) => event.stopPropagation()}>
                          {fixed(person) ? null : (
                            <Button onClick={() => setManaging(person.id)} aria-label={`Manage ${person.name || person.email}`}>
                              Manage
                            </Button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <ul className="lg:hidden">
                {people.map((person) => (
                  <li key={person.id} onClick={() => onMember(person.email)} className="grid cursor-pointer gap-3 border-b border-crm-line px-4 py-4 last:border-b-0 active:bg-crm-sunken">
                    <div className="flex items-start justify-between gap-3">
                      <Member person={person} me={me} onOpen={() => onMember(person.email)} />
                      <StatusBadge person={person} />
                    </div>
                    <Load work={work.get(person.id)!} />
                    {fixed(person) ? null : (
                      <div onClick={(event) => event.stopPropagation()}>
                        <Button onClick={() => setManaging(person.id)} aria-label={`Manage ${person.name || person.email}`}>
                          Manage
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </div>

      {adding ? (
        <AddMember
          onClose={() => setAdding(false)}
          refuse={refuse}
          onCreated={(person) => setPeople((current) => [person, ...(current ?? []).filter((item) => item.id !== person.id)])}
        />
      ) : null}
      {manage}
    </>
  )
}

function Member({ person, me, onOpen }: { person: DeskPerson; me: string; onOpen: () => void }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={person.name || person.email} />
      <div className="min-w-0">
        <p className="flex min-w-0 items-baseline gap-2">
          <a
            href={writeQuery({ section: 'people', member: person.email })}
            onClick={(event) => {
              event.stopPropagation()
              if (event.metaKey || event.ctrlKey || event.shiftKey) return
              event.preventDefault()
              onOpen()
            }}
            className="truncate font-semibold hover:text-crm-accent-strong"
          >
            {person.name || person.email}
          </a>
          {person.email === me ? <span className="text-[13px] font-medium text-crm-faint">You</span> : null}
        </p>
        <p className="truncate text-[13px] text-crm-faint">{[person.designation, ROLES[person.role]].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  )
}

function Figure({ value, alert = false }: { value: number; alert?: boolean }) {
  return <td className={`px-3 py-3 text-right tabular-nums ${value === 0 ? 'text-crm-faint' : alert ? 'font-semibold text-crm-bad' : 'font-semibold'}`}>{value}</td>
}

/** The same figures as the table, for a phone. */
function Load({ work }: { work: Work }) {
  const parts: ReactNode[] = [
    `${work.enquiries} ${work.enquiries === 1 ? 'enquiry' : 'enquiries'}`,
    `${work.bookings} ${work.bookings === 1 ? 'booking' : 'bookings'}`,
    ...(work.replies > 0 ? [<span className="font-semibold text-crm-bad">{work.replies} to reply</span>] : []),
    ...(work.followUps > 0 ? [<span className="font-semibold text-crm-bad">{work.followUps} to follow up</span>] : []),
    ...(work.lastActive ? [`active ${ago(work.lastActive)}`] : []),
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-crm-soft">
      {parts.map((part, index) => (
        <li key={index}>{part}</li>
      ))}
    </ul>
  )
}

function TemporaryPassword({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-crm-sunken py-3 pr-3 pl-4">
      <div className="min-w-0">
        <p className="text-[13px] text-crm-faint">Temporary password</p>
        <p className="font-mono text-sm font-semibold break-all">{value}</p>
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
  onClose,
  onCreated,
  refuse,
}: {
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
  const [created, setCreated] = useState<SavedPerson | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      const saved = await createStaff({ firstName, lastName, email, designation, role })
      onCreated(saved.person)
      setCreated(saved)
    } catch (reason: unknown) {
      setError(refuse(reason, 'The member could not be added.'))
    } finally {
      setPending(false)
    }
  }

  if (created) {
    return (
      <Drawer
        title={`${created.person.name} can now sign in`}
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
            Send them the temporary password below. They sign in with <span className="font-semibold text-crm-ink">{created.person.email}</span> and choose their own password the first time.
          </p>
          {created.temporaryPassword ? <TemporaryPassword value={created.temporaryPassword} /> : null}
          <p>Copy it now. It is only for them and is not shown again. If it gets lost, use Reset password to make a new one.</p>
        </div>
      </Drawer>
    )
  }

  return (
    <Drawer
      title="Add a team member"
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="member-first">
            <Input id="member-first" data-first-field value={firstName} maxLength={40} required onChange={(event) => setFirstName(event.target.value)} />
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
        <Field label="Role" htmlFor="member-role" hint={role === 'admin' ? 'Can do everything, including Finance, Reports, Team and Settings.' : 'Sees their own records and the ones nobody has taken.'}>
          <Select id="member-role" value={role} onChange={(event) => setRole(event.target.value === 'admin' ? 'admin' : 'desk')}>
            <option value="desk">Team member</option>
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
  onClose,
  onSaved,
  refuse,
}: {
  person: DeskPerson
  onClose: () => void
  onSaved: (person: DeskPerson) => void
  refuse: (reason: unknown, fallback: string) => string | null
}) {
  const [ask, setAsk] = useState<Ask | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [password, setPassword] = useState<string | null>(null)
  const name = person.name || person.email
  const promote = person.role !== 'admin'

  function change(patch: Parameters<typeof updateStaff>[1], message: string) {
    return async () => {
      const saved = await updateStaff(person.id, patch)
      setPassword(saved.temporaryPassword)
      onSaved(saved.person)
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
      label: promote ? 'Make admin' : 'Make team member',
      hint: promote ? 'Opens Finance, Reports, Team and Settings to them.' : 'Closes Finance, Reports, Team and Settings to them.',
      title: promote ? `Make ${name} an admin?` : `Make ${name} a team member?`,
      body: promote ? 'They will see everyone’s records, all payments, invoices and reports, and can change settings and team members.' : 'They keep their own records and unassigned ones, but no longer see colleagues’ records, Finance, Reports, Team or Settings.',
      action: promote ? 'Make admin' : 'Make team member',
      run: change({ role: promote ? 'admin' : 'desk' }, `${name} is now ${promote ? 'an admin' : 'a team member'}.`),
    },
    {
      label: 'Reset password',
      hint: 'Gives them a new temporary password.',
      title: `Reset ${name}’s password?`,
      body: 'Their current password stops working. You get a temporary password to send them, and they choose their own when they sign in.',
      action: 'Reset password',
      run: change({ resetPassword: true }, `${name}’s password was reset.`),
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
        {password ? (
          <div className="grid gap-2">
            <TemporaryPassword value={password} />
            <p className="text-[13px] text-crm-soft">Copy it now. It is not shown again.</p>
          </div>
        ) : null}
        <ul className="rounded-2xl shadow-crm-card">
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
