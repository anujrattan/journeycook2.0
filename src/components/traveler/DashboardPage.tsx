import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { TravelerTrip } from '../../../shared/journey'
import { findPackage, type TravelPackage } from '../../data/catalog'
import { navigate, useLocation } from '../../lib/navigate'
import {
  loadDashboardData,
  openTripLink,
  toggleSavedItem,
  travelerSignOut,
  TravelerSignedOut,
  useTravelerAuth,
  type TravelerEnquiry,
} from '../../lib/travelerClient'
import { TravelersTab } from './dashboard/TravelersTab'
import { DocumentsVaultTab } from './DocumentsVault'
import { TravelerShell, TravelerShellSkeleton, type DashboardTab } from './TravelerShell'
import { buildAttention, type AttentionItem } from './dashboard/attention'
import { EnquiriesTab } from './dashboard/EnquiriesTab'
import { OverviewTab, type SetupItem } from './dashboard/OverviewTab'
import { ProfileTab } from './dashboard/ProfileTab'
import { SavedTab } from './dashboard/SavedTab'
import { TripsTab } from './dashboard/TripsTab'
import { sortTrips } from './dashboard/tripMeta'
import { Toasts, type ToastMessage } from './dashboard/ui'

type Tab = DashboardTab

const TAB_LABELS: Record<Tab, string> = {
  overview: 'Overview',
  trips: 'My trips',
  enquiries: 'Enquiries',
  saved: 'Saved & compare',
  documents: 'Documents',
  travelers: 'Travelers',
  profile: 'Profile',
}

const VALID_TABS: readonly Tab[] = ['overview', 'trips', 'enquiries', 'saved', 'documents', 'travelers', 'profile']

/** Refetch trips when the traveler returns to the tab, at most this often. */
const REFRESH_AFTER_MS = 60_000

/** Login link that brings the traveler back to the page they were on. */
function loginHref(): string {
  const url = new URL(window.location.href)
  url.searchParams.delete('token')
  return `/login?next=${encodeURIComponent(url.pathname + url.search)}`
}

function tabHref(tab: Tab, tripId?: string): string {
  if (tab === 'overview') return '/dashboard'
  return tripId ? `/dashboard?tab=${tab}&trip=${encodeURIComponent(tripId)}` : `/dashboard?tab=${tab}`
}

