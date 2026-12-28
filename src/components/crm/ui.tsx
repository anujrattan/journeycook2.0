import { motion } from 'framer-motion'
import { Bus, Loader2, User, Users } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { LEAD_TYPES, leadType, type CrmLead } from '../../../shared/crm'
import { cx, hueOf, initials, type Tone } from '../../lib/crmFormat'
import { CRM_PAGES } from '../../lib/crmPages'
import type { NavSection } from '../../lib/crmQuery'

const OUTLINE = 'bg-crm-panel text-crm-ink shadow-crm-card hover:bg-crm-sunken'

const BUTTONS = {
  primary: 'crm-solid bg-crm-accent text-crm-on-accent font-semibold! hover:brightness-105',
  secondary: OUTLINE,
  ghost: 'text-crm-soft hover:bg-crm-accent-soft hover:text-crm-accent-strong',
  danger: 'crm-solid bg-crm-bad text-white hover:brightness-90',
  whatsapp: cx(OUTLINE, '[&>svg]:text-crm-ok'),
  email: cx(OUTLINE, '[&>svg]:text-crm-accent-strong'),
} as const

function buttonClass(variant: keyof typeof BUTTONS, className?: string) {
  return cx(
    'inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-medium whitespace-nowrap transition-[background-color,color,transform,filter] duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 motion-reduce:active:scale-100 sm:min-h-9 sm:px-3.5',
    BUTTONS[variant],
    className,
  )
}

export function Button({
  variant = 'secondary',
  busy = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ComponentProps<'button'> & { variant?: keyof typeof BUTTONS; busy?: boolean }) {
  return (
    <button type={type} disabled={disabled || busy} aria-busy={busy || undefined} className={buttonClass(variant, className)} {...rest}>
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
      {children}
    </button>
  )
}

export function ButtonLink({ variant = 'secondary', className, ...rest }: ComponentProps<'a'> & { variant?: keyof typeof BUTTONS }) {
  return <a className={buttonClass(variant, className)} {...rest} />
}

export function IconButton({ label, className, children, ...rest }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-[10px] text-crm-soft transition-[background-color,color,transform] duration-200 hover:bg-crm-accent-soft hover:text-crm-accent-strong active:scale-90 disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:active:scale-100 sm:size-9',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

const CONTROL =
  'w-full rounded-[10px] border border-crm-control/55 bg-crm-panel px-3 text-base text-crm-ink transition-[border-color,box-shadow] duration-200 placeholder:text-crm-faint hover:border-crm-control focus:border-crm-accent-strong focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--crm-accent)_14%,transparent)] focus:outline-none disabled:bg-crm-sunken sm:text-sm'

/** For rows of fields, where a full outline on each one would look like a grid. */
const QUIET = 'border-crm-line! bg-crm-sunken! hover:border-crm-control! focus:border-crm-accent-strong! focus:bg-crm-panel!'

export function Input({ className, quiet = false, ...rest }: ComponentProps<'input'> & { quiet?: boolean }) {
  return <input className={cx(CONTROL, quiet && QUIET, 'min-h-11 sm:min-h-9', className)} {...rest} />
}

export function Select({ className, quiet = false, ...rest }: ComponentProps<'select'> & { quiet?: boolean }) {
  return <select className={cx(CONTROL, quiet && QUIET, 'crm-select min-h-11 cursor-pointer pr-9! sm:min-h-9', className)} {...rest} />
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(CONTROL, 'py-2.5 leading-relaxed', className)} {...rest} />
}

export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: string
  htmlFor: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cx('min-w-0', className)}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-medium text-crm-soft">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-xs leading-snug text-crm-faint">{hint}</p> : null}
    </div>
  )
}

const TONES: Record<Tone, string> = {
  accent: 'bg-crm-accent-soft text-crm-accent-strong',
  neutral: 'bg-crm-sunken text-crm-soft shadow-[inset_0_0_0_1px_var(--crm-line)]',
  ok: 'bg-crm-ok-soft text-crm-ok',
  warn: 'bg-crm-warn-soft text-crm-warn',
  bad: 'bg-crm-bad-soft text-crm-bad',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap', TONES[tone])}>
      {children}
    </span>
  )
}

/** The colour comes from the data-stage rules in index.css. */
export function StageBadge({ status }: { status: string }) {
  return (
    <span data-stage={status} className="crm-stage inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full pr-2.5 pl-2 text-xs font-medium whitespace-nowrap">
      <span className="size-1.5 rounded-full bg-(--stage)" aria-hidden />
      {status}
    </span>
  )
}

