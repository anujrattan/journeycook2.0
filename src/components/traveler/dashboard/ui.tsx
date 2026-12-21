import { AlertTriangle, Check, CheckCircle2, X, type LucideIcon } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import type { StepState } from './tripMeta'

export const panel = 'rounded-[1.5rem] bg-white shadow-[0_1px_2px_rgba(11,20,38,0.04),0_12px_32px_rgba(11,20,38,0.05)] ring-1 ring-primary/[0.06]'
export const panelHover = 'transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgba(11,20,38,0.05),0_20px_44px_rgba(11,20,38,0.1)] motion-reduce:hover:translate-y-0'
export const field =
  'mt-1.5 min-h-12 w-full rounded-xl border border-primary/15 bg-background/70 px-4 text-base text-primary transition-colors placeholder:text-muted hover:border-primary/25 focus:border-navy focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-navy/20 sm:text-sm'
export const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-45'
export const quiet =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border border-primary/15 bg-white px-4 text-sm font-semibold text-primary transition-colors duration-200 hover:border-primary/40 hover:bg-background/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:cursor-not-allowed disabled:opacity-45'
export const textLink = 'cursor-pointer rounded text-sm font-semibold text-navy underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy'
export const eyebrow = 'text-[11px] font-semibold tracking-[0.18em] text-accent-dark uppercase'

export function PageHead({
  eyebrow: kicker,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="min-w-0">
        {kicker ? <p className={eyebrow}>{kicker}</p> : null}
        <h1 className="mt-1 font-display text-[2.5rem] leading-[1.05] text-primary sm:text-5xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary sm:text-[15px]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function SectionTitle({ kicker, title, action }: { kicker?: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker ? <p className={eyebrow}>{kicker}</p> : null}
        <h2 className="mt-1 font-display text-[1.75rem] leading-tight text-primary sm:text-3xl">{title}</h2>
      </div>
      {action}
    </div>
  )
}

export function ProgressBar({ value, label, tone = 'navy' }: { value: number; label: string; tone?: 'navy' | 'accent' | 'light' }) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)))
  const track = tone === 'light' ? 'bg-white/20' : 'bg-primary/[0.08]'
  const bar = tone === 'accent' ? 'bg-accent' : tone === 'light' ? 'bg-[#F3D3B8]' : 'bg-navy'
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={clamped}
      className={`h-2 w-full overflow-hidden rounded-full ${track}`}
    >
      <div className={`h-full rounded-full ${bar} transition-[width] duration-500 ease-out motion-reduce:transition-none`} style={{ width: `${clamped}%` }} />
    </div>
  )
}

const stepDot: Record<StepState, string> = {
  done: 'bg-navy text-white',
  current: 'bg-white text-navy ring-2 ring-navy',
  attention: 'bg-accent text-white ring-4 ring-accent/20',
  todo: 'bg-white text-muted ring-1 ring-primary/15',
}

const stepDotDark: Record<StepState, string> = {
  done: 'bg-[#F3D3B8] text-ink',
  current: 'bg-transparent text-white ring-2 ring-[#F3D3B8]',
  attention: 'bg-accent-light text-ink ring-4 ring-accent-light/30',
  todo: 'bg-transparent text-white/50 ring-1 ring-white/30',
}

