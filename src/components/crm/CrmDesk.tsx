import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { CircleAlert, CircleCheck } from 'lucide-react'
import { useEffect, useEffectEvent, useMemo, useRef, useState, type CSSProperties } from 'react'
import { buildContacts } from '../../../shared/contacts'
import { archiveReason, isEnquiryStage, ownedBy, replyClock, type CrmLead, type StageId } from '../../../shared/crm'
import { DEFAULT_SETTINGS, type DeskRules } from '../../../shared/settings'
import { brand } from '../../config/brand'
import { DeskMustChangePassword, DeskSignedOut, fetchLeads, fetchLeadsPage, fetchSession, fetchTeamOptions, openLead, saveLead, signOut, type DeskAssignee, type DeskSession, type PortalContact } from '../../lib/crmClient'
import { fullName, isUnread, nameOwners, todayYmd, unreadMessages } from '../../lib/crmFormat'
import { readQuery, writeQuery, type CrmQuery, type NavSection } from '../../lib/crmQuery'
import { onSay, type Toast } from '../../lib/deskToast'
import { navigate, useLocation } from '../../lib/navigate'
import { fetchActivity, markActivityRead, type Activity } from '../../lib/recordClient'
import { ActivityDesk, type ActivityScope } from './ActivityDesk'
import { CommandPalette } from './CommandPalette'
import { ContactsDesk } from './ContactsDesk'
import { AuthLayout, LoginForm, PasswordForm } from './CrmAuth'
import { CrmShell } from './CrmShell'
import { Dashboard } from './Dashboard'
import { DeskAccount } from './DeskAccount'
import { ConfirmDialog, Modal } from './DeskModal'
import { FinanceDesk } from './FinanceDesk'
import { LeadDrawer } from './LeadDrawer'
import { LeadsView } from './LeadsView'
import { MessagesDesk } from './MessagesDesk'
import { NewEnquiryDrawer } from './NewEnquiryDrawer'
import { OutcomeDialog } from './OutcomeDialog'
import { ReportsDesk } from './ReportsDesk'
import { RoleBanner, RoleSwitch } from './RoleSwitch'
import { SettingsDesk } from './SettingsDesk'
import { StaffDesk } from './StaffDesk'
import { TripDesk } from './TripDesk'
import { Button, EmptyState, Notice, Panel, Skeleton } from './ui'

type Gate = 'checking' | 'signed-out' | 'password' | 'failed' | 'open'
const ADMIN_PAGES: readonly string[] = ['people', 'reports', 'finance', 'settings']

const BLANK: CrmQuery = { section: 'dashboard', view: '', stage: '', q: '', id: '', due: false, unread: false, soon: false, late: false, archived: false, type: '', owner: '', contact: '', member: '', trip: '' }
const THEME = {
  '--crm-accent': brand.colors.accent,
  '--crm-on-accent': brand.colors.onAccent,
  '--crm-deep': brand.colors.deep,
  ...Object.fromEntries(Object.entries(brand.colors.bright).map(([hue, value]) => [`--crm-${hue}`, value])),
  '--crm-font-display': brand.fonts.display,
  '--crm-font-body': brand.fonts.body,
} as CSSProperties

/** Sets the brand colours and fonts for everything in the CRM. */
export function CrmDesk() {
  return (
    <div className="desk min-h-dvh" style={THEME}>
      <link rel="stylesheet" href={brand.fonts.href} />
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-crm-panel focus:px-4 focus:py-3">
        Skip to content
      </a>
      <MotionConfig reducedMotion="user">
        <CrmApp />
      </MotionConfig>
    </div>
  )
}

