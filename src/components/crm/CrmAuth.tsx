import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { brand } from '../../config/brand'
import { changePassword, DeskSignedOut, signIn, type DeskSession } from '../../lib/crmClient'
import { cx } from '../../lib/crmFormat'
import { Button, Field, IconButton, Input, Notice } from './ui'

/** A card with the form on it, beside a photo. Phones get the card alone. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="content" className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        {brand.websiteUrl ? (
          <a className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-crm-soft hover:text-crm-ink" href={brand.websiteUrl}>
            <ArrowLeft className="size-4" aria-hidden />
            {brand.name} website
          </a>
        ) : null}
        <div className="m-auto w-full max-w-md py-6">
          <div className="crm-in rounded-[2rem] bg-crm-panel p-7 shadow-crm-lift sm:p-10">
            <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="mx-auto mb-6 h-[4.5rem] w-auto object-contain sm:mb-7 sm:h-[5.5rem]" />
            {children}
          </div>
        </div>
        <p className="flex min-h-6 flex-wrap items-center justify-between gap-x-6 text-xs text-crm-faint">
          © {new Date().getFullYear()} {brand.name}
          {brand.supportEmail ? (
            <a className="inline-flex min-h-11 items-center font-medium text-crm-accent-strong underline-offset-4 hover:underline" href={`mailto:${brand.supportEmail}`}>
              Trouble signing in?
            </a>
          ) : null}
        </p>
      </div>
      <div className="relative hidden overflow-hidden bg-crm-deep text-white lg:block">
        <img src={brand.photo} alt="" className="absolute inset-0 size-full object-cover opacity-75" />
        <div className="absolute inset-0 bg-gradient-to-t from-crm-deep via-crm-deep/40 to-crm-deep/10" />
        <p className="absolute inset-x-14 bottom-14 max-w-lg font-display text-[clamp(2.25rem,3.3vw,3.25rem)] leading-[1.06] font-semibold text-balance">{brand.tagline}</p>
      </div>
    </main>
  )
}

/** The larger fields and button used before anyone is signed in. */
const LARGE = 'min-h-12! rounded-xl! px-4! text-base!'
const LARGE_BUTTON = 'mt-2 min-h-12! w-full rounded-full!'

function PasswordInput({ large = false, ...props }: ComponentProps<'input'> & { large?: boolean }) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className={cx(large && LARGE, 'pr-12!')} />
      <IconButton
        label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown((value) => !value)}
        className={cx('absolute! top-1/2 -translate-y-1/2', large ? 'right-1' : 'right-0')}
      >
        {shown ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
      </IconButton>
    </div>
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
      <h1 className="text-4xl font-semibold sm:text-[2.75rem]">Welcome back</h1>
      <p className="mt-3 text-sm leading-relaxed text-crm-soft">Sign in to {brand.name} {brand.productName}.</p>
      <div className="mt-7 grid gap-4">
        <Field label="Email" htmlFor="crm-email">
          <Input id="crm-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required className={LARGE} />
        </Field>
        <Field label="Password" htmlFor="crm-password">
          <PasswordInput large id="crm-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <Button type="submit" variant="primary" busy={pending} className={LARGE_BUTTON}>
          {pending ? 'Signing in' : 'Sign in'}
          {pending ? null : <ArrowRight className="size-4" aria-hidden />}
        </Button>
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
        <PasswordInput large={forced} id="crm-current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
      </Field>
      <Field label="New password" htmlFor="crm-new-password" hint="At least 10 characters.">
        <PasswordInput large={forced} id="crm-new-password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={10} />
      </Field>
      <Field label="Confirm new password" htmlFor="crm-confirm-password">
        <PasswordInput large={forced} id="crm-confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={10} />
      </Field>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button type="submit" variant="primary" busy={pending} className={forced ? LARGE_BUTTON : 'w-full'}>
        {forced ? 'Save and continue' : 'Change password'}
      </Button>
    </form>
  )
}
