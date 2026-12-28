import { isLeadType, type LeadType } from '../../shared/crm'

/** The CRM keeps its place in the address bar, so a view can be bookmarked, shared, or reached with Back. */

export const SECTIONS = ['dashboard', 'activity', 'messages', 'pipeline', 'enquiries', 'bookings', 'contacts', 'finance', 'reports', 'people', 'settings', 'trip'] as const
export type Section = (typeof SECTIONS)[number]
export type NavSection = Exclude<Section, 'trip' | 'pipeline'>

export type CrmQuery = {
  section: Section
  view: string
  stage: string
  q: string
  id: string
  due: boolean
  unread: boolean
  soon: boolean
  /** Website enquiries that are close to or past the reply time. */
  late: boolean
  archived: boolean
  /** One kind of enquiry only. */
  type: '' | LeadType
  owner: string
  contact: string
  /** The team member whose work is open, by email. */
  member: string
  trip: string
}

/** Pages whose tabs are kept in `view`. */
const TABBED: readonly Section[] = ['finance', 'settings']

export function readQuery(search: string): CrmQuery {
  const params = new URLSearchParams(search)
  const requested = params.get('section')
  const named = SECTIONS.find((item) => item === requested)
  const trip = params.get('trip') ?? ''
  const type = params.get('type')
  // Older links such as /crm?id=… and /crm?stage=New have no section. They always meant enquiries.
  const fallback: Section = ['id', 'stage', 'due', 'unread', 'q'].some((key) => params.has(key)) ? 'enquiries' : 'dashboard'
  // Pipeline now lives under Reports. Old /crm?section=pipeline links still open that board.
  const pipelineLink = named === 'pipeline' || (named === 'reports' && params.get('view') === 'pipeline')
  return {
    section: pipelineLink ? 'reports' : named === 'trip' && !trip ? 'dashboard' : (named ?? fallback),
    view: pipelineLink ? 'pipeline' : named && TABBED.includes(named) ? (params.get('view') ?? '') : '',
    stage: params.get('stage') ?? '',
    q: params.get('q') ?? '',
    id: params.get('id') ?? '',
    due: params.get('due') === '1',
    unread: params.get('unread') === '1',
    soon: params.get('soon') === '1',
    late: params.get('late') === '1',
    archived: params.get('archived') === '1',
    type: isLeadType(type) ? type : '',
    owner: params.get('owner') ?? '',
    contact: params.get('contact') ?? '',
    member: params.get('member') ?? '',
    trip,
  }
}

export function writeQuery(next: Partial<CrmQuery>): string {
  const params = new URLSearchParams()
  const section = next.section === 'pipeline' ? 'reports' : next.section
  const view = next.section === 'pipeline' || next.view === 'pipeline' ? 'pipeline' : ''
  const tabbed = section && TABBED.includes(section)
  // A record open over the dashboard names it, because a bare id has always meant enquiries.
  if (section && (section !== 'dashboard' || next.id)) params.set('section', section)
  if (section === 'reports' && view) params.set('view', view)
  if (tabbed && next.view) params.set('view', next.view)
  if ((section === 'trip' || section === 'finance') && next.trip) params.set('trip', next.trip)
  if (next.contact) params.set('contact', next.contact)
  if (section === 'people' && next.member) params.set('member', next.member)
  if (next.stage) params.set('stage', next.stage)
  if (next.owner) params.set('owner', next.owner)
  if (next.due) params.set('due', '1')
  if (next.unread) params.set('unread', '1')
  if (next.soon) params.set('soon', '1')
  if (next.late) params.set('late', '1')
  if (next.archived) params.set('archived', '1')
  if (next.type) params.set('type', next.type)
  if (next.q) params.set('q', next.q)
  if (next.id) params.set('id', next.id)
  const query = params.toString()
  return query ? `/crm?${query}` : '/crm'
}
