import { ArrowRight, Mail, Phone, type LucideIcon } from 'lucide-react'
import type { MouseEventHandler, ReactNode } from 'react'
import { useBusiness } from '../../lib/business'
import { useWhatsApp } from '../../lib/useWhatsApp'
import { Link, wrap } from './Link'
import { WhatsAppMark } from './WhatsAppButton'

export function ContactPage() {
  const business = useBusiness()
  const whatsapp = useWhatsApp()
  const complaints = business.grievanceEmail || business.email
  return (
    <div className={`${wrap} py-12 lg:py-16`}>
      <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Contact us</p>
      <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.02] text-primary lg:text-6xl">
        Talk to a person <span className="text-accent-dark">at the desk.</span>
      </h1>
      <p className="mt-4 max-w-xl text-base leading-relaxed text-secondary">
        For a new trip, the form is quickest: a person usually writes back within six hours. Already travelling with us? Message your advisor from{' '}
        <Link href="/dashboard" className="font-semibold text-navy underline underline-offset-4">
          your dashboard
        </Link>
        .
      </p>

      <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Way label="WhatsApp" value="Start a chat" href={whatsapp.href} onClick={whatsapp.onClick} newTab mark={<WhatsAppMark />} tone="bg-[#25D366] text-white" />
        {business.phone ? <Way label="Call" value={business.phone} href={`tel:${business.phone.replace(/[^\d+]/g, '')}`} icon={Phone} /> : null}
        <Way label="Email" value={business.email} href={`mailto:${business.email}`} icon={Mail} />
      </ul>

      <Link href="/enquire" className="mt-8 inline-flex min-h-14 items-center gap-2 rounded-full bg-ink px-7 text-sm font-semibold text-white transition-colors hover:bg-navy">
        Plan my trip <ArrowRight className="size-4" aria-hidden />
      </Link>

      <div className="mt-14 grid max-w-3xl gap-10 border-t border-primary/10 pt-10 text-base leading-relaxed text-secondary sm:grid-cols-2">
        <section>
          <h2 className="font-display text-2xl text-primary">The business</h2>
          <address className="mt-3 grid gap-1 not-italic">
            <span className="font-semibold text-primary">{business.legalName || business.tradeName}</span>
            {business.address ? <span className="whitespace-pre-line">{business.address}</span> : null}
            {business.gstin ? <span>GSTIN {business.gstin}</span> : null}
          </address>
        </section>
        <section>
          <h2 className="font-display text-2xl text-primary">Something went wrong?</h2>
          <p className="mt-3">
            Write to {business.grievanceName ? `${business.grievanceName} at ` : ''}
            <a href={`mailto:${complaints}`} className="font-medium text-navy hover:underline">
              {complaints}
            </a>
            . The same address handles anything about your personal details.
          </p>
        </section>
      </div>
    </div>
  )
}

function Way({ label, value, href, icon: Icon, mark, tone = 'bg-sand text-accent-dark', newTab, onClick }: { label: string; value: string; href: string; icon?: LucideIcon; mark?: ReactNode; tone?: string; newTab?: boolean; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  return (
    <li>
      <a
        href={href}
        onClick={onClick}
        {...(newTab ? { target: '_blank', rel: 'noreferrer' } : {})}
        className="flex h-full items-center gap-4 rounded-[1.5rem] bg-white p-5 shadow-[0_12px_32px_rgba(11,20,38,0.05)] ring-1 ring-primary/[0.06] transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_44px_rgba(11,20,38,0.1)] motion-reduce:hover:translate-y-0"
      >
        <span className={`inline-flex size-12 shrink-0 items-center justify-center rounded-2xl ${tone}`}>{Icon ? <Icon className="size-5" aria-hidden /> : mark}</span>
        <span className="min-w-0">
          <span className="block text-xs text-secondary">{label}</span>
          <span className="block font-semibold break-words text-primary">{value}</span>
        </span>
      </a>
    </li>
  )
}
