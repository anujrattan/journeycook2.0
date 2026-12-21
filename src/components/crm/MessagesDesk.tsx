import { ArrowLeft, CheckCheck, ExternalLink, MessageCircle, MessagesSquare, RefreshCw, Send } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CrmLead } from '../../../shared/crm'
import type { JourneyMessage } from '../../../shared/journey'
import { DeskConflict, DeskMustChangePassword, DeskSignedOut, markMessagesRead } from '../../lib/crmClient'
import { ago, cx, fullName, tripName, whatsappHref } from '../../lib/crmFormat'
import type { CrmQuery } from '../../lib/crmQuery'
import { loadTrip, sendDeskTripMessage } from '../../lib/journeyClient'
import { Avatar, Badge, Button, ButtonLink, EmptyState, IconButton, Notice, PageHead, Panel, Skeleton, StageBadge, Textarea } from './ui'

type Filter = 'reply' | 'all'

const QUICK_REPLIES = [
  'Thanks for your message. I am looking into this and will get back to you shortly.',
  'Done. I have updated your trip. Please take a look on your dashboard.',
  'Could you share a good time to call you? It will be quicker to sort this out on a call.',
]

/** Every trip conversation with travelers in one place, newest first. */
export function MessagesDesk({
  leads,
  query,
  loading,
  onQuery,
  onReload,
  onLead,
  onOpenTrip,
  onLocked,
}: {
  leads: CrmLead[]
  query: CrmQuery
  loading: boolean
  onQuery: (patch: Partial<CrmQuery>) => void
  onReload: () => void
  onLead: (lead: CrmLead) => void
  onOpenTrip: (id: string) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const threads = useMemo(
    () => leads.filter((lead) => lead.inbox).sort((a, b) => b.inbox!.lastAt.localeCompare(a.inbox!.lastAt)),
    [leads],
  )
  const waiting = threads.filter((lead) => lead.inbox!.unread > 0)
  // Opens on Needs reply when something is waiting, so the work comes first.
  const [chosen, setChosen] = useState<Filter | null>(null)
  const filter: Filter = chosen ?? (waiting.length > 0 ? 'reply' : 'all')
  const shown = filter === 'reply' ? waiting : threads
  const selected = threads.find((lead) => lead.id === query.id) ?? null

  return (
    <>
      <PageHead title="Messages" hint="Notes travelers send from their trip page. A conversation stays under Needs reply until you answer it or mark it handled.">
        <IconButton label="Refresh" onClick={onReload} disabled={loading} className="border border-crm-line bg-crm-panel">
          <RefreshCw className={cx('size-4', loading && 'animate-spin motion-reduce:animate-none')} aria-hidden />
        </IconButton>
      </PageHead>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
        <Panel className={cx('overflow-hidden', selected && 'hidden lg:block')}>
          <div role="group" aria-label="Show" className="flex gap-1 border-b border-crm-line p-2">
            {(
              [
                ['reply', 'Needs reply', waiting.length],
                ['all', 'All', threads.length],
              ] as const
            ).map(([id, label, count]) => (
              <button
                key={id}
                type="button"
                aria-pressed={filter === id}
                onClick={() => setChosen(id)}
                className={cx(
                  'inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg text-sm transition-colors duration-150',
                  filter === id ? 'bg-crm-accent-soft font-bold text-crm-accent-strong' : 'font-medium text-crm-soft hover:bg-crm-sunken',
                )}
              >
                {label}
                <span className="tabular-nums">{count}</span>
              </button>
            ))}
          </div>
          {threads.length === 0 ? (
            <EmptyState
              icon={<MessagesSquare />}
              title="No messages yet"
              body="When a traveler writes from their trip page, the conversation appears here and the desk gets an email."
            />
          ) : shown.length === 0 ? (
            <EmptyState icon={<CheckCheck />} title="All caught up" body="Every traveler message has a reply or is marked handled." />
          ) : (
            <ul className="max-h-[70dvh] overflow-y-auto">
              {shown.map((lead) => (
                <ThreadRow key={lead.id} lead={lead} active={lead.id === selected?.id} onSelect={() => onQuery({ id: lead.id })} />
              ))}
            </ul>
          )}
        </Panel>

        {selected ? (
          <Thread
            key={selected.id}
            lead={selected}
            onBack={() => onQuery({ id: '' })}
            onLead={onLead}
            onOpenTrip={onOpenTrip}
            onLocked={onLocked}
          />
        ) : (
          <Panel className="hidden lg:block">
            <EmptyState icon={<MessageCircle />} title="Pick a conversation" body="Read the thread, reply to the traveler, or open the full trip." />
          </Panel>
        )}
      </div>
    </>
  )
}

function ThreadRow({ lead, active, onSelect }: { lead: CrmLead; active: boolean; onSelect: () => void }) {
  const inbox = lead.inbox!
  const name = fullName(lead)
  return (
    <li className="border-b border-crm-line last:border-b-0">
      <button
        type="button"
        onClick={onSelect}
        aria-current={active || undefined}
        className={cx(
          'flex w-full cursor-pointer gap-3 px-4 py-3.5 text-left transition-colors duration-100',
          active ? 'bg-crm-accent-soft' : 'hover:bg-crm-canvas',
        )}
      >
        <Avatar name={name} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cx('truncate text-sm', inbox.unread > 0 ? 'font-bold text-crm-ink' : 'font-semibold text-crm-ink')}>{name}</span>
            <span className="shrink-0 text-[12px] text-crm-faint">{ago(inbox.lastAt)}</span>
          </span>
          <span className="block truncate text-[13px] text-crm-soft">{tripName(lead)}</span>
          <span className="mt-1 flex items-start gap-2">
            <span className={cx('line-clamp-2 flex-1 text-[13px] leading-snug', inbox.unread > 0 ? 'text-crm-ink' : 'text-crm-faint')}>
              {inbox.lastSender === 'desk' ? `${inbox.lastName}: ` : ''}
              {inbox.lastText}
            </span>
            {inbox.unread > 0 ? (
              <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-crm-accent px-1.5 text-[11px] font-bold text-crm-on-accent tabular-nums">
                {inbox.unread}
                <span className="sr-only"> waiting for a reply</span>
              </span>
            ) : null}
          </span>
        </span>
      </button>
    </li>
  )
}