function CrmApp() {
  const location = useLocation()
  const query = useMemo(() => readQuery(new URL(location, 'http://crm.local').search), [location])

  const [gate, setGate] = useState<Gate>('checking')
  const [session, setSession] = useState<DeskSession | null>(null)
  const [stored, setLeads] = useState<CrmLead[] | null>(null)
  const [portalAccounts, setPortalAccounts] = useState<PortalContact[]>([])
  const [truncated, setTruncated] = useState(false)
  const [rules, setRules] = useState<DeskRules>(DEFAULT_SETTINGS.desk)
  const [activity, setActivity] = useState<{ mine: Activity | null; all: Activity | null }>({ mine: null, all: null })
  const [scope, setScope] = useState<ActivityScope>('mine')
  const [activityError, setActivityError] = useState<string | null>(null)
  const [team, setTeam] = useState<DeskAssignee[]>([])
  const leads = useMemo(() => stored && nameOwners(stored, team), [stored, team])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [outcomeMove, setOutcomeMove] = useState<{ id: string; name: string; stage: 'Lost' | 'Cancelled' } | null>(null)
  const [moving, setMoving] = useState<ReadonlySet<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
  useEffect(() => onSay(setToast), [])
  const [tripDirty, setTripDirty] = useState(false)
  const [leaving, setLeaving] = useState<string | null>(null)
  // Where the trip page was opened from, so Back returns there.
  const tripFrom = useRef<string | null>(null)

  /** Shared by every request. Returns true when the reason was a sign-in problem. */
  function locked(reason: unknown): boolean {
    if (reason instanceof DeskSignedOut) lock('signed-out')
    else if (reason instanceof DeskMustChangePassword) lock('password')
    else return false
    return true
  }

  function lock(kind: 'signed-out' | 'password') {
    setPasswordOpen(false)
    setTripDirty(false)
    if (kind === 'signed-out') {
      setSession(null)
      setLeads(null)
    }
    setError(null)
    setGate(kind)
  }

  useEffect(() => {
    let cancelled = false
    async function start() {
      const next = await fetchSession()
      if (cancelled) return
      setSession(next)
      if (next.mustChangePassword) {
        setGate('password')
        return
      }
      setGate('open')
      const [page, members] = await Promise.all([fetchLeadsPage(), fetchTeamOptions().catch(() => [])])
      if (!cancelled) {
        setLeads(page.leads)
        setPortalAccounts(page.accounts)
        setTruncated(page.truncated)
        setRules(page.rules)
        setTeam(members)
      }
    }
    start()
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof DeskSignedOut) setGate('signed-out')
        else if (reason instanceof DeskMustChangePassword) setGate('password')
        else {
          setError(reason instanceof Error ? reason.message : 'Your enquiries could not be loaded.')
          setGate((current) => (current === 'checking' ? 'failed' : current))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), toast.tone === 'ok' ? 4500 : 9000)
    return () => window.clearTimeout(timer)
  }, [toast])

  // ⌘K or Ctrl+K opens search, unless a drawer or dialog already has the keyboard.
  const ready = gate === 'open'

  function loadActivity(which: ActivityScope = scope) {
    return Promise.all([fetchActivity(), which === 'all' ? fetchActivity(true) : null])
      .then(([mine, all]) => {
        setActivity((current) => ({ mine, all: all ?? current.all }))
        setActivityError(null)
      })
      .catch((reason: unknown) => {
        if (!locked(reason)) setActivityError(reason instanceof Error ? reason.message : 'Activity could not be loaded.')
      })
  }
  const refreshActivity = useEffectEvent(() => void loadActivity())

  // Customers act at any time, so look again every minute while the CRM is on screen.
  useEffect(() => {
    if (!ready) return
    const check = () => {
      if (document.visibilityState === 'visible') refreshActivity()
    }
    check()
    const timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', check)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
  }, [ready])

  useEffect(() => {
    if (!ready) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || !(event.metaKey || event.ctrlKey) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      setSearchOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ready])

  function readActivity(ids: string[]) {
    const done = new Set(ids)
    const mark = (list: Activity | null) => (list ? { ...list, events: list.events.map((event) => (done.has(event.id) ? { ...event, read: true } : event)) } : null)
    setActivity((current) => ({ mine: mark(current.mine), all: mark(current.all) }))
    markActivityRead(ids).catch(locked)
  }

  function reload() {
    void loadActivity()
    setLoading(true)
    setError(null)
    Promise.all([fetchLeadsPage(), fetchTeamOptions().catch(() => null)])
      .then(([page, members]) => {
        setLeads(page.leads)
        setPortalAccounts(page.accounts)
        setTruncated(page.truncated)
        setRules(page.rules)
        if (members) setTeam(members)
      })
      .catch((reason: unknown) => {
        if (!locked(reason)) setError(reason instanceof Error ? reason.message : 'Your enquiries could not be loaded.')
      })
      .finally(() => setLoading(false))
  }

  function putLead(lead: CrmLead) {
    // Handing a record to a colleague takes it off your own list.
    if (session && session.role !== 'admin' && lead.desk.owner && !ownedBy(lead.desk, session.viewing ?? session)) {
      setLeads((current) => (current ?? []).filter((item) => item.id !== lead.id))
      setToast({ text: `${fullName(lead)} is now with ${lead.desk.owner}`, tone: 'ok' })
      return
    }
    setLeads((current) => {
      const list = current ?? []
      return list.some((item) => item.id === lead.id)
        ? list.map((item) => (item.id === lead.id ? lead : item))
        : [lead, ...list]
    })
  }

  function leave(to: string) {
    if (tripDirty) setLeaving(to)
    else navigate(to)
  }

  /** Change part of the current view, such as a filter or the open record. */
  function patch(next: Partial<CrmQuery>) {
    const typing = 'q' in next && Object.keys(next).length === 1
    const samePage = !next.section || next.section === query.section
    navigate(writeQuery({ ...query, ...next }), { replace: typing, keepScroll: samePage })
  }

  /** Go to another page. Nothing carries over except what is named. */
  const open = (next: Partial<CrmQuery>) => leave(writeQuery({ ...BLANK, ...next }))

  const select = (id: string) => patch({ id })

  function openTripPage(id: string) {
    tripFrom.current = writeQuery({ ...query, id: '' })
    leave(writeQuery({ section: 'trip', trip: id }))
  }

  async function moveLead(id: string, stage: StageId, reason?: string | null) {
    const before = leads?.find((lead) => lead.id === id)
    if (!before || before.status === stage || moving.has(id)) return
    setMoving((current) => new Set(current).add(id))
    putLead({ ...before, status: stage })
    try {
      // A save replaces the whole record, so start from the newest copy and keep a colleague's edits.
      const fresh = (await fetchLeads()).find((lead) => lead.id === id) ?? before
      putLead(
        await saveLead({
          id,
          status: stage,
          notes: fresh.notes,
          followUpOn: fresh.desk.followUpOn,
          priority: fresh.desk.priority,
          owner: fresh.desk.owner,
          ...(stage === 'Lost' || stage === 'Cancelled' ? { outcomeReason: reason ?? null } : {}),
          expectedUpdatedAt: fresh.updatedAt,
        }),
      )
      setToast({ text: `${fullName(before)} moved to ${stage}`, tone: 'ok' })
    } catch (reasonErr: unknown) {
      putLead(before)
      if (!locked(reasonErr)) setToast({ text: reasonErr instanceof Error ? reasonErr.message : 'The stage did not save.', tone: 'bad' })
    } finally {
      setMoving((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }

  const admin = session?.role === 'admin'
  const section = ADMIN_PAGES.includes(query.section) && !admin ? 'dashboard' : query.section
  const active = useMemo(() => (leads ?? []).filter((lead) => archiveReason(lead, rules) === null), [leads, rules])
  const contacts = useMemo(() => buildContacts(leads ?? [], portalAccounts), [leads, portalAccounts])
  const selected = leads?.find((lead) => lead.id === query.id) ?? null
  const selectedId = selected?.id
  const selectedStatus = selected?.status
  const unopened = selected !== null && !selected.desk.openedAt

  // A record that moves between Enquiries and Bookings takes the list with it.
  useEffect(() => {
    if (!selectedId || !selectedStatus || (section !== 'enquiries' && section !== 'bookings')) return
    const home = isEnquiryStage(selectedStatus) ? 'enquiries' : 'bookings'
    if (home !== section) navigate(writeQuery({ ...query, section: home, stage: '', due: false, late: false }), { replace: true, keepScroll: true })
  }, [query, section, selectedId, selectedStatus])

  // Opening a record marks it read.
  useEffect(() => {
    if (!selectedId || !unopened) return
    let cancelled = false
    openLead(selectedId)
      .then((lead) => {
        if (!cancelled) setLeads((current) => (current ?? []).map((item) => (item.id === lead.id ? lead : item)))
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [selectedId, unopened])

  const endSession = () => void signOut().finally(() => lock('signed-out'))

  if (gate === 'checking') {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center">
        <img src={brand.logo.src} alt="" width={brand.logo.width} height={brand.logo.height} className="h-14 w-auto animate-pulse motion-reduce:animate-none" />
        <span className="sr-only">Loading</span>
      </div>
    )
  }

  if (gate === 'signed-out') {
    return (
      <AuthLayout>
        <LoginForm
          onSuccess={(next) => {
            setSession(next)
            setGate(next.mustChangePassword ? 'password' : 'open')
            if (!next.mustChangePassword) reload()
          }}
        />
      </AuthLayout>
    )
  }

  if (gate === 'password') {
    return (
      <AuthLayout>
        <h1 className="text-[1.6rem] font-semibold sm:text-3xl">Choose your password</h1>
        <p className="mt-1.5 mb-8 text-sm text-crm-soft">Replace the temporary password to continue.</p>
        <PasswordForm
          forced
          onSignedOut={() => lock('signed-out')}
          onChanged={() => {
            setSession((current) => (current ? { ...current, mustChangePassword: false } : current))
            setGate('open')
            reload()
          }}
        />
        <Button variant="ghost" onClick={endSession} className="mt-3 w-full">
          Sign out
        </Button>
      </AuthLayout>
    )
  }

  if (gate === 'failed') {
    return (
      <main id="content" className="flex min-h-dvh items-center justify-center p-6">
        <Panel className="w-full max-w-lg">
          <EmptyState title="We could not open the CRM" body={error ?? 'Check your connection, then try again.'}>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Try again
            </Button>
          </EmptyState>
        </Panel>
      </main>
    )
  }

  // While an admin looks at a member's view, "me" is that member.
  const self = session?.viewing ?? session
  const name = self?.name || self?.email || ''
  const today = todayYmd()
  const rows = leads ?? []
  const owners = team.map((member) => member.name)
  // Enquiries nobody has taken yet go to admins.
  const owed = active
    .filter((lead) => replyClock(lead, rules) && session && (ownedBy(lead.desk, session) || (admin && (!lead.desk.owner || scope === 'all'))))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const newActivity = (activity.mine?.events.filter((event) => !event.read).length ?? 0) + (activity.mine?.paymentsWaiting ? 1 : 0) + owed.length

  /** The sign-in screens for a refused request, or the words to show. */
  const refuse = (reason: unknown, fallback: string) => (locked(reason) ? null : reason instanceof Error ? reason.message : fallback)
  const dropLead = (lead: CrmLead) => {
    setLeads((current) => (current ?? []).filter((item) => item.id !== lead.id))
    setToast({ text: `${fullName(lead)} was deleted. Settings keeps a copy.`, tone: 'ok' })
  }
  const navSection: NavSection = section === 'trip' ? 'bookings' : section === 'pipeline' ? 'reports' : section

  return (
    <CrmShell
      section={navSection}
      unread={active.filter(isUnread).length}
      activity={newActivity}
      messages={unreadMessages(rows)}
      admin={admin}
      onSection={(next) => open({ section: next })}
      onSearch={() => setSearchOpen(true)}
      onNewEnquiry={() => setNewOpen(true)}
      roleSwitch={session?.ownRole === 'admin' ? <RoleSwitch viewing={session.viewing} team={team} blocked={tripDirty} /> : null}
      account={
        <DeskAccount
          fallbackName={session?.name || session?.email || ''}
          onManage={admin ? (next) => open({ section: next }) : null}
          onPassword={() => setPasswordOpen(true)}
          onSignOut={endSession}
          onProfileSaved={(profile) => {
            setSession((current) =>
              current ? { ...current, name: profile.name || current.name, designation: profile.designation } : current,
            )
            void fetchTeamOptions().then(setTeam).catch(() => undefined)
          }}
        />
      }
    >
      {session?.ownRole === 'admin' && session.viewing ? <RoleBanner viewing={session.viewing} self={session.email} /> : null}
      {error && leads ? (
        <div className="mb-4">
          <Notice tone="bad">{error}</Notice>
        </div>
      ) : null}
      {truncated ? (
        <div className="mb-4">
          <Notice tone="warn">Showing the most recent 5,000 records. Older ones are still saved.</Notice>
        </div>
      ) : null}

      {section === 'people' && session ? (
        <StaffDesk email={session.email} member={query.member} leads={rows} active={active} rules={rules} today={today} onMember={(member) => open({ section: 'people', member })} onOpen={open} onLocked={lock} />
      ) : section === 'settings' ? (
        <SettingsDesk view={query.view} refuse={refuse} onView={(view) => patch({ view })} onRules={setRules} onRestored={putLead} />
      ) : section === 'finance' ? (
        <FinanceDesk
          query={query}
          leads={rows}
          refuse={refuse}
          onQuery={patch}
          onGo={(next) => open({ section: 'finance', ...next })}
          onOpenTrip={openTripPage}
          onDirty={setTripDirty}
          onChanged={() => void loadActivity()}
        />
      ) : section === 'activity' ? (
        <ActivityDesk
          activity={scope === 'all' ? activity.all : activity.mine}
          late={owed}
          rules={rules}
          admin={admin}
          scope={scope}
          error={activityError}
          loading={loading}
          onScope={(next) => {
            setScope(next)
            void loadActivity(next)
          }}
          onReload={reload}
          onRead={readActivity}
          onOpenTrip={openTripPage}
          onOpenLead={(id) => open({ section: 'enquiries', id })}
          onPayments={() => open({ section: 'finance', view: 'payments' })}
        />
      ) : section === 'reports' && leads ? (
        <ReportsDesk
          leads={rows}
          active={active}
          query={query}
          today={today}
          loading={loading}
          moving={moving}
          onQuery={patch}
          onReload={reload}
          onSelect={select}
          onMove={(id, stage) => {
            const lead = rows.find((item) => item.id === id)
            if (lead && lead.status !== stage && (stage === 'Lost' || stage === 'Cancelled')) {
              setOutcomeMove({ id, name: fullName(lead), stage })
              return
            }
            void moveLead(id, stage)
          }}
        />
      ) : section === 'trip' ? (
        <TripDesk
          key={query.trip}
          leadId={query.trip}
          contacts={contacts}
          admin={admin}
          onInvoice={(id) => open({ section: 'finance', view: 'invoices', ...(id ? { id } : { trip: query.trip, id: 'new' }) })}
          onBack={() => leave(tripFrom.current ?? writeQuery({ section: 'bookings' }))}
          onLead={putLead}
          onLocked={lock}
          onDirty={setTripDirty}
          onOpenLead={(id) => open({ section: 'bookings', id })}
        />
      ) : leads === null ? (
        error ? (
          <Panel>
            <EmptyState title="Your records could not be loaded" body={error}>
              <Button variant="primary" busy={loading} onClick={reload}>
                Try again
              </Button>
            </EmptyState>
          </Panel>
        ) : (
          <div role="status" aria-label="Loading" className="grid gap-4">
            <Skeleton className="h-10 w-56" />
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
              <Skeleton className="h-36" />
            </div>
            <Skeleton className="h-96" />
          </div>
        )
      ) : section === 'dashboard' ? (
        <Dashboard leads={active} rules={rules} name={name} today={today} loading={loading} admin={admin} onQuery={open} onReload={reload} onSelect={select} onOpenTrip={openTripPage} />
      ) : section === 'messages' ? (
        <MessagesDesk
          leads={rows}
          query={query}
          loading={loading}
          onQuery={patch}
          onReload={reload}
          onLead={putLead}
          onOpenTrip={openTripPage}
          onLocked={lock}
        />
      ) : section === 'contacts' ? (
        <ContactsDesk
          leads={rows}
          portalAccounts={portalAccounts}
          query={query}
          loading={loading}
          onQuery={patch}
          onReload={reload}
          onSelect={(contact) => patch({ contact })}
          onOpenEnquiry={(id) => {
            const lead = rows.find((item) => item.id === id)
            open({ section: lead && !isEnquiryStage(lead.status) ? 'bookings' : 'enquiries', id })
          }}
          onOpenTrip={openTripPage}
          onLead={putLead}
          onLocked={lock}
        />
      ) : section === 'enquiries' || section === 'bookings' ? (
        <LeadsView
          key={section}
          kind={section}
          leads={rows}
          rules={rules}
          query={query}
          today={today}
          loading={loading}
          onQuery={patch}
          onReload={reload}
          onSelect={select}
          onOpenTrip={openTripPage}
          onNewEnquiry={section === 'enquiries' ? () => setNewOpen(true) : undefined}
        />
      ) : null}

      {searchOpen ? (
        <CommandPalette
          leads={rows}
          contacts={contacts}
          admin={admin}
          onOpen={open}
          onNewEnquiry={() => setNewOpen(true)}
          onClose={() => setSearchOpen(false)}
        />
      ) : null}

      {newOpen ? (
        <NewEnquiryDrawer
          me={self?.name ?? ''}
          owners={owners}
          onClose={() => setNewOpen(false)}
          onCreated={(lead) => {
            putLead(lead)
            setToast({ text: `${fullName(lead)} added to Enquiries`, tone: 'ok' })
          }}
          onLocked={lock}
        />
      ) : null}

      {outcomeMove ? (
        <OutcomeDialog
          stage={outcomeMove.stage}
          name={outcomeMove.name}
          onClose={() => setOutcomeMove(null)}
          onConfirm={(reason) => {
            const target = outcomeMove
            setOutcomeMove(null)
            void moveLead(target.id, target.stage, reason)
          }}
        />
      ) : null}

      {selected && section !== 'trip' && section !== 'people' && (section !== 'reports' || query.view === 'pipeline') && section !== 'contacts' && section !== 'messages' && section !== 'finance' && section !== 'settings' && section !== 'activity' ? (
        <LeadDrawer
          key={selected.id}
          lead={selected}
          today={today}
          me={self?.name ?? ''}
          owners={owners}
          rules={rules}
          admin={admin}
          onClose={() => patch({ id: '' })}
          onLead={putLead}
          onRemoved={dropLead}
          onOpenTrip={openTripPage}
          onLocked={lock}
        />
      ) : null}

      {passwordOpen ? (
        <Modal title="Change password" onClose={() => setPasswordOpen(false)}>
          <PasswordForm
            onSignedOut={() => lock('signed-out')}
            onChanged={() => {
              setPasswordOpen(false)
              setToast({ text: 'Password changed', tone: 'ok' })
            }}
          />
        </Modal>
      ) : null}

      {leaving !== null ? (
        <ConfirmDialog
          title="Leave without saving?"
          body="Your changes to this trip have not been saved."
          action="Leave"
          danger
          onClose={() => setLeaving(null)}
          onConfirm={() => {
            setLeaving(null)
            setTripDirty(false)
            navigate(leaving)
          }}
        />
      ) : null}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-28 z-40 flex justify-center lg:bottom-8">
        <AnimatePresence>
          {toast ? (
            <motion.p
              key={toast.text}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97, transition: { duration: 0.16 } }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`pointer-events-auto absolute bottom-0 flex max-w-[min(100%,34rem)] items-center gap-3 rounded-2xl py-3 pr-5 pl-4 text-sm font-medium text-white shadow-crm-float ${toast.tone === 'bad' ? 'bg-crm-bad' : 'bg-crm-ink'}`}
            >
              {toast.tone === 'ok' ? (
                <CircleCheck className="size-5 shrink-0 text-(--crm-leaf)" aria-hidden />
              ) : (
                <CircleAlert className={`size-5 shrink-0 ${toast.tone === 'warn' ? 'text-(--crm-mango)' : ''}`} aria-hidden />
              )}
              {toast.text}
            </motion.p>
          ) : null}
        </AnimatePresence>
      </div>
    </CrmShell>
  )
}
