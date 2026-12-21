import { Eye, EyeOff } from 'lucide-react'
import { useState, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { brand } from '../../config/brand'
import { changePassword, DeskSignedOut, signIn, type DeskSession } from '../../lib/crmClient'
import { Button, Field, IconButton, Input, Notice } from './ui'

/** Form on the left, the agency's colour on the right. Phones get the form alone. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main id="content" className="grid min-h-dvh bg-crm-panel lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <img src={brand.logo.src} alt={brand.name} width={brand.logo.width} height={brand.logo.height} className="h-14 w-auto self-start object-contain" />
        <div className="m-auto w-full max-w-sm py-12">{children}</div>
        {brand.supportEmail ? (
          <p className="text-sm text-crm-soft">
            Trouble signing in?{' '}
            <a className="font-semibold text-crm-accent underline-offset-4 hover:underline" href={`mailto:${brand.supportEmail}`}>
              {brand.supportEmail}
            </a>
          </p>
        ) : null}
      </div>
      <div className="relative hidden flex-col justify-end overflow-hidden bg-crm-accent p-14 text-crm-on-accent lg:flex" aria-hidden>
        <svg viewBox="0 0 600 600" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor">
          <g opacity="0.16">
            {[90, 170, 250, 330, 410, 490].map((radius) => (
              <circle key={radius} cx="420" cy="190" r={radius} />
            ))}
          </g>
          <path d="M70 330C170 130 330 90 420 190S560 330 620 250" strokeWidth="2" strokeDasharray="2 9" strokeLinecap="round" opacity="0.75" />
          <g fill="currentColor" stroke="none">
            <circle cx="70" cy="330" r="6" />
            <circle cx="420" cy="190" r="6" />
            <circle cx="420" cy="190" r="15" opacity="0.2" />
          </g>
        </svg>
        <p className="relative text-sm font-semibold opacity-80">{brand.productName}</p>
        <p className="relative mt-3 max-w-md text-4xl leading-[1.15] font-bold tracking-tight text-balance">{brand.tagline}</p>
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
      <h1 className="text-2xl font-bold tracking-tight">Sign in</h1>
      <p className="mt-1.5 text-sm text-crm-soft">Use your work email and password.</p>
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
