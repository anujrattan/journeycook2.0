import { CalendarCheck, Eye, EyeOff, Inbox, Route } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { brand } from '../../config/brand'
import { changePassword, DeskSignedOut, signIn, type DeskSession } from '../../lib/crmClient'
import { cx } from '../../lib/crmFormat'
import { Button, Field, IconButton, Input, Notice } from './ui'

const PREVIEW = [
  { icon: Inbox, hue: 'mango', className: 'left-[8%] top-[13%] w-[58%]', delay: '0s' },
  { icon: Route, hue: 'lagoon', className: 'right-[7%] top-[31%] w-[52%]', delay: '-2.6s' },
  { icon: CalendarCheck, hue: 'orchid', className: 'left-[17%] top-[49%] w-[56%]', delay: '-5.2s' },
] as const

/** Form on the left, a floating accent card on the right. Phones get the form alone. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="content" className="grid min-h-dvh p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-4 py-6 sm:px-12">
        <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="crm-in h-14 w-auto self-start object-contain" />
        <div className="crm-in m-auto w-full max-w-sm py-12">{children}</div>
        {brand.supportEmail ? (
          <p className="text-sm text-crm-soft">
            Trouble signing in?{' '}
            <a className="font-medium text-crm-accent-strong underline-offset-4 hover:underline" href={`mailto:${brand.supportEmail}`}>
              {brand.supportEmail}
            </a>
          </p>
        ) : null}
      </div>
      <div className="relative hidden flex-col justify-end overflow-hidden rounded-[1.75rem] bg-crm-deep p-14 text-white shadow-crm-float lg:flex" aria-hidden>
        <div className="absolute inset-0 bg-[radial-gradient(40rem_30rem_at_95%_-5%,color-mix(in_oklab,var(--crm-coral)_45%,transparent),transparent_68%),radial-gradient(38rem_30rem_at_105%_85%,color-mix(in_oklab,var(--crm-violet)_32%,transparent),transparent_70%),radial-gradient(26rem_20rem_at_-5%_20%,color-mix(in_oklab,var(--crm-orchid)_18%,transparent),transparent_70%)]" />
        {PREVIEW.map((card) => (
          <div key={card.className} data-hue={card.hue} className={cx('crm-drift absolute flex items-center gap-4 rounded-2xl border border-white/20 bg-white/10 p-5 shadow-[0_24px_48px_-16px_rgb(0_0_0/0.4)] backdrop-blur-xl', card.className)} style={{ animationDelay: card.delay }}>
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl crm-bright">
              <card.icon className="size-5" />
            </span>
            <span className="grid flex-1 gap-2.5">
              <span className="h-2.5 w-3/5 rounded-full bg-white/80" />
              <span className="h-2 w-4/5 rounded-full bg-white/35" />
            </span>
          </div>
        ))}
        <p className="relative text-sm font-medium opacity-80">{brand.productName}</p>
        <p className="relative mt-3 max-w-md font-display text-[2.75rem] leading-[1.08] font-semibold text-balance">{brand.tagline}</p>
      </div>
    </main>
  )
}

function PasswordInput(props: ComponentProps<'input'>) {
  const [shown, setShown] = useState(false)
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className="pr-12" />
      <IconButton
        label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        onClick={() => setShown((value) => !value)}
        className="absolute! top-1/2 right-0 -translate-y-1/2"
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
      <h1 className="text-3xl font-semibold">Welcome back</h1>
      <p className="mt-1.5 text-sm text-crm-soft">Sign in with your work email.</p>
      <div className="mt-8 grid gap-5">
        <Field label="Email" htmlFor="crm-email">
          <Input id="crm-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="crm-password">
          <PasswordInput id="crm-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <Button type="submit" variant="primary" busy={pending} className="w-full sm:min-h-11!">
          Sign in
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
        <PasswordInput id="crm-current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
      </Field>
      <Field label="New password" htmlFor="crm-new-password" hint="At least 10 characters.">
        <PasswordInput id="crm-new-password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required minLength={10} />
      </Field>
      <Field label="Confirm new password" htmlFor="crm-confirm-password">
        <PasswordInput id="crm-confirm-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required minLength={10} />
      </Field>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Button type="submit" variant="primary" busy={pending} className="w-full">
        {forced ? 'Save and continue' : 'Change password'}
      </Button>
    </form>
  )
}
