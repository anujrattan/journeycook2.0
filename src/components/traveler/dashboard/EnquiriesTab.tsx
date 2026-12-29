import { ArrowRight, CalendarDays, IndianRupee, MessageCircle, Sparkles, Users } from 'lucide-react'
import { useState } from 'react'
import { enquiryPhoto } from '../../../lib/tripLook'
import type { TravelerEnquiry } from '../../../lib/travelerClient'
import { whatsappHref } from '../../../lib/whatsapp'
import { Link } from '../../portal/Link'
import { CLOSED_ENQUIRY, enquirySteps, relativeTime, shortDate } from './tripMeta'
import { cta, EmptyState, panel, PageHead, quiet, Skeleton, StatusPill, StepTrack } from './ui'

type Filter = 'open' | 'closed' | 'all'

export function EnquiriesTab({
  enquiries,
  loading,
  email,
  onOpenTrip,
}: {
  enquiries: TravelerEnquiry[]
  loading: boolean
  email: string
  onOpenTrip: (id: string) => void
}) {
  const open = enquiries.filter((item) => !CLOSED_ENQUIRY.includes(item.status))
  const closed = enquiries.filter((item) => CLOSED_ENQUIRY.includes(item.status))
  // Until someone picks, open requests come first. They arrive after the page does.
  const [picked, setFilter] = useState<Filter | null>(null)
  const filter = picked ?? (open.length > 0 ? 'open' : 'all')
  const visible = filter === 'open' ? open : filter === 'closed' ? closed : enquiries

  const head = (
    <PageHead
      eyebrow="Requests"
      title="Enquiries"
      description={`Every trip request sent from ${email}, with live status from your advisor.`}
      actions={
        <Link href="/enquire" className={cta}>
          <Sparkles className="size-4" aria-hidden />
          New enquiry
        </Link>
      }
    />
  )

  if (loading) {
    return (
      <>
        {head}
        <div aria-busy="true" aria-label="Loading enquiries" className="grid gap-4">
          {[0, 1].map((key) => (
            <div key={key} className={`${panel} p-6`}>
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="mt-3 h-4 w-1/3" />
              <Skeleton className="mt-6 h-10 w-full" />
            </div>
          ))}
        </div>
      </>
    )
  }

  if (enquiries.length === 0) {
    return (
      <>
        {head}
        <EmptyState icon={Sparkles} title="No enquiries yet." body="Tell us where you would like to go. An advisor replies with a written plan within six hours.">
          <Link href="/enquire" className={cta}>
            Ask the desk
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </EmptyState>
      </>
    )
  }

  return (
    <>
      {head}
      <div role="group" aria-label="Filter enquiries" className="mb-5 flex flex-wrap gap-2">
        {(
          [
            { id: 'open', label: 'Open', count: open.length },
            { id: 'closed', label: 'Closed', count: closed.length },
            { id: 'all', label: 'All', count: enquiries.length },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
              filter === item.id ? 'bg-ink text-white' : 'bg-white text-primary ring-1 ring-primary/12 hover:ring-primary/30'
            }`}
          >
            {item.label}
            <span className={`text-xs tabular-nums ${filter === item.id ? 'text-white/70' : 'text-secondary'}`}>{item.count}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className={`${panel} p-8 text-center text-sm text-secondary`}>Nothing here.</p>
      ) : (
        <ul className="grid gap-4">
          {visible.map((item) => {
            const isClosed = CLOSED_ENQUIRY.includes(item.status)
            const photo = enquiryPhoto(item, 900)
            const facts = [
              item.month ? { icon: CalendarDays, text: item.month } : null,
              item.party ? { icon: Users, text: item.party } : null,
              item.budget ? { icon: IndianRupee, text: item.budget } : null,
            ].filter((fact): fact is NonNullable<typeof fact> => Boolean(fact))
            return (
              <li key={item.id} className={`${panel} overflow-hidden sm:flex`}>
                {photo ? <img src={photo} alt="" loading="lazy" className="aspect-[16/8] w-full bg-sand object-cover sm:aspect-auto sm:w-48 sm:shrink-0 lg:w-56" /> : null}
                <div className="min-w-0 flex-1 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl leading-tight text-primary sm:text-3xl">{item.title}</h2>
                    <p className="mt-1 text-sm text-secondary">
                      {item.destination ? `${item.destination} · ` : ''}Sent {shortDate(item.createdAt.slice(0, 10))}
                      {item.updatedAt && item.updatedAt !== item.createdAt ? ` · Updated ${relativeTime(item.updatedAt).toLowerCase()}` : ''}
                    </p>
                  </div>
                  <StatusPill tone={isClosed ? 'neutral' : item.hasTrip ? 'ok' : 'attention'}>{item.stageLabel}</StatusPill>
                </div>

                {facts.length > 0 ? (
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {facts.map((fact) => {
                      const Icon = fact.icon
                      return (
                        <li key={fact.text} className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-xs font-medium text-primary">
                          <Icon className="size-3.5 text-secondary" aria-hidden />
                          {fact.text}
                        </li>
                      )
                    })}
                  </ul>
                ) : null}

                {item.message ? (
                  <blockquote className="mt-4 line-clamp-3 border-l-2 border-primary/10 pl-3 text-sm leading-relaxed text-secondary">{item.message}</blockquote>
                ) : null}

                {!isClosed ? (
                  <div className="mt-5 rounded-2xl bg-background/60 p-4">
                    <StepTrack steps={enquirySteps(item)} label={`Status of ${item.title}`} />
                  </div>
                ) : null}

                <div className="mt-5 grid gap-2 sm:flex sm:flex-wrap">
                  {item.hasTrip ? (
                    <button type="button" onClick={() => onOpenTrip(item.id)} className={cta}>
                      Open trip
                      <ArrowRight className="size-4" aria-hidden />
                    </button>
                  ) : null}
                  <a
                    href={whatsappHref(`Hi JourneyCook, I am following up on my enquiry: ${item.title}.`)}
                    target="_blank"
                    rel="noreferrer"
                    className={quiet}
                  >
                    <MessageCircle className="size-4 text-[#1DA851]" aria-hidden />
                    Follow up on WhatsApp
                  </a>
                </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
