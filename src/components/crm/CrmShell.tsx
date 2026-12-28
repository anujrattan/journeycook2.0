import { motion } from 'framer-motion'
import { Bell, ExternalLink, Plus, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import { brand } from '../../config/brand'
import { cx } from '../../lib/crmFormat'
import { CRM_PAGES, type CrmPage } from '../../lib/crmPages'
import { writeQuery, type NavSection } from '../../lib/crmQuery'
import { Button, Highlight, IconButton } from './ui'

export function CrmShell({
  section,
  unread,
  messages,
  activity,
  admin,
  account,
  roleSwitch,
  onSection,
  onSearch,
  onNewEnquiry,
  children,
}: {
  section: NavSection
  unread: number
  /** Traveler messages waiting for a reply. */
  messages: number
  /** Unread activity on this person's trips, plus anything late. */
  activity: number
  admin: boolean
  account: ReactNode
  /** Lets an admin see the CRM as another role. */
  roleSwitch: ReactNode
  onSection: (section: NavSection) => void
  onSearch: () => void
  onNewEnquiry: () => void
  children: ReactNode
}) {
  const items = CRM_PAGES.filter((item) => admin || !item.adminOnly)
  const badge = (item: CrmPage) => (item.id === 'enquiries' ? unread : item.id === 'messages' ? messages : item.id === 'activity' ? activity : 0)
  const badgeWord = (item: CrmPage) => (item.id === 'messages' ? 'waiting for a reply' : item.id === 'activity' ? 'to look at' : 'unread')

  function link(item: CrmPage, className: string, inner: ReactNode) {
    return (
      <a
        key={item.id}
        data-hue={item.hue}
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

  function sideLink(item: CrmPage) {
    const here = section === item.id
    return link(
      item,
      cx(
        'group relative isolate flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-200',
        here ? 'text-white' : 'text-white/75 hover:bg-white/8 hover:text-white',
      ),
      <>
        {here ? <Highlight id="crm-nav" className="rounded-xl bg-white/12 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" /> : null}
        <item.icon className={cx('size-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110 motion-reduce:group-hover:scale-100', here ? 'text-crm-hue' : 'text-white/70')} strokeWidth={1.8} aria-hidden />
        {item.label}
        {badge(item) > 0 ? (
          <span
            className={cx(
              'ml-auto min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums',
              'bg-crm-hue text-crm-deep',
            )}
          >
            {badge(item)}
            <span className="sr-only"> {badgeWord(item)}</span>
          </span>
        ) : null}
      </>,
    )
  }

  const hue = CRM_PAGES.find((item) => item.id === section)?.hue
  const manage = items.filter((item) => item.adminOnly)

  return (
    <div className="relative isolate min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div data-hue={hue} className="crm-glow pointer-events-none fixed -top-72 -right-40 -z-10 h-[44rem] w-[72rem] max-w-[160vw]" aria-hidden />
      {/* layoutRoot keeps the sliding highlight right when the page behind has scrolled. */}
      <motion.aside layoutRoot className="sticky top-0 hidden h-dvh p-3 pr-0 lg:block">
        <div className="flex h-full flex-col overflow-y-auto rounded-[1.25rem] bg-crm-deep bg-[radial-gradient(20rem_16rem_at_0%_100%,color-mix(in_oklab,var(--crm-violet)_14%,transparent),transparent_70%)] p-3 shadow-crm-lift">
          <div className="flex h-20 shrink-0 items-center justify-center rounded-xl bg-white px-2">
            <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="h-14 w-auto max-w-full object-contain" />
          </div>
          <nav className="mt-3 grid gap-1" aria-label="CRM">
            {items.filter((item) => !item.adminOnly).map(sideLink)}
            {manage.length > 0 ? (
              <>
                <p className="mt-5 mb-1 px-3 text-xs font-medium text-white/65">Manage</p>
                {manage.map(sideLink)}
              </>
            ) : null}
          </nav>
          {brand.websiteUrl ? (
            <a
              href={brand.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-auto flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 transition-colors duration-200 hover:bg-white/8 hover:text-white"
            >
              <ExternalLink className="size-[18px]" strokeWidth={1.8} aria-hidden />
              View website
            </a>
          ) : null}
        </div>
      </motion.aside>

      <div className="min-w-0">
        <header className="crm-veil sticky top-0 isolate z-20 flex h-16 items-center justify-between gap-3 px-4 lg:h-[4.75rem] lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            <span aria-hidden className="crm-solid inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-crm-accent text-xs font-semibold text-crm-on-accent">
              {brand.monogram}
            </span>
            <span className="truncate text-sm font-semibold">{brand.name}</span>
          </div>
          <button
            type="button"
            onClick={onSearch}
            className="group hidden h-10 w-full max-w-md cursor-pointer items-center gap-3 rounded-xl bg-crm-panel px-3.5 text-left text-sm text-crm-faint shadow-crm-card transition-shadow duration-300 hover:shadow-crm-lift lg:flex"
          >
            <Search className="size-4 transition-colors duration-200 group-hover:text-crm-accent-strong" aria-hidden />
            Search customers, trips and pages
            <kbd className="ml-auto rounded-md bg-crm-sunken px-1.5 py-0.5 font-body text-xs text-crm-soft shadow-[inset_0_0_0_1px_var(--crm-line)]">{SHORTCUT}</kbd>
          </button>
          <div className="flex shrink-0 items-center gap-1 lg:gap-2.5">
            <IconButton label="Search" onClick={onSearch} className="lg:hidden">
              <Search className="size-5" aria-hidden />
            </IconButton>
            {roleSwitch}
            <Button variant="primary" onClick={onNewEnquiry} className="max-lg:hidden">
              <Plus className="size-4" aria-hidden />
              New enquiry
            </Button>
            <IconButton label={activity > 0 ? `Activity, ${activity} to look at` : 'Activity'} onClick={() => onSection('activity')} className="relative">
              <Bell className="size-5" aria-hidden />
              {activity > 0 ? (
                <span className="absolute top-1 right-0.5 min-w-4.5 rounded-full bg-crm-bad px-1 text-center text-[11px] leading-4.5 font-semibold text-white tabular-nums sm:top-0 sm:-right-0.5" aria-hidden>
                  {activity > 99 ? '99+' : activity}
                </span>
              ) : null}
            </IconButton>
            {account}
          </div>
        </header>
        <main id="content" data-hue={hue} tabIndex={-1} className="mx-auto max-w-[88rem] px-4 pt-4 pb-32 outline-none lg:px-8 lg:pt-5 lg:pb-16">
          {children}
        </main>
      </div>

      <motion.nav
        layoutRoot
        aria-label="CRM"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid grid-cols-5 gap-0.5 rounded-[1.25rem] bg-crm-panel/90 p-1.5 shadow-crm-float backdrop-blur-xl lg:hidden"
      >
        {items
          .filter((item) => !item.adminOnly && !item.offBar)
          .map((item) =>
            link(
              item,
              cx(
                'relative isolate flex min-h-13 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] font-medium transition-[color,transform] duration-200 active:scale-95 motion-reduce:active:scale-100',
                section === item.id ? 'text-crm-deep' : 'text-crm-soft',
              ),
              <>
                {section === item.id ? <Highlight id="crm-tabbar" className="crm-soft-hue rounded-2xl" /> : null}
                <span className="relative">
                  <item.icon className="size-5" strokeWidth={1.8} aria-hidden />
                  {badge(item) > 0 ? <span className="absolute -top-0.5 -right-1 size-2 rounded-full bg-crm-bad ring-2 ring-crm-panel" aria-hidden /> : null}
                </span>
                {item.label}
                {badge(item) > 0 ? <span className="sr-only">, {badge(item)} {badgeWord(item)}</span> : null}
              </>,
            ),
          )}
      </motion.nav>
    </div>
  )
}

const SHORTCUT = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ K' : 'Ctrl K'