const TYPE_LOOK = {
  individual: { icon: User, hue: undefined, look: 'bg-crm-sunken text-crm-soft' },
  group: { icon: Users, hue: 'violet', look: 'crm-tint' },
  tour: { icon: Bus, hue: 'mango', look: 'crm-tint' },
} as const

/** Individual, group or group tour. The two group kinds are coloured so they stand out in a list. */
export function TypeTag({ lead }: { lead: CrmLead }) {
  const type = leadType(lead)
  const { icon: Icon, hue, look } = TYPE_LOOK[type]
  return (
    <span data-hue={hue} className={cx('inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-semibold whitespace-nowrap', look)}>
      <Icon className="size-3 shrink-0" aria-hidden />
      {LEAD_TYPES.find((item) => item.id === type)!.label}
    </span>
  )
}

export function Avatar({ name, photo, size = 'md' }: { name: string; photo?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const box = { sm: 'size-6 text-[10px]', md: 'size-9 text-xs', lg: 'size-14 text-base' }[size]
  return (
    <span
      aria-hidden
      data-hue={hueOf(name)}
      className={cx(
        'crm-soft-hue inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
        box,
      )}
    >
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

/** On or off, for settings. A plain tick box stays right for a one-time choice inside a form. */
export function Switch({ label, hint, className, ...rest }: Omit<ComponentProps<'input'>, 'type'> & { label: string; hint?: string }) {
  return (
    <label className={cx('flex min-h-11 cursor-pointer items-center justify-between gap-4 text-sm font-medium text-crm-ink has-disabled:cursor-default has-disabled:opacity-60 sm:min-h-9', className)}>
      <span>
        {label}
        {hint ? <span className="mt-0.5 block text-[13px] font-normal text-crm-faint">{hint}</span> : null}
      </span>
      <span className="relative inline-flex h-6 w-10 shrink-0">
        <input
          type="checkbox"
          role="switch"
          className="peer absolute inset-0 m-0 size-full cursor-[inherit] appearance-none rounded-full bg-crm-control/60 transition-colors duration-200 checked:bg-crm-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crm-accent-strong"
          {...rest}
        />
        <span className="pointer-events-none absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow-[0_1px_3px_rgb(0_0_0/0.28)] transition-transform duration-200 ease-out peer-checked:translate-x-4" aria-hidden />
      </span>
    </label>
  )
}

export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return <section className={cx('rounded-2xl bg-crm-panel shadow-crm-card', className)} {...rest} />
}

export function PanelHead({ title, hint, count, children }: { title: string; hint?: string; count?: number; children?: ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4 pb-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-base font-semibold text-crm-ink">
          {title}
          {count !== undefined ? <span className="rounded-full bg-crm-sunken px-2 py-0.5 text-xs font-medium text-crm-soft tabular-nums shadow-[inset_0_0_0_1px_var(--crm-line)]">{count}</span> : null}
        </h2>
        {hint ? <p className="mt-0.5 text-[13px] text-crm-faint">{hint}</p> : null}
      </div>
      {children}
    </div>
  )
}

/** One group of settings: what it is for on the left, its fields on a card on the right. */
export function SettingsGroup({ title, hint, badge, children }: { title: string; hint?: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-10 gap-y-3 border-b border-crm-line pb-8 last-of-type:border-b-0 last-of-type:pb-2 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
      <div className="lg:pt-5">
        <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-crm-ink">
          {title}
          {badge}
        </h2>
        {hint ? <p className="mt-1 max-w-md text-sm leading-relaxed text-crm-soft">{hint}</p> : null}
      </div>
      <Panel className="p-5 sm:p-6">{children}</Panel>
    </section>
  )
}

/** `page` puts the page's icon beside the title, in the page's colour. */
export function PageHead({ page, title, hint, children }: { page?: NavSection; title: string; hint?: string; children?: ReactNode }) {
  const Icon = CRM_PAGES.find((item) => item.id === page)?.icon
  return (
    <div className="crm-in flex flex-wrap items-end justify-between gap-x-3 gap-y-4 sm:gap-x-6">
      <div className="flex min-w-0 items-center gap-3.5">
        {Icon ? (
          <span className="crm-bright hidden size-11 shrink-0 items-center justify-center rounded-2xl shadow-crm-card sm:inline-flex" aria-hidden>
            <Icon className="size-5" strokeWidth={1.9} />
          </span>
        ) : null}
        <div className="min-w-0">
          {hint ? <p className="mb-1 text-[13px] font-medium text-crm-soft">{hint}</p> : null}
          <h1 className="text-[1.625rem] leading-tight font-semibold text-crm-ink sm:text-[2rem]">{title}</h1>
        </div>
      </div>
      {children ? <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  )
}

export function EmptyState({ icon, title, body, children }: { icon?: ReactNode; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? (
        <span className="mb-5 inline-flex size-12 items-center justify-center rounded-2xl crm-bright shadow-[var(--crm-shadow-card),0_0_0_10px_color-mix(in_oklab,var(--crm-hue)_24%,transparent)] [&>svg]:size-5">
          {icon}
        </span>
      ) : null}
      <h2 className="text-lg font-semibold text-crm-ink">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-crm-soft">{body}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  )
}

/** A one-line empty state for small cards. */
export function Quiet({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 px-5 pt-2 pb-6 text-sm text-crm-soft">
      {icon ? <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl crm-tint [&>svg]:size-4">{icon}</span> : null}
      {children}
    </p>
  )
}

export function Notice({ tone, children }: { tone: 'ok' | 'bad' | 'warn' | 'accent'; children: ReactNode }) {
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cx('crm-in rounded-xl px-4 py-3 text-sm', TONES[tone])}>
      {children}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('crm-shimmer rounded-2xl', className)} />
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div className="min-w-0">
      <dt className="text-xs text-crm-faint">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-crm-ink">{children}</dd>
    </div>
  )
}

/** A figure that counts up to its value. Screen readers get the value once. */
export function Count({ value, format = String }: { value: number; format?: (value: number) => string }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const start = from.current
    const length = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700
    let frame = 0
    let began = 0
    function tick(now: number) {
      began ||= now
      const done = Math.min(1, (now - began) / length)
      const next = done === 1 ? value : Math.round(start + (value - start) * (1 - (1 - done) ** 4))
      from.current = next
      setShown(next)
      if (done < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return (
    <>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </>
  )
}

/** A horizontal bar for comparing counts. The label and number beside it carry the meaning. */
export function Bar({ share, stage, tone = 'accent', className }: { share: number; stage?: string; tone?: 'accent' | 'ok'; className?: string }) {
  return (
    <span data-stage={stage} className={cx('block h-2.5 overflow-hidden rounded-full bg-crm-line/60', className)} aria-hidden>
      {share > 0 ? <span className={cx('crm-grow block h-full rounded-full', stage ? 'crm-stage-bar' : tone === 'ok' ? 'bg-crm-ok' : 'bg-crm-accent')} style={{ width: `${Math.min(1, share) * 100}%` }} /> : null}
    </span>
  )
}

/** A switch between views. The highlight slides to the chosen one. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  tabs = false,
  className,
  onChange,
}: {
  label: string
  value: T
  options: readonly { id: T; label: string; count?: number }[]
  /** Announce as tabs, for switching a page's main content. */
  tabs?: boolean
  className?: string
  onChange: (value: T) => void
}) {
  const id = useId()
  return (
    <div role={tabs ? 'tablist' : 'group'} aria-label={label} className={cx('inline-flex gap-1 rounded-xl bg-crm-shade/6 p-1', className)}>
      {options.map((option) => {
        const chosen = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            role={tabs ? 'tab' : undefined}
            aria-selected={tabs ? chosen : undefined}
            aria-pressed={tabs ? undefined : chosen}
            onClick={() => onChange(option.id)}
            className={cx(
              'relative isolate inline-flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors duration-200 sm:min-h-8',
              chosen ? 'text-crm-ink' : 'text-crm-soft hover:text-crm-ink',
            )}
          >
            {chosen ? <Highlight id={id} className="rounded-lg bg-crm-panel shadow-crm-card" /> : null}
            {option.label}
            {option.count !== undefined ? <span className="text-xs text-crm-faint tabular-nums">{option.count}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

/** The moving background behind a chosen item. Its parent needs `relative isolate`. */
export function Highlight({ id, className }: { id: string; className: string }) {
  return <motion.span layoutId={id} aria-hidden className={cx('absolute inset-0 -z-10', className)} transition={{ type: 'spring', stiffness: 480, damping: 38 }} />
}
