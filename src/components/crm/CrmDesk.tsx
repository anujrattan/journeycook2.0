import { Menu } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, wrap } from '../portal/Link'
import { SectionIntro } from '../portal/SectionIntro'
import { ContactsDesk } from './ContactsDesk'
import { DeskAccount } from './DeskAccount'
import { DeskModal } from './DeskModal'
import { StaffDesk } from './StaffDesk'
import { buildContacts } from '../../../shared/contacts'
import {
  DeskMustChangePassword,
  DeskSignedOut,
  changePassword,
  fetchLeads,
  fetchSession,
  openLead,
  saveLead,
  signIn,
  signOut,
  type DeskSession,
} from '../../lib/crmClient'
import { navigate, useLocation } from '../../lib/navigate'
import {
  CLOSED_STAGES,
  PRIORITIES,
  STAGES,
  isPriority,
  isStage,
  stageHint,
  type CrmLead,
  type PriorityId,
} from '../../../shared/crm'

const fieldClass =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-background px-4 text-base text-primary transition-colors focus:border-navy/50 focus:outline-none'

const panel =
  'rounded-[1.75rem] bg-white shadow-[0_16px_40px_rgba(11,20,38,0.07)] ring-1 ring-primary/[0.05]'

const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40'

function todayInKolkata(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function formatStamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

function formatDay(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number)
  if (!year || !month || !day) return ymd
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(
    new Date(year, month - 1, day),
  )
}

function fullName(lead: CrmLead): string {
  return `${lead.firstName} ${lead.lastName}`.trim() || 'Unnamed traveler'
}

function whatsappHref(phone: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (digits.length === 10) digits = `91${digits}`
  if (digits.length < 11 || digits.length > 15) return null
  return `https://wa.me/${digits}`
}

function isOverdue(lead: CrmLead, today: string): boolean {
  if (!lead.desk.followUpOn || lead.desk.followUpOn > today) return false
  return !CLOSED_STAGES.includes(lead.status as (typeof CLOSED_STAGES)[number])
}

