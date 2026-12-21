import { CalendarCheck, Columns3, ExternalLink, Inbox, LayoutDashboard, MessagesSquare, Users, UsersRound, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { brand } from '../../config/brand'
import { cx } from '../../lib/crmFormat'
import { writeQuery, type NavSection } from '../../lib/crmQuery'

type Item = { id: NavSection; label: string; icon: LucideIcon; adminOnly?: boolean }

const NAV: Item[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'messages', label: 'Messages', icon: MessagesSquare },
  { id: 'pipeline', label: 'Pipeline', icon: Columns3 },
  { id: 'enquiries', label: 'Enquiries', icon: Inbox },
  { id: 'bookings', label: 'Bookings', icon: CalendarCheck },
  { id: 'contacts', label: 'Contacts', icon: Users },
  { id: 'people', label: 'Team', icon: UsersRound, adminOnly: true },
]

export function CrmShell({
  section,
  unread,
  messages,
  admin,
  account,
  onSection,
  children,
}: {
  section: NavSection
  unread: number
  /** Traveler messages waiting for a reply. */
  messages: number
  admin: boolean
  account: ReactNode
  onSection: (section: NavSection) => void
  children: ReactNode
}) {
  const items = NAV.filter((item) => admin || !item.adminOnly)
  const badge = (item: Item) => (item.id === 'enquiries' ? unread : item.id === 'messages' ? messages : 0)
  const badgeWord = (item: Item) => (item.id === 'messages' ? 'waiting for a reply' : 'unread')

  function link(item: Item, className: string, inner: ReactNode) {
    return (
      <a
        key={item.id}
        href={writeQuery({ section: item.id })}
        aria-current={section === item.id ? 'page' : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
          event.preventDefault()
          onSection(item.id)
        }}
        className={className}
      >
        {inner}
      </a>
    )
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-crm-line bg-crm-panel lg:flex">
        <div className="flex h-20 items-center px-5">
          <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="h-14 w-auto max-w-full object-contain object-left" />
        </div>
        <nav className="grid gap-0.5 px-3 pt-2" aria-label="CRM">
          {items.map((item) =>
            link(
              item,
              cx(
                'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-150',
                section === item.id ? 'bg-crm-accent-soft font-bold text-crm-accent-strong' : 'font-medium text-crm-soft hover:bg-crm-sunken hover:text-crm-ink',
              ),
              <>
                <item.icon className="size-[18px] shrink-0" aria-hidden />
                {item.label}
                {badge(item) > 0 ? (
                  <span className="ml-auto rounded-full bg-crm-accent px-2 py-0.5 text-[11px] font-bold text-crm-on-accent tabular-nums">
                    {badge(item)}
                    <span className="sr-only"> {badgeWord(item)}</span>
                  </span>
                ) : null}
              </>,
            ),
          )}
        </nav>
        <div className="mt-auto border-t border-crm-line p-3">
          {brand.websiteUrl ? (
            <a
              href={brand.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="mb-1 flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium text-crm-soft transition-colors duration-150 hover:bg-crm-sunken hover:text-crm-ink"
            >
              <ExternalLink className="size-[18px]" aria-hidden />
              View website
            </a>
          ) : null}
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-crm-line bg-crm-panel px-4 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 lg:invisible">
            <span aria-hidden className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-crm-accent text-xs font-bold text-crm-on-accent">
              {brand.monogram}
            </span>
            <span className="truncate text-sm font-bold">{brand.name}</span>
          </div>
          {account}
        </header>
        <main id="content" tabIndex={-1} className="mx-auto max-w-[88rem] px-4 pt-6 pb-28 outline-none lg:px-8 lg:pt-8 lg:pb-16">
          {children}
        </main>
      </div>

      <nav
        aria-label="CRM"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t border-crm-line bg-crm-panel pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items
          .filter((item) => !item.adminOnly)
          .map((item) =>
            link(
              item,
              cx('relative flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 text-[10.5px] sm:text-[11px]', section === item.id ? 'font-bold text-crm-accent' : 'font-medium text-crm-soft'),
              <>
                <span className="relative">
                  <item.icon className="size-5" aria-hidden />
                  {badge(item) > 0 ? <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-crm-bad ring-2 ring-crm-panel" aria-hidden /> : null}
                </span>
                {item.label}
                {badge(item) > 0 ? <span className="sr-only">, {badge(item)} {badgeWord(item)}</span> : null}
              </>,
            ),
          )}
      </nav>
    </div>
  )
}
