import { CalendarCheck, ChartNoAxesColumn, Inbox, LayoutDashboard, MessagesSquare, Users, UsersRound, type LucideIcon } from 'lucide-react'
import type { CrmHue } from '../config/brand'
import type { NavSection } from './crmQuery'

export type CrmPage = { id: NavSection; label: string; icon: LucideIcon; adminOnly?: boolean; hue: CrmHue }

/** Every page in the CRM, in menu order. The sidebar, phone bar and search share it. */
export const CRM_PAGES: CrmPage[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, hue: 'coral' },
  { id: 'messages', label: 'Messages', icon: MessagesSquare, hue: 'orchid' },
  { id: 'enquiries', label: 'Enquiries', icon: Inbox, hue: 'mango' },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck, hue: 'leaf' },
  { id: 'contacts', label: 'Contacts', icon: Users, hue: 'lagoon' },
  { id: 'reports', label: 'Reports', icon: ChartNoAxesColumn, hue: 'violet', adminOnly: true },
  { id: 'people', label: 'Team', icon: UsersRound, hue: 'coral', adminOnly: true },
]
