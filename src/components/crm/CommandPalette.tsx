import { CornerDownLeft, Plus, Search } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { DeskContact } from '../../../shared/contacts'
import type { CrmHue } from '../../config/brand'
import { isEnquiryStage, type CrmLead } from '../../../shared/crm'
import { cx, fullName, matchesSearch, tripName } from '../../lib/crmFormat'
import { CRM_PAGES } from '../../lib/crmPages'
import type { CrmQuery } from '../../lib/crmQuery'
import { Avatar, StageBadge } from './ui'

type Entry = { key: string; group: string; title: string; note?: string; icon: ReactNode; end?: ReactNode; run: () => void }

/** Search every record, contact and page from the keyboard. */
export function CommandPalette({
  leads,
  contacts,
  admin,
  onOpen,
  onNewEnquiry,
  onClose,
}: {
  leads: CrmLead[]
  contacts: DeskContact[]
  admin: boolean
  onOpen: (to: Partial<CrmQuery>) => void
  onNewEnquiry: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const listId = useId()
  const [text, setText] = useState('')
  const [at, setAt] = useState(0)
  const needle = text.trim().toLowerCase()

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const tile = (icon: ReactNode, hue: CrmHue = 'coral') => <span data-hue={hue} className="crm-bright inline-flex size-9 shrink-0 items-center justify-center rounded-xl">{icon}</span>

  const pages: Entry[] = CRM_PAGES.filter((page) => (admin || !page.adminOnly) && page.label.toLowerCase().includes(needle)).map((page) => ({
      key: page.id,
      group: 'Go to',
      title: page.label,
      icon: tile(<page.icon className="size-4" aria-hidden />, page.hue),
      run: () => onOpen({ section: page.id }),
    }))
  const records: Entry[] = [
    ...(needle ? leads.filter((lead) => matchesSearch(lead, needle)).slice(0, 6) : []).map((lead) => ({
      key: `lead-${lead.id}`,
      group: 'Enquiries and bookings',
      title: fullName(lead),
      note: tripName(lead),
      icon: <Avatar name={fullName(lead)} />,
      end: <StageBadge status={lead.status} />,
      run: () => onOpen({ section: isEnquiryStage(lead.status) ? 'enquiries' : 'bookings', id: lead.id }),
    })),
    ...(needle ? contacts.filter((contact) => `${contact.name} ${contact.email} ${contact.phone}`.toLowerCase().includes(needle)).slice(0, 4) : []).map((contact) => ({
      key: `contact-${contact.email}`,
      group: 'Contacts',
      title: contact.name,
      note: contact.email,
      icon: <Avatar name={contact.name} />,
      run: () => onOpen({ section: 'contacts', contact: contact.email }),
    })),
    ...('new enquiry'.includes(needle)
      ? [{ key: 'new', group: 'Actions', title: 'New enquiry', icon: tile(<Plus className="size-4" aria-hidden />), run: onNewEnquiry }]
      : []),
  ]
  // Typing the start of a page's name puts pages first. Otherwise people come first.
  const pageFirst = needle !== '' && pages.some((page) => page.title.toLowerCase().startsWith(needle))
  const entries = pageFirst ? [...pages, ...records] : [...records, ...pages]
  const active = Math.min(at, entries.length - 1)

  function choose(entry: Entry | undefined) {
    if (!entry) return
    onClose()
    entry.run()
  }

  function step(by: 1 | -1) {
    if (entries.length === 0) return
    const next = (active + by + entries.length) % entries.length
    setAt(next)
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <dialog
      ref={ref}
      aria-label="Search"
      className="crm-modal mx-auto mt-[12dvh] mb-auto w-[calc(100%-2rem)] max-w-xl! flex-col overflow-hidden rounded-[1.25rem] border-0 bg-crm-panel p-0 shadow-crm-float open:flex"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="flex items-center gap-3 border-b border-crm-line px-5">
        <Search className="size-5 shrink-0 text-crm-accent-strong" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-label="Search customers, trips and pages"
          aria-expanded={entries.length > 0}
          aria-controls={listId}
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          autoComplete="off"
          placeholder="Search customers, trips and pages"
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setAt(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              step(event.key === 'ArrowDown' ? 1 : -1)
            } else if (event.key === 'Enter') {
              event.preventDefault()
              choose(entries[active])
            }
          }}
          className="h-15 min-w-0 flex-1 bg-transparent text-base text-crm-ink outline-none placeholder:text-crm-faint"
        />
      </div>
      <div id={listId} role="listbox" aria-label="Results" className="max-h-[min(26rem,60dvh)] overflow-y-auto overscroll-contain p-2">
        {entries.length === 0 ? <p className="px-4 py-10 text-center text-sm text-crm-soft">Nothing matches “{text.trim()}”.</p> : null}
        {entries.map((entry, index) => (
          <div key={entry.key} role="presentation">
            {entry.group !== entries[index - 1]?.group ? (
              <p role="presentation" className="px-3 pt-3 pb-1.5 text-xs font-medium text-crm-faint">
                {entry.group}
              </p>
            ) : null}
            <div
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseMove={() => setAt(index)}
              onClick={() => choose(entry)}
              className={cx('flex min-h-13 cursor-pointer items-center gap-3 rounded-xl px-3 transition-colors duration-100', index === active && 'bg-crm-accent-soft')}
            >
              {entry.icon}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{entry.title}</span>
                {entry.note ? <span className="block truncate text-[13px] text-crm-faint">{entry.note}</span> : null}
              </span>
              {entry.end}
              <CornerDownLeft className={cx('hidden size-4 text-crm-faint sm:block', index !== active && 'invisible')} aria-hidden />
            </div>
          </div>
        ))}
      </div>
    </dialog>
  )
}