/** A horizontal journey tracker. On phones the labels shrink and the current step's detail shows below. */
export function StepTrack({
  steps,
  dark = false,
  label,
}: {
  steps: { key?: string; label: string; detail?: string; state: StepState }[]
  dark?: boolean
  label: string
}) {
  const dots = dark ? stepDotDark : stepDot
  const activeIndex = steps.findIndex((step) => step.state === 'attention' || step.state === 'current')
  const active = activeIndex >= 0 ? steps[activeIndex] : null
  return (
    <div>
    <ol aria-label={label} className="flex">
      {steps.map((step, index) => {
        const last = index === steps.length - 1
        const status =
          step.state === 'done' ? 'completed' : step.state === 'attention' ? 'needs your action' : step.state === 'current' ? 'in progress' : 'not started'
        return (
          <li
            key={step.key ?? step.label}
            aria-current={step.state === 'current' || step.state === 'attention' ? 'step' : undefined}
            className="relative flex min-w-0 flex-1 flex-col items-start gap-2"
          >
            <div className="flex w-full items-center">
              <span className={`relative z-10 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${dots[step.state]}`}>
                {step.state === 'done' ? (
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                ) : step.state === 'attention' ? (
                  <AlertTriangle className="size-3.5" aria-hidden />
                ) : (
                  index + 1
                )}
              </span>
              {!last ? (
                <span
                  aria-hidden
                  className={`ml-1.5 h-0.5 flex-1 rounded-full sm:ml-2 ${
                    step.state === 'done' ? (dark ? 'bg-[#F3D3B8]/70' : 'bg-navy/60') : dark ? 'bg-white/15' : 'bg-primary/10'
                  } mr-1.5 sm:mr-2`}
                />
              ) : null}
            </div>
            <div className="w-full min-w-0 pr-1 sm:pr-3">
              <p className={`truncate text-[11px] font-semibold sm:text-sm ${dark ? 'text-white' : step.state === 'todo' ? 'text-secondary' : 'text-primary'}`}>
                {step.label}
                <span className="sr-only">, {status}</span>
              </p>
              {step.detail ? (
                <p
                  className={`hidden text-xs sm:block ${
                    step.state === 'attention' ? (dark ? 'font-semibold text-[#F3D3B8]' : 'font-semibold text-accent-dark') : dark ? 'text-white/70' : 'text-secondary'
                  }`}
                >
                  {step.detail}
                </p>
              ) : null}
            </div>
          </li>
        )
      })}
    </ol>
    {active ? (
      <p aria-hidden className={`mt-3 text-sm sm:hidden ${dark ? 'text-white/80' : 'text-secondary'}`}>
        Step {activeIndex + 1} of {steps.length}: <span className={`font-semibold ${dark ? 'text-white' : 'text-primary'}`}>{active.label}</span>
        {active.detail ? ` · ${active.detail}` : ''}
      </p>
    ) : null}
    </div>
  )
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-xl bg-primary/[0.06] motion-reduce:animate-none ${className}`} />
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  pageTitle,
  children,
}: {
  icon: LucideIcon
  title: string
  body: ReactNode
  /** Adds a hidden page heading when the empty state is the whole page. */
  pageTitle?: string
  children?: ReactNode
}) {
  return (
    <section className={`${panel} px-6 py-12 text-center sm:px-10`}>
      {pageTitle ? <h1 className="sr-only">{pageTitle}</h1> : null}
      <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-sand text-accent-dark">
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="mt-5 font-display text-3xl text-primary sm:text-4xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-secondary">{body}</p>
      {children ? <div className="mt-6 flex flex-wrap justify-center gap-3">{children}</div> : null}
    </section>
  )
}

export type ToastMessage = { id: number; tone: 'ok' | 'error'; text: string; action?: { label: string; run: () => void } }

/** Fixed status messages, so a save at the bottom of a long page is still seen. */
export function Toasts({ items, onDismiss }: { items: ToastMessage[]; onDismiss: (id: number) => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-8">
      <div role="status" aria-live="polite" className="contents">
        {items
          .filter((item) => item.tone === 'ok')
          .map((item) => (
            <Toast key={item.id} item={item} onDismiss={onDismiss} />
          ))}
      </div>
      <div role="alert" className="contents">
        {items
          .filter((item) => item.tone === 'error')
          .map((item) => (
            <Toast key={item.id} item={item} onDismiss={onDismiss} />
          ))}
      </div>
    </div>
  )
}

function Toast({ item, onDismiss }: { item: ToastMessage; onDismiss: (id: number) => void }) {
  useEffect(() => {
    if (item.tone === 'error') return
    const timer = window.setTimeout(() => onDismiss(item.id), item.action ? 7000 : 4000)
    return () => window.clearTimeout(timer)
  }, [item, onDismiss])

  return (
    <div
      className={`toast-in pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm shadow-[0_18px_44px_rgba(11,20,38,0.22)] ${
        item.tone === 'error' ? 'bg-[#5C2A14] text-white' : 'bg-ink text-white'
      }`}
    >
      {item.tone === 'error' ? (
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#F3D3B8]" aria-hidden />
      ) : (
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#F3D3B8]" aria-hidden />
      )}
      <p className="flex-1 leading-relaxed">{item.text}</p>
      {item.action ? (
        <button
          type="button"
          onClick={() => {
            item.action?.run()
            onDismiss(item.id)
          }}
          className="-my-1 min-h-8 cursor-pointer rounded-full px-2.5 font-semibold text-[#F3D3B8] hover:bg-white/10"
        >
          {item.action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss message"
        onClick={() => onDismiss(item.id)}
        className="-my-1 -mr-1 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  )
}

export function StatusPill({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'attention' | 'ok' | 'live' }) {
  const tones = {
    neutral: 'bg-background text-secondary ring-1 ring-primary/10',
    attention: 'bg-accent/12 text-accent-dark ring-1 ring-accent/25',
    ok: 'bg-navy/[0.07] text-navy ring-1 ring-navy/15',
    live: 'bg-[#E6F6EC] text-[#1C6B3A] ring-1 ring-[#1C6B3A]/20',
  }
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}>{children}</span>
}