function Thread({
  lead,
  onBack,
  onLead,
  onOpenTrip,
  onLocked,
}: {
  lead: CrmLead
  onBack: () => void
  onLead: (lead: CrmLead) => void
  onOpenTrip: (id: string) => void
  onLocked: (kind: 'signed-out' | 'password') => void
}) {
  const [messages, setMessages] = useState<JourneyMessage[] | null>(null)
  const [version, setVersion] = useState(lead.updatedAt)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState<'send' | 'handled' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const name = fullName(lead)
  const waiting = (lead.inbox?.unread ?? 0) > 0
  const phone = lead.phone ? whatsappHref(lead.phone) : null

  function fail(reason: unknown, fallback: string) {
    if (reason instanceof DeskSignedOut) onLocked('signed-out')
    else if (reason instanceof DeskMustChangePassword) onLocked('password')
    else if (reason instanceof DeskConflict) setError('This trip changed a moment ago. The thread has been reloaded, so send again.')
    else setError(reason instanceof Error ? reason.message : fallback)
  }

  function load() {
    return loadTrip(lead.id).then((trip) => {
      setMessages(trip.journey.messages)
      setVersion(trip.lead.updatedAt)
    })
  }

  useEffect(() => {
    let gone = false
    loadTrip(lead.id)
      .then((trip) => {
        if (gone) return
        setMessages(trip.journey.messages)
        setVersion(trip.lead.updatedAt)
      })
      .catch((reason: unknown) => {
        if (gone) return
        if (reason instanceof DeskSignedOut) onLocked('signed-out')
        else if (reason instanceof DeskMustChangePassword) onLocked('password')
        else setError(reason instanceof Error ? reason.message : 'The conversation could not be loaded.')
      })
    return () => {
      gone = true
    }
  }, [lead.id, onLocked])

  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  async function send(body: string) {
    setBusy('send')
    setError(null)
    setSent(null)
    try {
      const trip = await sendDeskTripMessage(lead.id, body, version)
      setMessages(trip.journey.messages)
      setVersion(trip.lead.updatedAt)
      onLead(trip.lead)
      setText('')
      setSent(trip.mailSent === false ? `Sent. The email copy to ${name} did not go out, so they will see it on their dashboard.` : `Sent to ${name}. They also get it by email.`)
    } catch (reason) {
      fail(reason, 'The message did not send.')
      if (reason instanceof DeskConflict) await load().catch(() => undefined)
    } finally {
      setBusy(null)
    }
  }

  async function markHandled() {
    setBusy('handled')
    setError(null)
    try {
      const next = await markMessagesRead(lead.id)
      onLead(next)
      setVersion(next.updatedAt)
    } catch (reason) {
      fail(reason, 'The conversation could not be marked handled.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Panel aria-label={`Conversation with ${name}`} className="flex min-h-[28rem] min-w-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-crm-line px-4 py-3 sm:px-5">
        <IconButton label="Back to conversations" onClick={onBack} className="-ml-2 lg:hidden">
          <ArrowLeft className="size-4" aria-hidden />
        </IconButton>
        <Avatar name={name} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-bold text-crm-ink">{name}</h2>
          <p className="truncate text-[13px] text-crm-faint">
            {tripName(lead)}
            {lead.email ? ` · ${lead.email}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StageBadge status={lead.status} />
          {waiting ? <Badge tone="warn">Needs reply</Badge> : <Badge tone="ok">Handled</Badge>}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-crm-line px-4 py-2.5 sm:px-5">
        <Button onClick={() => onOpenTrip(lead.id)}>
          <ExternalLink className="size-4" aria-hidden />
          Open trip
        </Button>
        {phone ? (
          <ButtonLink href={phone} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4 text-crm-ok" aria-hidden />
            WhatsApp
          </ButtonLink>
        ) : null}
        {waiting ? (
          <Button busy={busy === 'handled'} disabled={busy !== null} onClick={() => void markHandled()} className="ml-auto">
            <CheckCheck className="size-4" aria-hidden />
            Mark handled
          </Button>
        ) : null}
      </div>

      {messages === null && !error ? (
        <div aria-busy="true" aria-label="Loading conversation" className="grid flex-1 gap-3 p-5">
          <Skeleton className="h-14 w-2/3" />
          <Skeleton className="ml-auto h-14 w-1/2" />
          <Skeleton className="h-14 w-3/5" />
        </div>
      ) : (
        <ol ref={listRef} aria-label="Messages" className="grid max-h-[52dvh] flex-1 content-start gap-3 overflow-y-auto p-4 sm:p-5">
          {(messages ?? []).map((message) => (
            <li
              key={message.id}
              className={cx(
                'max-w-[85%] rounded-xl px-4 py-3 text-sm',
                message.sender === 'desk' ? 'ml-auto bg-crm-accent-soft' : 'mr-auto bg-crm-sunken',
              )}
            >
              <p className="text-[12px] font-semibold text-crm-soft">
                {message.sender === 'desk' ? message.senderName : `${message.senderName} (traveler)`} ·{' '}
                <time dateTime={message.at}>{new Date(message.at).toLocaleString()}</time>
              </p>
              <p className="mt-1 whitespace-pre-wrap text-crm-ink">{message.text}</p>
            </li>
          ))}
        </ol>
      )}

      <form
        className="grid gap-2 border-t border-crm-line p-4 sm:p-5"
        onSubmit={(event) => {
          event.preventDefault()
          const body = text.trim()
          if (body) void send(body)
        }}
      >
        {error ? <Notice tone="bad">{error}</Notice> : null}
        {sent ? <Notice tone="ok">{sent}</Notice> : null}
        <div className="flex flex-wrap gap-1.5" aria-label="Quick replies">
          {QUICK_REPLIES.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => setText(reply)}
              className="max-w-full cursor-pointer truncate rounded-full border border-crm-line px-3 py-1.5 text-[12px] text-crm-soft transition-colors hover:bg-crm-sunken hover:text-crm-ink"
            >
              {reply}
            </button>
          ))}
        </div>
        <Textarea
          rows={3}
          maxLength={2000}
          aria-label={`Reply to ${name}`}
          placeholder={`Write to ${name}…`}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              event.currentTarget.form?.requestSubmit()
            }
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[12px] text-crm-faint">Shows on their dashboard and is emailed to them. Ctrl or ⌘ + Enter sends.</p>
          <Button type="submit" variant="primary" busy={busy === 'send'} disabled={busy !== null || !text.trim() || messages === null}>
            <Send className="size-4" aria-hidden />
            Send reply
          </Button>
        </div>
      </form>
    </Panel>
  )
}
