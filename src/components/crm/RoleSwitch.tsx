import { Eye } from 'lucide-react'
import { viewAs, type DeskAssignee } from '../../lib/crmClient'
import { cx } from '../../lib/crmFormat'
import { Button } from './ui'

type Viewing = { name: string; email: string }

/** Lets an admin see the CRM exactly as one of the team does. The server follows it too, so nothing extra leaks into the view. */
export function RoleSwitch({ viewing, team, blocked }: { viewing: Viewing | null; team: DeskAssignee[]; /** Something on screen is not saved yet. */ blocked: boolean }) {
  const members = team.filter((person) => person.role === 'desk')
  const known = members.some((person) => person.email === viewing?.email)
  const value = !viewing ? '' : known ? viewing.email : 'desk'
  return (
    <label
      title={blocked ? 'Save your changes first' : 'See the CRM as someone on the team'}
      className={cx(
        'relative inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium shadow-crm-card transition-colors duration-200 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-crm-accent sm:h-10',
        viewing ? 'bg-crm-deep text-white' : 'bg-crm-panel text-crm-soft hover:text-crm-ink',
      )}
    >
      <Eye className="size-4 shrink-0" aria-hidden />
      <span className="hidden max-w-44 truncate whitespace-nowrap sm:inline" aria-hidden>
        View: {!viewing ? 'Admin' : known ? viewing.name || viewing.email : 'Team member'}
      </span>
      <span className="sr-only">View the CRM as</span>
      <select value={value} disabled={blocked} onChange={(event) => viewAs(event.target.value || null)} className="absolute inset-0 cursor-pointer text-crm-ink opacity-0 disabled:cursor-not-allowed">
        <option value="">Admin</option>
        <optgroup label="Team members">
          {members.map((person) => (
            <option key={person.email} value={person.email}>
              {person.designation ? `${person.name} (${person.designation})` : person.name}
            </option>
          ))}
          {members.length === 0 || value === 'desk' ? <option value="desk">Any team member</option> : null}
        </optgroup>
      </select>
    </label>
  )
}

export function RoleBanner({ viewing, self }: { viewing: Viewing; self: string }) {
  const who = viewing.email === self ? 'a team member' : viewing.name || viewing.email
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-crm-deep px-4 py-3 text-sm text-white">
      <p>
        <span className="font-semibold">You are seeing what {who} sees:</span> their own records and the ones nobody has taken. Changes you make are saved under your name.
      </p>
      <Button onClick={() => viewAs(null)}>Back to admin</Button>
    </div>
  )
}
