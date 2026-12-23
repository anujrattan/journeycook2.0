import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, Plane, type LucideIcon } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { brand } from '../../config/brand'
import { changePassword, DeskSignedOut, signIn, type DeskSession } from '../../lib/crmClient'
import { cx } from '../../lib/crmFormat'
import { FlightGlobe } from './FlightGlobe'
import { HomeMap, TravelTicket } from './TravelTicket'
import { Button, Field, IconButton, Input, Notice } from './ui'

/** A ticket with the form on it, beside a globe of routes. On phones the globe sits above the ticket. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="content" className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:p-3">
      <div className="relative -mt-7 flex flex-1 flex-col items-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:mt-0 lg:justify-center lg:px-8 lg:py-2">
        <HomeMap />
        <TravelTicket>{children}</TravelTicket>
        <div className="crm-in relative mt-1 flex flex-wrap justify-center gap-x-6 text-sm text-crm-soft lg:mt-3" style={{ animationDelay: '120ms' }}>
          {brand.websiteUrl ? (
            <a className="inline-flex min-h-11 items-center gap-1.5 font-medium underline-offset-4 hover:text-crm-ink hover:underline" href={brand.websiteUrl}>
              <ArrowLeft className="size-4" aria-hidden />
              {brand.name} website
            </a>
          ) : null}
          {brand.supportEmail ? (
            <a className="inline-flex min-h-11 items-center font-medium text-crm-accent-strong underline-offset-4 hover:underline" href={`mailto:${brand.supportEmail}`}>
              Trouble signing in?
            </a>
          ) : null}
        </div>
      </div>
      <div className="relative order-first h-[clamp(9rem,28dvh,17rem)] shrink-0 overflow-hidden rounded-b-3xl bg-crm-deep text-white lg:order-none lg:h-auto lg:rounded-[1.75rem]">
        <FlightGlobe />
        <p className="crm-in absolute top-12 left-12 hidden max-w-lg font-display text-[clamp(2.25rem,3.3vw,3.25rem)] leading-[1.06] font-semibold text-balance lg:block">{brand.tagline}</p>
      </div>
    </main>
  )
}

/** The larger fields on the ticket, with room for an icon at the start. */
const TICKET_INPUT = 'min-h-13! rounded-2xl! bg-crm-sunken! pl-12! text-base! focus:bg-crm-panel!'

function FieldIcon({ icon: Icon }: { icon: LucideIcon }) {
  return <Icon className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-crm-faint transition-colors duration-200 group-focus-within:text-crm-accent-strong" aria-hidden />
}

function PasswordInput({ ticket = false, ...props }: ComponentProps<'input'> & { ticket?: boolean }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="group relative">
      <Input {...props} type={shown ? 'text' : 'password'} className={cx('pr-12', ticket && TICKET_INPUT)} />
      {ticket ? <FieldIcon icon={LockKeyhole} /> : null}
      <IconButton
        label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown((value) => !value)}
        className={cx('absolute! top-1/2 -translate-y-1/2', ticket ? 'right-1.5' : 'right-0')}
      >
        {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </IconButton>
    </div>
  )
}

function TakeOffButton({ pending, label, pendingLabel }: { pending: boolean; label: string; pendingLabel: string }) {
  return (
    <Button type="submit" variant="primary" disabled={pending} aria-busy={pending || undefined} className="group relative mt-1 min-h-13! w-full overflow-hidden rounded-2xl! text-base! disabled:opacity-100!">
      {pending ? pendingLabel : label}
      <span className={cx('absolute inset-x-5 flex justify-end', pending && 'crm-fly')} aria-hidden>
        <Plane className="size-5 rotate-45 fill-current transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none" />
      </span>
    </Button>
  )
}

export function LoginForm({ onSuccess }: { onSuccess: (session: DeskSession) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      onSuccess(await signIn(email, password))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'That email and password do not match.')
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <h1 className="text-3xl font-semibold sm:text-4xl">Welcome back</h1>
      <p className="mt-1.5 text-sm text-crm-soft">Sign in to {brand.name} {brand.productName}.</p>
      <div className="mt-6 grid gap-5 sm:mt-8">
        <Field label="Email" htmlFor="crm-email">
          <div className="group relative">
            <Input id="crm-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required className={TICKET_INPUT} />
            <FieldIcon icon={Mail} />
          </div>
        </Field>
        <Field label="Password" htmlFor="crm-password">
          <PasswordInput ticket id="crm-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <TakeOffButton pending={pending} label="Sign in" pendingLabel="Signing in" />
      </div>
    </form>
  )
}

export function PasswordForm({
  onSignedOut,
  onChanged,
  forced = false,
}: {
  onSignedOut: () => void
  onChanged: () => void
  forced?: boolean
}) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (newPassword !== confirmPassword) {
      setError('The two new passwords do not match.')
      return
    }
    setPending(true)
    setError(null)
    try {
      await changePassword(currentPassword, newPassword)
      onChanged()
    } catch (reason: unknown) {
      if (reason instanceof DeskSignedOut) {
        onSignedOut()
        return
      }
      setError(reason instanceof Error ? reason.message : 'The password did not change.')
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <Field label={forced ? 'Temporary password' : 'Current password'} htmlFor="crm-current-password">
        <PasswordInput ticket={forced} id="crm-current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
      </Field>
      <Field label="New password" htmlFor="crm-new-password" hint="At least 10 characters.">
        <PasswordInput ticket={forced} id="crm-new-password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={10} />
      </Field>
      <Field label="Confirm new password" htmlFor="crm-confirm-password">
        <PasswordInput ticket={forced} id="crm-confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={10} />
      </Field>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {forced ? (
        <TakeOffButton pending={pending} label="Save and continue" pendingLabel="Saving" />
      ) : (
        <Button type="submit" variant="primary" busy={pending} className="w-full">
          Change password
        </Button>
      )}
    </form>
  )
}
