/** The CRM keeps its place in the address bar, so a view can be bookmarked, shared, or reached with Back. */

export const SECTIONS = ['dashboard', 'messages', 'pipeline', 'enquiries', 'bookings', 'contacts', 'people', 'trip'] as const
export type Section = (typeof SECTIONS)[number]
export type NavSection = Exclude<Section, 'trip'>

export type CrmQuery = {
  section: Section
  stage: string
  q: string
  id: string
  due: boolean
  unread: boolean
  soon: boolean
  owner: string
  contact: string
  trip: string
}

export function readQuery(search: string): CrmQuery {
  const params = new URLSearchParams(search)
  const named = SECTIONS.find((item) => item === params.get('section'))
  const trip = params.get('trip') ?? ''
  // Older links such as /crm?id=… and /crm?stage=New have no section. They always meant enquiries.
  const fallback: Section = ['id', 'stage', 'due', 'unread', 'q'].some((key) => params.has(key)) ? 'enquiries' : 'dashboard'
  return {
    section: named === 'trip' && !trip ? 'dashboard' : (named ?? fallback),
    stage: params.get('stage') ?? '',
    q: params.get('q') ?? '',
    id: params.get('id') ?? '',
    due: params.get('due') === '1',
    unread: params.get('unread') === '1',
    soon: params.get('soon') === '1',
    owner: params.get('owner') ?? '',
    contact: params.get('contact') ?? '',
    trip,
  }
}

export function writeQuery(next: Partial<CrmQuery>): string {
  const params = new URLSearchParams()
  // A record open over the dashboard names it, because a bare id has always meant enquiries.
  if (next.section && (next.section !== 'dashboard' || next.id)) params.set('section', next.section)
  if (next.section === 'trip' && next.trip) params.set('trip', next.trip)
  if (next.contact) params.set('contact', next.contact)
  if (next.stage) params.set('stage', next.stage)
  if (next.owner) params.set('owner', next.owner)
  if (next.due) params.set('due', '1')
  if (next.unread) params.set('unread', '1')
  if (next.soon) params.set('soon', '1')
  if (next.q) params.set('q', next.q)
  if (next.id) params.set('id', next.id)
  const query = params.toString()
  return query ? `/crm?${query}` : '/crm'
}