export function DashboardPage({ token, initialTab }: { token: string; initialTab: string }) {
  const auth = useTravelerAuth()
  const location = useLocation()
  // The URL is the source of truth, so links, refresh and the back button all work.
  const tab: Tab = VALID_TABS.includes(initialTab as Tab) ? (initialTab as Tab) : 'overview'
  const params = new URLSearchParams(location.split('?')[1] ?? '')
  const selectedTripId = params.get('trip') ?? ''
  // The Travelers page links straight to one person's documents.
  const holderParam = params.get('holder') ?? 'self'

  const [tokenHandled, setTokenHandled] = useState(!token)
  const [trips, setTrips] = useState<TravelerTrip[] | null>(null)
  const [enquiries, setEnquiries] = useState<TravelerEnquiry[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const toastId = useRef(0)
  const lastLoad = useRef(0)

  const pushToast = useCallback((tone: ToastMessage['tone'], text: string, action?: ToastMessage['action']) => {
    toastId.current += 1
    const id = toastId.current
    setToasts((current) => [...current.filter((item) => item.text !== text).slice(-2), { id, tone, text, action }])
  }, [])
  const dismissToast = useCallback((id: number) => setToasts((current) => current.filter((item) => item.id !== id)), [])
  const notify = useCallback((text: string) => pushToast('ok', text), [pushToast])
  const fail = useCallback((text: string | null) => {
    if (text) pushToast('error', text)
  }, [pushToast])

  // Exchange emailed magic-link tokens transparently on arrival.
  useEffect(() => {
    if (!token) return
    let cancelled = false
    openTripLink(token)
      .then(() => {
        if (cancelled) return
        setTokenHandled(true)
        navigate('/dashboard?tab=trips', { replace: true })
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        pushToast('error', reason instanceof Error ? reason.message : 'That link has expired. Please sign in.')
        setTokenHandled(true)
        navigate('/login', { replace: true })
      })
    return () => {
      cancelled = true
    }
  }, [token, pushToast])

  // Redirect signed-out visitors to /login once the session check resolves.
  useEffect(() => {
    if (!tokenHandled || !auth.ready) return
    if (!auth.email) navigate(loginHref(), { replace: true })
  }, [tokenHandled, auth.ready, auth.email])

  const load = useCallback(async () => {
    lastLoad.current = Date.now()
    try {
      const data = await loadDashboardData()
      setTrips(data.trips)
      setEnquiries(data.enquiries)
      setLoadError(null)
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) {
        navigate(loginHref(), { replace: true })
        return
      }
      setLoadError(reason instanceof Error ? reason.message : 'Could not load your dashboard.')
      setTrips((current) => current ?? [])
    }
  }, [])

  // Fetch trips & enquiries for the verified traveler email.
  useEffect(() => {
    if (!tokenHandled || !auth.email) return
    let cancelled = false
    loadDashboardData()
      .then((data) => {
        if (cancelled) return
        lastLoad.current = Date.now()
        setTrips(data.trips)
        setEnquiries(data.enquiries)
        setLoadError(null)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        if (reason instanceof TravelerSignedOut) {
          navigate(loginHref(), { replace: true })
          return
        }
        setLoadError(reason instanceof Error ? reason.message : 'Could not load your dashboard.')
        setTrips([])
      })
    return () => {
      cancelled = true
    }
  }, [tokenHandled, auth.email])

  // Pick up new advisor replies and status changes when the traveler comes back to the tab.
  useEffect(() => {
    if (!auth.email) return
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoad.current > REFRESH_AFTER_MS) void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [auth.email, load])

  const allTrips = useMemo(() => sortTrips(trips ?? []), [trips])

  const attention = useMemo(
    () => buildAttention(allTrips, auth.companions, auth.documents),
    [allTrips, auth.companions, auth.documents],
  )

  const recentPackages = useMemo(
    () =>
      auth.recent
        .filter((item) => item.kind === 'package')
        .map((item) => findPackage(item.slug))
        .filter((item): item is TravelPackage => Boolean(item)),
    [auth.recent],
  )

  const setupChecklist = useMemo<SetupItem[]>(() => {
    const selfDocs = auth.documents.filter((doc) => (doc.holderId || 'self') === 'self')
    const has = (kind: string) => selfDocs.some((doc) => doc.kind === kind)
    return [
      { key: 'phone', label: 'Add your phone number', done: Boolean(auth.profile?.phone), target: 'profile' },
      { key: 'emergency', label: 'Save an emergency contact', done: Boolean(auth.profile?.emergencyName && auth.profile?.emergencyPhone), target: 'profile' },
      { key: 'id', label: 'Upload a government ID', done: has('national_id'), target: 'documents' },
      { key: 'passport', label: 'Upload passport (front & back)', done: has('passport_front') && has('passport_back'), target: 'documents' },
    ]
  }, [auth.profile, auth.documents])

  const openEnquiries = useMemo(
    () => enquiries.filter((item) => !['Completed', 'Lost', 'Cancelled'].includes(item.status)).length,
    [enquiries],
  )

  const switchTab = useCallback((next: Tab) => navigate(tabHref(next)), [])
  const openTrip = useCallback((id: string) => navigate(tabHref('trips', id)), [])

  const onAttention = useCallback(
    (item: AttentionItem) => (item.tripId ? openTrip(item.tripId) : switchTab(item.targetTab)),
    [openTrip, switchTab],
  )

  const signOut = useCallback(() => {
    void travelerSignOut().finally(() => navigate('/', { replace: true }))
  }, [])

  function removeSaved(kind: 'package' | 'destination', slug: string, title: string) {
    toggleSavedItem(kind, slug)
      .then(() =>
        pushToast('ok', `${title} removed from saved.`, {
          label: 'Undo',
          run: () => {
            toggleSavedItem(kind, slug).catch((reason: unknown) => fail(reason instanceof Error ? reason.message : 'Could not restore it.'))
          },
        }),
      )
      .catch((reason: unknown) => {
        if (reason instanceof TravelerSignedOut) return navigate(loginHref(), { replace: true })
        fail(reason instanceof Error ? reason.message : 'Could not update saved items.')
      })
  }

  if (!tokenHandled || !auth.ready || !auth.email) {
    return <TravelerShellSkeleton />
  }

  const fromEmail = auth.email.split(/[@._+\d-]/).find(Boolean) ?? 'traveler'
  // Someone who came in on a link has no profile yet, but the advisor put their name on the trip.
  const onTrip = allTrips.find((trip) => trip.myProfile?.name)?.myProfile?.name ?? ''
  const displayName = auth.profile?.firstName || auth.profile?.name || onTrip.split(' ')[0] || fromEmail.charAt(0).toUpperCase() + fromEmail.slice(1)
  const fullDisplayName = auth.profile?.name || onTrip || displayName

  return (
    <TravelerShell
      tab={tab}
      title={TAB_LABELS[tab]}
      name={fullDisplayName}
      email={auth.email}
      isDemo={Boolean(auth.profile?.isDemo)}
      counts={{
        actions: attention.length,
        trips: allTrips.length,
        enquiries: openEnquiries,
        saved: auth.saved.length,
        documents: auth.documents.length,
        travelers: auth.companions.length,
      }}
      onTab={switchTab}
      onSignOut={signOut}
    >
      {tab === 'overview' ? (
        <OverviewTab
          name={displayName}
          trips={allTrips}
          tripsLoading={trips === null}
          enquiries={enquiries}
          attention={attention}
          setup={setupChecklist}
          savedCount={auth.saved.length}
          documentCount={auth.documents.length + allTrips.reduce((sum, trip) => sum + trip.documents.length, 0)}
          travelerCount={auth.companions.length}
          recentPackages={recentPackages}
          savedSlugs={auth.saved.map((item) => item.slug)}
          onOpenTrip={openTrip}
          onTab={switchTab}
          onAttention={onAttention}
          onNotice={notify}
        />
      ) : null}

      {tab === 'trips' ? (
        <TripsTab
          trips={allTrips}
          loading={trips === null}
          loadError={loadError}
          selectedId={selectedTripId}
          email={auth.email}
          onRetry={() => {
            setLoadError(null)
            setTrips(null)
            void load()
          }}
          onSelect={(id) => navigate(id ? tabHref('trips', id) : tabHref('trips'))}
          onUpdated={(updated, message) => {
            setTrips((current) => (current ?? []).map((item) => (item.id === updated.id ? updated : item)))
            notify(message)
          }}
          onError={fail}
          onNotice={notify}
        />
      ) : null}

      {tab === 'enquiries' ? (
        <EnquiriesTab enquiries={enquiries} loading={trips === null} email={auth.email} onOpenTrip={openTrip} />
      ) : null}

      {tab === 'saved' ? <SavedTab saved={auth.saved} recent={auth.recent} onRemove={removeSaved} /> : null}

      {tab === 'documents' ? (
        <DocumentsVaultTab
          key={holderParam}
          initialHolder={holderParam}
          trips={allTrips}
          documents={auth.documents}
          profile={auth.profile}
          companions={auth.companions}
          onNotice={notify}
          onError={fail}
        />
      ) : null}

      {tab === 'travelers' ? (
        <TravelersTab knownAs={onTrip} profile={auth.profile} companions={auth.companions} documents={auth.documents} onSaved={notify} onError={fail} />
      ) : null}

      {tab === 'profile' ? (
        <ProfileTab key={auth.profile?.email ?? 'profile'} onSaved={notify} onError={fail} onSignOut={signOut} />
      ) : null}

      <Toasts items={toasts} onDismiss={dismissToast} />
    </TravelerShell>
  )
}
