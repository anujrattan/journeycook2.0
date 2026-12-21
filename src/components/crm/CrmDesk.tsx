import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { buildContacts } from '../../../shared/contacts'
import { isEnquiryStage, type CrmLead, type StageId } from '../../../shared/crm'
import { brand } from '../../config/brand'
import { DeskMustChangePassword, DeskSignedOut, fetchLeads, fetchLeadsPage, fetchSession, fetchTeamOptions, openLead, saveLead, signOut, type DeskAssignee, type DeskSession, type PortalContact } from '../../lib/crmClient'
import { fullName, isUnread, todayYmd, unreadMessages } from '../../lib/crmFormat'
import { readQuery, writeQuery, type CrmQuery, type NavSection } from '../../lib/crmQuery'
import { navigate, useLocation } from '../../lib/navigate'
import { ContactsDesk } from './ContactsDesk'
import { AuthLayout, LoginForm, PasswordForm } from './CrmAuth'
import { CrmShell } from './CrmShell'
import { Dashboard } from './Dashboard'
import { DeskAccount } from './DeskAccount'
import { ConfirmDialog, Modal } from './DeskModal'
import { LeadDrawer } from './LeadDrawer'
import { LeadsView } from './LeadsView'
import { MessagesDesk } from './MessagesDesk'
import { NewEnquiryDrawer } from './NewEnquiryDrawer'
import { OutcomeDialog } from './OutcomeDialog'
import { PipelineBoard } from './PipelineBoard'
import { StaffDesk } from './StaffDesk'
import { TripDesk } from './TripDesk'
import { Button, EmptyState, Notice, Panel, Skeleton } from './ui'

type Gate = 'checking' | 'signed-out' | 'password' | 'failed' | 'open'
type Toast = { text: string; tone: 'ok' | 'bad' }

const BLANK: CrmQuery = { section: 'dashboard', stage: '', q: '', id: '', due: false, unread: false, soon: false, owner: '', contact: '', trip: '' }
const THEME = { '--crm-accent': brand.colors.accent, '--crm-on-accent': brand.colors.onAccent } as CSSProperties

/** Sets the brand colours for everything in the CRM. */
export function CrmDesk() {
  return (
    <div className="desk min-h-dvh" style={THEME}>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-crm-panel focus:px-4 focus:py-3">
        Skip to content
      </a>
      <CrmApp />
    </div>
  )
}

function CrmApp() {
  const location = useLocation()
  const query = useMemo(() => readQuery(new URL(location, 'http://crm.local').search), [location])

  const [gate, setGate] = useState<Gate>('checking')
  const [session, setSession] = useState<DeskSession | null>(null)
  const [leads, setLeads] = useState<CrmLead[] | null>(null)
  const [portalAccounts, setPortalAccounts] = useState<PortalContact[]>([])
  const [truncated, setTruncated] = useState(false)
  const [team, setTeam] = useState<DeskAssignee[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [newOpen, setNewOpen] = useState(false)
  const [outcomeMove, setOutcomeMove] = useState<{ id: string; name: string; stage: 'Lost' | 'Cancelled' } | null>(null)
  const [moving, setMoving] = useState<ReadonlySet<string>>(new Set())
  const [toast, setToast] = useState<Toast | null>(null)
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
    const timer = window.setTimeout(() => setToast(null), toast.tone === 'bad' ? 8000 : 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  function reload() {
    setLoading(true)
    setError(null)
    Promise.all([fetchLeadsPage(), fetchTeamOptions().catch(() => null)])
      .then(([page, members]) => {
        setLeads(page.leads)
        setPortalAccounts(page.accounts)
        setTruncated(page.truncated)
        if (members) setTeam(members)
      })
      .catch((reason: unknown) => {
        if (!locked(reason)) setError(reason instanceof Error ? reason.message : 'Your enquiries could not be loaded.')
      })
      .finally(() => setLoading(false))
  }

  function putLead(lead: CrmLead) {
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
  const section = query.section === 'people' && !admin ? 'dashboard' : query.section
  const contacts = useMemo(() => buildContacts(leads ?? [], portalAccounts), [leads, portalAccounts])
  const selected = leads?.find((lead) => lead.id === query.id) ?? null
  const selectedId = selected?.id
  const selectedStatus = selected?.status
  const unopened = selected !== null && !selected.desk.openedAt

  // A record that moves between Enquiries and Bookings takes the list with it.
  useEffect(() => {
    if (!selectedId || !selectedStatus || (section !== 'enquiries' && section !== 'bookings')) return
    const home = isEnquiryStage(selectedStatus) ? 'enquiries' : 'bookings'
    if (home !== section) navigate(writeQuery({ ...query, section: home, stage: '', due: false }), { replace: true, keepScroll: true })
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
        <h1 className="text-2xl font-bold tracking-tight">Choose your password</h1>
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

  const name = session?.name || session?.email || ''
  const today = todayYmd()
  const rows = leads ?? []
  const owners = [
    ...new Set([
      ...(session?.name ? [session.name] : []),
      ...team.map((member) => member.name),
      ...rows.flatMap((lead) => lead.desk.owner ?? []),
    ]),
  ].sort((a, b) => a.localeCompare(b))
  const navSection: NavSection = section === 'trip' ? 'bookings' : section

  return (
    <CrmShell
      section={navSection}
      unread={rows.filter(isUnread).length}
      messages={unreadMessages(rows)}
      admin={admin}
      onSection={(next) => open({ section: next })}
      account={
        <DeskAccount
          fallbackName={name}
          onTeam={admin ? () => open({ section: 'people' }) : null}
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
      {error && leads ? (
        <div className="mb-4">
          <Notice tone="bad">{error}</Notice>
        </div>
      ) : null}
      {truncated ? (
        <div className="mb-4">
          <Notice tone="warn">Showing the most recent 5,000 records. Export or archive older enquiries to see everything.</Notice>
        </div>
      ) : null}

      {section === 'people' && session ? (
        <StaffDesk email={session.email} onLocked={lock} />
      ) : section === 'trip' ? (
        <TripDesk
          key={query.trip}
          leadId={query.trip}
          contacts={contacts}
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
            <Skeleton className="h-9 w-56" />
            <Skeleton className="h-28" />
            <Skeleton className="h-96" />
          </div>
        )
      ) : section === 'dashboard' ? (
        <Dashboard leads={rows} name={name} today={today} loading={loading} onQuery={open} onReload={reload} onSelect={select} onOpenTrip={openTripPage} />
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
      ) : section === 'pipeline' ? (
        <PipelineBoard
          leads={rows}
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

      {newOpen ? (
        <NewEnquiryDrawer
          me={session?.name ?? ''}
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

      {selected && section !== 'trip' && section !== 'people' && section !== 'contacts' && section !== 'messages' ? (
        <LeadDrawer
          key={selected.id}
          lead={selected}
          today={today}
          me={session?.name ?? ''}
          owners={owners}
          onClose={() => patch({ id: '' })}
          onLead={putLead}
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

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-20 z-40 flex justify-center lg:bottom-6">
        {toast ? (
          <p className={`crm-pop pointer-events-auto rounded-lg px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_rgb(20_27_43/0.28)] ${toast.tone === 'bad' ? 'bg-crm-bad' : 'bg-crm-ink'}`}>
            {toast.text}
          </p>
        ) : null}
      </div>
    </CrmShell>
  )
}
