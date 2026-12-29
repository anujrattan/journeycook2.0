import { ArrowLeft, Eye, EyeOff, LockKeyhole, Plane, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps, type ReactNode } from 'react'
import { brand } from '../../config/brand'
import { BRAND_THEME } from '../../lib/brandTheme'
import { cx } from '../../lib/crmFormat'
import { Button, IconButton, Input } from '../crm/ui'
import { Link } from '../portal/Link'
import { FlightGlobe } from './FlightGlobe'
import { HomeMap, TravelTicket } from './TravelTicket'

/** A ticket with the form on it, beside a globe of routes. On phones the globe sits above the ticket. */
export function TicketLayout({ children, back = { href: '/', label: 'Back to website' } }: { children: ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="desk min-h-dvh" style={BRAND_THEME}>
      <link rel="stylesheet" href={brand.fonts.href} />
      <main id="content" className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:p-3">
        <div className="relative -mt-7 flex flex-1 flex-col items-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:mt-0 lg:justify-center lg:px-8 lg:py-2">
          <HomeMap />
          <TravelTicket>{children}</TravelTicket>
          <Link href={back.href} className="crm-in relative mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-crm-soft underline-offset-4 hover:text-crm-ink hover:underline lg:mt-3">
            <ArrowLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        </div>
        <div className="relative order-first h-[clamp(9rem,28dvh,17rem)] shrink-0 overflow-hidden rounded-b-3xl bg-crm-deep text-white lg:order-none lg:h-auto lg:rounded-[1.75rem]">
          <FlightGlobe />
          <p className="crm-in absolute top-12 left-12 hidden max-w-lg font-display text-[clamp(2.25rem,3.3vw,3.25rem)] leading-[1.06] font-semibold text-balance lg:block">
            Your routes, quotes, payments and vouchers together.
          </p>
        </div>
      </main>
    </div>
  )
}

/** The larger fields on the ticket, with room for an icon at the start. */
const TICKET_INPUT = 'min-h-13! rounded-2xl! bg-crm-sunken! pl-12! text-base! focus:bg-crm-panel!'

export function TicketInput({ icon: Icon, className, ...props }: ComponentProps<'input'> & { icon: LucideIcon }) {
  return (
    <div className="group relative">
      <Input {...props} className={cx(TICKET_INPUT, className)} />
      <Icon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-crm-faint transition-colors duration-200 group-focus-within:text-crm-accent-strong" aria-hidden />
    </div>
  )
}

export function TicketPassword(props: ComponentProps<'input'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <TicketInput {...props} icon={LockKeyhole} type={shown ? 'text' : 'password'} className="pr-12!" />
      <IconButton label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown((value) => !value)} className="absolute! top-1/2 right-1.5 -translate-y-1/2">
        {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </IconButton>
    </div>
  )
}

export function TakeOffButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined} className="group relative mt-1 min-h-13! w-full overflow-hidden rounded-2xl! text-base! disabled:opacity-100!">
      {pending ? pendingLabel : label}
      <span className={cx('absolute inset-x-5 flex justify-end', pending && 'crm-fly')} aria-hidden>
        <Plane className="size-5 rotate-45 fill-current transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
      </span>
    </Button>
  )
}