function haystack(lead: CrmLead): string {
  return [
    fullName(lead),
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
    lead.status,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

type DeskQuery = {
  stage: string
  q: string
  id: string
  due: boolean
  section: 'enquiries' | 'contacts' | 'people'
  contact: string
}

function readQuery(search: string): DeskQuery {
  const params = new URLSearchParams(search)
  return {
    stage: params.get('stage') ?? '',
    q: params.get('q') ?? '',
    id: params.get('id') ?? '',
    due: params.get('due') === '1',
    section: params.get('section') === 'contacts' ? 'contacts' : params.get('section') === 'people' ? 'people' : 'enquiries',
    contact: params.get('contact') ?? '',
  }
}

function writeQuery(current: DeskQuery, patch: Partial<DeskQuery>): string {
  const next = { ...current, ...patch }
  const params = new URLSearchParams()
  if (next.section === 'contacts' || next.section === 'people') params.set('section', next.section)
  if (next.contact) params.set('contact', next.contact)
  if (next.stage) params.set('stage', next.stage)
  if (next.q) params.set('q', next.q)
  if (next.id) params.set('id', next.id)
  if (next.due) params.set('due', '1')
  const query = params.toString()
  return query ? `/crm?${query}` : '/crm'
}

function DeskPassword({
  onSignedOut,
  onChanged,
  forced = false,
}: {
  onSignedOut: () => void
  onChanged?: () => void
  forced?: boolean
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      setError('The new password and the confirmation do not match.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      if (onChanged) onChanged()
      else setDone(true)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) {
        onSignedOut()
        return
      }
      setError(reason instanceof Error ? reason.message : 'The password did not change.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="px-4 pb-2">
      <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Account</p>
      <h2 className="mt-3 font-display text-4xl text-primary">{forced ? 'Choose your password' : 'Change password'}</h2>
      <p className="mt-2 text-sm leading-relaxed text-secondary">
        {forced
          ? 'The starter password only opens this page. Choose your own before the desk will load. At least 10 characters.'
          : 'The next sign-in uses this password. At least 10 characters.'}
      </p>
      <div className="mt-6 grid gap-4">
        <label className="text-sm text-secondary" htmlFor="desk-current-password">
          {forced ? 'Starter password' : 'Current password'}
          <input
            id="desk-current-password"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            className={fieldClass}
          />
        </label>
        <label className="text-sm text-secondary" htmlFor="desk-new-password">
          New password
          <input
            id="desk-new-password"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            minLength={10}
            className={fieldClass}
          />
        </label>
        <label className="text-sm text-secondary" htmlFor="desk-confirm-password">
          Confirm
          <input
            id="desk-confirm-password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            minLength={10}
            className={fieldClass}
          />
        </label>
      </div>
      {error ? <p className="mt-4 text-sm text-accent-dark">{error}</p> : null}
      {done ? <p className="mt-4 text-sm text-navy">Password changed.</p> : null}
      <button type="submit" disabled={pending} className={`${cta} mt-6`}>
        {pending ? 'Saving…' : 'Save password'}
      </button>
    </form>
  )
}

function DeskLogin({ onSuccess }: { onSuccess: (session: DeskSession) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      onSuccess(await signIn(email, password))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'Those details do not match.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className={`${wrap} flex min-h-[70vh] items-center py-16`}>
      <form onSubmit={onSubmit} className={`${panel} w-full max-w-md p-8`}>
        <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">The desk</p>
        <h1 className="mt-4 font-display text-5xl leading-[0.98] text-primary">Sign in</h1>
        <p className="mt-3 text-sm leading-relaxed text-secondary">Use your work email and password.</p>
        <label className="mt-6 block text-sm" htmlFor="desk-email">
          Email
          <input
            id="desk-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className={fieldClass}
          />
        </label>
        <label className="mt-4 block text-sm" htmlFor="desk-password">
          Password
          <input
            id="desk-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            className={fieldClass}
          />
        </label>
        {error ? <p className="mt-4 text-sm text-accent-dark">{error}</p> : null}
        <button type="submit" disabled={pending} className={`${cta} mt-6 w-full`}>
          {pending ? 'Checking…' : 'Open the desk'}
        </button>
      </form>
    </div>
  )
}

function DeskFrame({
  children,
  open = false,
  onClose,
  section,
  enquiryCount = 0,
  contactCount = 0,
  showPeople = false,
  onSection,
}: {
  children: ReactNode
  open?: boolean
  onClose?: () => void
  section?: 'enquiries' | 'contacts' | 'people'
  enquiryCount?: number
  contactCount?: number
  showPeople?: boolean
  onSection?: (section: 'enquiries' | 'contacts' | 'people') => void
}) {
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {open ? (
        <button type="button" className="fixed inset-0 z-30 bg-ink/40 lg:hidden" aria-label="Close the desk menu" onClick={onClose} />
      ) : null}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[15.5rem] flex-col border-r border-primary/10 bg-white px-4 py-6 transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Link href="/" className="px-2" aria-label="JourneyCook, home">
          <img src="/assets/logos/JC - No bg.png" alt="" width={801} height={311} className="h-20 w-auto object-contain" />
        </Link>
        <p className="mt-8 px-3 text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">The desk</p>
        {onSection ? (
          <nav className="mt-3 grid gap-1" aria-label="Desk">
            <DeskNavItem
              pressed={section !== 'contacts' && section !== 'people'}
              label="Enquiries"
              count={enquiryCount}
              onClick={() => {
                onSection('enquiries')
                onClose?.()
              }}
            />
            <DeskNavItem
              pressed={section === 'contacts'}
              label="Contacts"
              count={contactCount}
              onClick={() => {
                onSection('contacts')
                onClose?.()
              }}
            />
            {showPeople ? (
              <DeskNavItem
                pressed={section === 'people'}
                label="People"
                onClick={() => {
                  onSection('people')
                  onClose?.()
                }}
              />
            ) : null}
          </nav>
        ) : null}
        <Link href="/" className="mt-auto px-3 pb-2 text-sm font-semibold text-navy">
          View the site
        </Link>
      </aside>
      {children}
    </div>
  )
}

function DeskNavItem({
  pressed,
  label,
  count,
  onClick,
}: {
  pressed: boolean
  label: string
  count?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-current={pressed ? 'page' : undefined}
      onClick={onClick}
      className={`flex min-h-11 cursor-pointer items-center justify-between rounded-xl px-3 text-sm font-medium transition-colors duration-200 ${
        pressed ? 'bg-ink text-white' : 'text-primary hover:bg-background'
      }`}
    >
      {label}
      {count === undefined ? null : <span className={`tabular-nums ${pressed ? 'text-white/75' : 'text-secondary'}`}>{count}</span>}
    </button>
  )
}

export function CrmDesk() {
  const loc = useLocation()
  const url = new URL(loc, 'http://journeycook.local')
  const query = readQuery(url.search)

  const [leads, setLeads] = useState<CrmLead[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<DeskSession | null>(null)
  const [mustChange, setMustChange] = useState(false)
  const [signedOut, setSignedOut] = useState(false)
  const [checked, setChecked] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [navOpen, setNavOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchSession()
      .then(async (next) => {
        if (cancelled) return
        setSession(next)
        setSignedOut(false)
        if (next.mustChangePassword) {
          setMustChange(true)
          return
        }
        const rows = await fetchLeads()
        if (cancelled) return
        setLeads(rows)
        setError(null)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof DeskSignedOut) {
          setSignedOut(true)
          setError(null)
          return
        }
        if (reason instanceof DeskMustChangePassword) {
          setMustChange(true)
          setError(null)
          return
        }
        setError(reason instanceof Error ? reason.message : 'The desk could not load enquiries.')
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          setChecked(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  function reload() {
    setLoading(true)
    setError(null)
    fetchLeads()
      .then((rows) => {
        setLeads(rows)
        setError(null)
      })
      .catch((reason: unknown) => {
        if (reason instanceof DeskSignedOut) {
          setSignedOut(true)
          setLeads(null)
          setError(null)
          return
        }
        if (reason instanceof DeskMustChangePassword) {
          setMustChange(true)
          setError(null)
          return
        }
        setError(reason instanceof Error ? reason.message : 'The desk could not load enquiries.')
      })
      .finally(() => setLoading(false))
  }

  const today = todayInKolkata()
  const counts = useMemo(() => {
    const tally = new Map<string, number>()
    for (const stage of STAGES) tally.set(stage.id, 0)
    let due = 0
    for (const lead of leads ?? []) {
      tally.set(lead.status, (tally.get(lead.status) ?? 0) + 1)
      if (isOverdue(lead, today)) due += 1
    }
    return { tally, due }
  }, [leads, today])

  const visible = useMemo(() => {
    const needle = query.q.trim().toLowerCase()
    return (leads ?? []).filter((lead) => {
      if (query.stage && lead.status !== query.stage) return false
      if (query.due && !isOverdue(lead, today)) return false
      if (needle && !haystack(lead).includes(needle)) return false
      return true
    })
  }, [leads, query.due, query.q, query.stage, today])

  const selected = (leads ?? []).find((lead) => lead.id === query.id) ?? null

  const selectedId = selected?.id
  const selectedOpened = selected?.desk.openedAt
  useEffect(() => {
    if (!selectedId || selectedOpened) return
    let cancelled = false
    openLead(selectedId)
      .then((lead) => {
        if (!cancelled) setLeads((current) => (current ?? []).map((item) => (item.id === lead.id ? lead : item)))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [selectedId, selectedOpened])

  function go(patch: Partial<DeskQuery>, replace = false) {
    navigate(writeQuery(query, patch), { replace })
  }

  const contactCount = buildContacts(leads ?? []).length

  if (!checked) {
    return (
      <DeskFrame>
        <div className="flex min-h-screen items-center px-8 text-sm text-secondary">Opening the desk…</div>
      </DeskFrame>
    )
  }

  if (signedOut) {
    return (
      <DeskFrame>
        <DeskLogin
          onSuccess={(next) => {
            setSession(next)
            setSignedOut(false)
            setMustChange(next.mustChangePassword)
            if (!next.mustChangePassword) reload()
          }}
        />
      </DeskFrame>
    )
  }

  if (mustChange) {
    return (
      <DeskFrame>
        <div className={`${wrap} flex min-h-[70vh] items-center py-16`}>
          <div className={`${panel} w-full max-w-md p-8`}>
            <DeskPassword
              forced
              onChanged={() => {
                setMustChange(false)
                setSession((current) => (current ? { ...current, mustChangePassword: false } : current))
                reload()
              }}
              onSignedOut={() => {
                setMustChange(false)
                setSession(null)
                setLeads(null)
                setSignedOut(true)
              }}
            />
            <button
              type="button"
              className="mt-4 text-sm font-semibold text-navy"
              onClick={() => {
                void signOut().finally(() => {
                  setMustChange(false)
                  setSession(null)
                  setLeads(null)
                  setSignedOut(true)
                })
              }}
            >
              Sign out
            </button>
          </div>
        </div>
      </DeskFrame>
    )
  }

  const showPeople = session?.role === 'admin'
  const section = showPeople ? query.section : query.section === 'people' ? 'enquiries' : query.section

  return (
    <DeskFrame
      open={navOpen}
      onClose={() => setNavOpen(false)}
      section={section}
      enquiryCount={leads?.length ?? 0}
      contactCount={contactCount}
      showPeople={showPeople}
      onSection={(next) => {
        if (next === 'people') go({ section: next, id: '', contact: '' })
        else if (next === 'contacts') go({ section: next, id: '' })
        else go({ section: next, contact: '' })
      }}
    >
    <div id="content" className="min-w-0">
      <header className="sticky top-0 z-20 border-b border-primary/10 bg-background/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-1 px-4 py-3 lg:px-8">
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full text-primary lg:hidden"
            onClick={() => setNavOpen(true)}
            aria-label="Open the desk menu"
          >
            <Menu className="size-5" aria-hidden />
          </button>
          {section === 'people' ? <div className="min-w-[12rem] flex-1" /> : <form className="min-w-[12rem] flex-1" onSubmit={(event) => event.preventDefault()}>
            <label className="sr-only" htmlFor="desk-search">
              Search enquiries
            </label>
            <input
              id="desk-search"
              value={query.q}
              placeholder={query.section === 'contacts' ? 'Search a name, an email, or a phone' : 'Search a traveler, a trip, or a phone'}
              onChange={(event) => go({ q: event.target.value }, true)}
              className="min-h-12 w-full rounded-full bg-white px-5 text-[15px] text-primary ring-1 ring-primary/10 placeholder:text-muted focus:outline-none"
            />
          </form>}
          <button type="button" onClick={reload} className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full px-4 text-sm font-semibold text-navy">
            Refresh
          </button>
          <DeskAccount
            onPassword={() => setPasswordOpen(true)}
            onSignOut={() => {
              void signOut().finally(() => {
                setLeads(null)
                setSignedOut(true)
              })
            }}
          />
        </div>
      </header>
      <div className="px-4 py-8 lg:px-8">
      <SectionIntro
        kicker="The desk"
        title={
          section === 'people' ? (
            <>
              People, <span className="text-accent-dark">with their own login.</span>
            </>
          ) : section === 'contacts' ? (
            <>
              Contacts, <span className="text-accent-dark">ready to book.</span>
            </>
          ) : (
            <>
              Enquiries, <span className="text-accent-dark">in one queue.</span>
            </>
          )
        }
        aside={
          section === 'people'
            ? 'Add a colleague, give them a role, and they choose a password the first time they sign in.'
            : section === 'contacts'
              ? 'People who left a name, a phone number, and an email. Open a trip for one of them.'
              : 'Package and group notes from the site land here. Nothing is held until you say so.'
        }
        as="h1"
        divider={false}
      />

      {passwordOpen ? (
        <DeskModal title="Password" onClose={() => setPasswordOpen(false)}>
          <DeskPassword
            onSignedOut={() => {
              setPasswordOpen(false)
              setLeads(null)
              setSignedOut(true)
            }}
          />
        </DeskModal>
      ) : null}

      {section === 'people' && session ? <StaffDesk email={session.email} onLocked={(kind) => {
              if (kind === 'signed-out') {
                setSession(null)
                setLeads(null)
                setMustChange(false)
                setSignedOut(true)
                return
              }
              setMustChange(true)
            }} /> : null}

      {section === 'contacts' ? (
        <ContactsDesk
          leads={leads ?? []}
          query={query.q}
          selectedEmail={query.contact}
          onSelect={(email) => go({ contact: email })}
          onOpenEnquiry={(id) => go({ section: 'enquiries', contact: '', id })}
          onLead={(lead) => {
            setLeads((current) => (current ?? []).map((item) => (item.id === lead.id ? lead : item)))
          }}
          onLocked={(kind) => {
              if (kind === 'signed-out') {
                setSession(null)
                setLeads(null)
                setMustChange(false)
                setSignedOut(true)
                return
              }
              setMustChange(true)
            }}
        />
      ) : null}

      {section === 'enquiries' ? (
      <>
      <div className="no-scrollbar -mx-6 mt-6 flex gap-2 overflow-x-auto px-6 lg:mx-0 lg:flex-wrap lg:px-0" role="group" aria-label="Filter by stage">
        <StageButton
          pressed={!query.stage && !query.due}
          label="All"
          count={leads?.length ?? 0}
          onClick={() => go({ stage: '', due: false, id: '' })}
        />
        {STAGES.map((stage) => (
          <StageButton
            key={stage.id}
            pressed={query.stage === stage.id && !query.due}
            label={stage.id}
            count={counts.tally.get(stage.id) ?? 0}
            onClick={() => go({ stage: stage.id, due: false, id: '' })}
          />
        ))}
        <StageButton
          pressed={query.due}
          label="Follow-ups due"
          count={counts.due}
          onClick={() => go({ due: !query.due, stage: '', id: '' })}
        />
      </div>

      <div className="mt-8">
        <section aria-busy={loading}>
          {error && leads ? <p className="mb-3 text-sm text-accent-dark">{error}</p> : null}
          {loading && leads === null ? (
            <LoadingRows />
          ) : error && !leads ? (
            <div className={`${panel} px-8 py-12`}>
              <h2 className="font-display text-4xl text-primary">The desk could not load</h2>
              <p className="mt-3 max-w-prose text-sm leading-relaxed text-secondary">{error}</p>
              <button type="button" onClick={reload} className={`${cta} mt-6`}>
                Try again
              </button>
            </div>
          ) : visible.length === 0 ? (
            <EmptyDesk filtered={Boolean(query.stage || query.q || query.due)} />
          ) : (
            <LeadList
              leads={visible}
              selectedId={query.id}
              today={today}
              onSelect={(id) => go({ id })}
            />
          )}
        </section>
        {selected ? (
          <DeskModal title={fullName(selected)} onClose={() => go({ id: '' })}>
            <LeadDetail
              key={`${selected.id}-${selected.desk.openedAt ?? ''}`}
              lead={selected}
              today={today}
              onSaved={(lead) => {
                setLeads((current) => (current ?? []).map((item) => (item.id === lead.id ? lead : item)))
              }}
              onLocked={(kind) => {
              if (kind === 'signed-out') {
                setSession(null)
                setLeads(null)
                setMustChange(false)
                setSignedOut(true)
                return
              }
              setMustChange(true)
            }}
            />
          </DeskModal>
        ) : query.id && !loading ? (
          <DeskModal title="Enquiry" onClose={() => go({ id: '' })}>
            <div className="px-4 pb-4">
              <h2 className="font-display text-4xl text-primary">That enquiry is not here</h2>
              <p className="mt-3 text-sm leading-relaxed text-secondary">It may belong to another desk, or the link is old.</p>
            </div>
          </DeskModal>
        ) : null}
      </div>
      </>
      ) : null}
      </div>
    </div>
    </DeskFrame>
  )
}

function StageButton({
  pressed,
  label,
  count,
  onClick,
}: {
  pressed: boolean
  label: string
  count: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors duration-200 ${
        pressed ? 'bg-ink text-white' : 'border border-primary/10 bg-white text-primary hover:border-primary/35'
      }`}
    >
      {label}
      <span className={`tabular-nums ${pressed ? 'text-white/75' : 'text-secondary'}`}>{count}</span>
    </button>
  )
}

function LoadingRows() {
  return (
    <div className="grid gap-2" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className={`${panel} h-20 animate-pulse motion-reduce:animate-none`} />
      ))}
    </div>
  )
}

function EmptyDesk({ filtered }: { filtered: boolean }) {
  return (
    <div className={`${panel} px-8 py-12`}>
      <h2 className="font-display text-4xl text-primary">{filtered ? 'Nothing in this view' : 'No enquiries yet'}</h2>
      <p className="mt-3 max-w-prose text-sm text-secondary">
        {filtered
          ? 'Clear the stage or the search to see the rest of the queue.'
          : 'Package and group forms on the site land here, marked for JourneyCook.'}
      </p>
      {filtered ? null : (
        <Link href="/enquire" className="mt-6 inline-flex min-h-11 items-center text-sm text-navy">
          Open the enquiry form
        </Link>
      )}
    </div>
  )
}

function LeadList({
  leads,
  selectedId,
  today,
  onSelect,
}: {
  leads: CrmLead[]
  selectedId: string
  today: string
  onSelect: (id: string) => void
}) {
  return (
    <div>
      <div className="mb-3 hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_4.5rem_6.5rem_6.5rem] gap-3 px-5 text-[11px] font-semibold tracking-[0.16em] text-secondary uppercase md:grid">
        <span>Traveler</span>
        <span>Trip</span>
        <span>When</span>
        <span>Party</span>
        <span>Stage</span>
        <span>Follow-up</span>
      </div>
      <ul className="grid gap-2">
        {leads.map((lead) => {
          const overdue = isOverdue(lead, today)
          const selected = lead.id === selectedId
          return (
            <li key={lead.id}>
              <button
                type="button"
                onClick={() => onSelect(lead.id)}
                aria-current={selected ? 'true' : undefined}
                className={`grid w-full cursor-pointer gap-1 rounded-[1.25rem] border px-5 py-4 text-left transition-colors duration-200 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1.3fr)_6.5rem_4.5rem_6.5rem_6.5rem] md:items-center md:gap-3 ${
                  selected
                    ? 'border-navy/30 bg-white shadow-[0_16px_40px_rgba(11,20,38,0.08)] ring-1 ring-navy/20'
                    : 'border-primary/[0.06] bg-white shadow-[0_2px_6px_rgba(11,20,38,0.03)] hover:border-primary/20'
                }`}
              >
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-semibold text-primary">{fullName(lead)}</span>
                    {lead.desk.openedAt ? null : (
                      <span className="shrink-0 rounded-full bg-accent-dark/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-accent-dark uppercase">
                        New
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-sm text-secondary md:hidden">
                    {lead.trip.title ?? lead.trip.ask ?? 'Enquiry'}
                  </span>
                </span>
                <span className="hidden truncate text-sm md:block">
                  {lead.trip.title ?? lead.trip.ask ?? 'Enquiry'}
                </span>
                <span className="hidden truncate text-sm text-secondary md:block">{lead.trip.month ?? '—'}</span>
                <span className="hidden text-sm tabular-nums text-secondary md:block">{lead.trip.party ?? '—'}</span>
                <span className="hidden text-sm md:block">{lead.status}</span>
                <span className={`hidden text-sm md:block ${overdue ? 'text-accent-dark' : 'text-secondary'}`}>
                  {lead.desk.followUpOn ? formatDay(lead.desk.followUpOn) : '—'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function LeadDetail({
  lead,
  today,
  onSaved,
  onLocked,
}: {
  lead: CrmLead
  today: string
  onSaved: (lead: CrmLead) => void
  onLocked?: (kind: 'signed-out' | 'password') => void
}) {
  const [status, setStatus] = useState(lead.status)
  const [notes, setNotes] = useState(lead.notes ?? '')
  const [followUpOn, setFollowUpOn] = useState(lead.desk.followUpOn ?? '')
  const [priority, setPriority] = useState<PriorityId>(lead.desk.priority)
  const [owner, setOwner] = useState(lead.desk.owner ?? '')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const dirty =
    status !== lead.status ||
    (notes.trim() || null) !== lead.notes ||
    (followUpOn || null) !== lead.desk.followUpOn ||
    priority !== lead.desk.priority ||
    (owner.trim() || null) !== lead.desk.owner

  const whatsapp = lead.phone ? whatsappHref(lead.phone) : null
  const hint = stageHint(status)
  const overdue = isOverdue({ ...lead, desk: { ...lead.desk, followUpOn: followUpOn || null }, status }, today)
  const statusOptions = isStage(lead.status) ? STAGES : [{ id: lead.status, hint: '' }, ...STAGES]

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setSaveError(null)
    setSaved(false)
    try {
      const next = await saveLead({
        id: lead.id,
        status,
        notes: notes.trim() || null,
        followUpOn: followUpOn || null,
        priority,
        owner: owner.trim() || null,
      })
      onSaved(next)
      setSaved(true)
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) {
        onLocked?.('signed-out')
        return
      }
      if (reason instanceof DeskMustChangePassword) {
        onLocked?.('password')
        return
      }
      setSaveError(reason instanceof Error ? reason.message : 'The enquiry did not save.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-6">
    <form onSubmit={onSubmit} className={`${panel} p-7`}>
      <h2 className="font-display text-4xl leading-none text-primary">{fullName(lead)}</h2>
      {lead.company ? <p className="mt-2 text-sm text-secondary">{lead.company}</p> : null}
      <p className="mt-2 text-sm text-secondary">Arrived {formatStamp(lead.createdAt)}</p>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {lead.email ? (
          <a className="text-navy" href={`mailto:${lead.email}`}>
            {lead.email}
          </a>
        ) : null}
        {lead.phone ? (
          <a className="text-navy" href={`tel:${lead.phone}`}>
            {lead.phone}
          </a>
        ) : null}
        {whatsapp ? (
          <a className="text-navy" href={whatsapp} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
        ) : null}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Fact label="Ask" value={lead.trip.ask} />
        <Fact label="Trip" value={lead.trip.title} />
        <Fact label="When" value={lead.trip.month} />
        <Fact label="Party" value={lead.trip.party} />
        <Fact label="Group" value={lead.trip.groupType} />
        <Fact label="Budget per head" value={lead.trip.budget} />
        <Fact label="Offer" value={lead.trip.offer} />
      </dl>

      {lead.message ? <p className="mt-5 whitespace-pre-wrap text-sm">{lead.message}</p> : null}

      <div className="mt-6 grid gap-4">
        <label className="text-sm text-secondary" htmlFor="desk-stage">
          Stage
          <select
            id="desk-stage"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          >
            {statusOptions.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.id}
              </option>
            ))}
          </select>
        </label>
        {hint ? <p className="-mt-2 text-sm text-secondary">{hint}</p> : null}

        <label className="text-sm text-secondary" htmlFor="desk-follow">
          Follow-up
          <input
            id="desk-follow"
            type="date"
            value={followUpOn}
            onChange={(event) => {
              setFollowUpOn(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          />
        </label>
        {overdue ? (
          <p className="-mt-2 text-sm text-accent-dark">
            {followUpOn < today
              ? `Follow-up was due ${formatDay(followUpOn)}.`
              : 'Follow-up is due today.'}
          </p>
        ) : null}

        <label className="text-sm text-secondary" htmlFor="desk-priority">
          Priority
          <select
            id="desk-priority"
            value={priority}
            onChange={(event) => {
              if (isPriority(event.target.value)) setPriority(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          >
            {PRIORITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm text-secondary" htmlFor="desk-assignee">
          Assignee
          <input
            id="desk-assignee"
            value={owner}
            maxLength={80}
            placeholder="Who is looking after this trip"
            onChange={(event) => {
              setOwner(event.target.value)
              setSaved(false)
            }}
            className={fieldClass}
          />
        </label>

        <label className="text-sm text-secondary" htmlFor="desk-notes">
          Desk notes
          <textarea
            id="desk-notes"
            value={notes}
            rows={5}
            maxLength={4000}
            onChange={(event) => {
              setNotes(event.target.value)
              setSaved(false)
            }}
            className={`${fieldClass} py-2`}
          />
        </label>
      </div>

      {saveError ? <p className="mt-4 text-sm text-accent-dark">{saveError}</p> : null}
      {saved && !dirty ? <p className="mt-4 text-sm text-secondary">Saved.</p> : null}

      <button
        type="submit"
        disabled={saving || !dirty}
        className={`${cta} mt-5`}
      >
        {saving ? 'Saving' : 'Save'}
      </button>

      {lead.desk.touches.length > 0 ? (
        <ol className="mt-8 grid gap-3">
          {[...lead.desk.touches].reverse().map((touch) => (
            <li key={touch.at} className="text-sm">
              <p>
                <span className="text-secondary">{formatStamp(touch.at)}</span> {touch.status}
                {touch.owner ? `, ${touch.owner}` : ''}
              </p>
              {touch.note ? <p className="mt-1 text-secondary">{touch.note}</p> : null}
            </li>
          ))}
        </ol>
      ) : null}
    </form>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string | null }) {
  if (!value) return null
  return (
    <div className="min-w-0">
      <dt className="text-secondary">{label}</dt>
      <dd className="truncate">{value}</dd>
    </div>
  )
}
