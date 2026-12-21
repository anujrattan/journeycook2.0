import { Loader2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cx, initials, stageTone, type Tone } from '../../lib/crmFormat'

const BUTTONS = {
  primary: 'bg-crm-accent text-crm-on-accent hover:bg-crm-accent-strong',
  secondary: 'border border-crm-line bg-crm-panel text-crm-ink shadow-[0_1px_1px_rgb(20_27_43/0.04)] hover:bg-crm-sunken',
  ghost: 'text-crm-soft hover:bg-crm-sunken hover:text-crm-ink',
  danger: 'bg-crm-bad text-white hover:brightness-90',
} as const

function buttonClass(variant: keyof typeof BUTTONS, className?: string) {
  return cx(
    'inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45 sm:min-h-9 sm:px-3.5',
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
      {busy ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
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
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-crm-soft transition-colors duration-150 hover:bg-crm-sunken hover:text-crm-ink disabled:cursor-not-allowed disabled:opacity-40 sm:size-9',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

const CONTROL =
  'w-full rounded-lg border border-crm-control/70 bg-crm-panel px-3 text-base text-crm-ink transition-colors duration-150 placeholder:text-crm-faint hover:border-crm-control focus:border-crm-accent focus:outline-2 focus:outline-offset-0 focus:outline-crm-accent/30 disabled:bg-crm-sunken sm:text-sm'

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input className={cx(CONTROL, 'min-h-11 sm:min-h-9', className)} {...rest} />
}

export function Select({ className, ...rest }: ComponentProps<'select'>) {
  return <select className={cx(CONTROL, 'crm-select min-h-11 cursor-pointer pr-9! sm:min-h-9', className)} {...rest} />
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(CONTROL, 'py-2 leading-relaxed', className)} {...rest} />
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
      <label htmlFor={htmlFor} className="mb-1.5 block text-[13px] font-semibold text-crm-ink">
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-[13px] leading-snug text-crm-faint">{hint}</p> : null}
    </div>
  )
}

const TONES: Record<Tone, string> = {
  accent: 'bg-crm-accent-soft text-crm-accent-strong',
  neutral: 'bg-crm-sunken text-crm-soft',
  ok: 'bg-crm-ok-soft text-crm-ok',
  warn: 'bg-crm-warn-soft text-crm-warn',
  bad: 'bg-crm-bad-soft text-crm-bad',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap', TONES[tone])}>
      {children}
    </span>
  )
}

export function StageBadge({ status }: { status: string }) {
  return (
    <Badge tone={stageTone(status)}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {status}
    </Badge>
  )
}

export function Avatar({ name, photo, size = 'md' }: { name: string; photo?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const box = { sm: 'size-6 text-[10px]', md: 'size-9 text-xs', lg: 'size-12 text-sm' }[size]
  return (
    <span
      aria-hidden
      className={cx('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-crm-accent-soft font-bold text-crm-accent-strong', box)}
    >
      {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(name)}
    </span>
  )
}

export function Panel({ className, ...rest }: ComponentProps<'section'>) {
  return <section className={cx('rounded-xl border border-crm-line bg-crm-panel', className)} {...rest} />
}

export function PanelHead({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-crm-line px-5 py-3.5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-bold text-crm-ink">{title}</h2>
        {hint ? <p className="mt-0.5 text-[13px] text-crm-faint">{hint}</p> : null}
      </div>
      {children}
    </div>
  )
}

export function PageHead({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-crm-ink">{title}</h1>
        {hint ? <p className="mt-1 max-w-prose text-sm text-crm-soft">{hint}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </div>
  )
}

export function EmptyState({ icon, title, body, children }: { icon?: ReactNode; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon ? <span className="mb-4 inline-flex size-11 items-center justify-center rounded-xl bg-crm-sunken text-crm-soft [&>svg]:size-5">{icon}</span> : null}
      <h2 className="text-base font-bold text-crm-ink">{title}</h2>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-crm-soft">{body}</p>
      {children ? <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  )
}

export function Notice({ tone, children }: { tone: 'ok' | 'bad' | 'warn' | 'accent'; children: ReactNode }) {
  return (
    <div role={tone === 'bad' ? 'alert' : 'status'} className={cx('rounded-lg px-3.5 py-2.5 text-sm font-medium', TONES[tone])}>
      {children}
    </div>
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-lg bg-crm-line/70 motion-reduce:animate-none', className)} />
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-crm-faint">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-crm-ink">{children}</dd>
    </div>
  )
}
