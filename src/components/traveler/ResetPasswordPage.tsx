import { useEffect, useState, type FormEvent } from 'react'
import { navigate } from '../../lib/navigate'
import { finishPasswordReset, TravelerAuthError } from '../../lib/travelerClient'
import { Button, Field, Notice } from '../crm/ui'
import { TakeOffButton, TicketLayout, TicketPassword } from './TicketLogin'

/** Where the link in the reset email lands. */
export function ResetPasswordPage({ token: given }: { token: string }) {
  const [token] = useState(given)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [spent, setSpent] = useState(!given)

  // The link works like a key, so it should not stay in the address bar or the history.
  useEffect(() => {
    if (given) window.history.replaceState(null, '', '/reset-password')
  }, [given])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (password !== again) return setError('The two passwords are not the same.')
    setPending(true)
    setError(null)
    try {
      await finishPasswordReset(token, password)
      navigate('/dashboard', { replace: true })
    } catch (reason: unknown) {
      if (reason instanceof TravelerAuthError && reason.code === 'link_used') setSpent(true)
      setError(reason instanceof Error ? reason.message : 'That did not work. Please try again.')
      setPending(false)
    }
  }

  return (
    <TicketLayout back={{ href: '/login', label: 'Back to sign in' }}>
      <h1 className="text-3xl font-semibold sm:text-4xl">{spent ? 'This link no longer works' : 'Choose a new password'}</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-crm-soft">
        {spent ? 'Reset links work once, for 30 minutes. Ask for a new one and use the latest email.' : 'Use at least 8 characters. You are signed in as soon as it is saved.'}
      </p>
      {spent ? (
        <Button variant="primary" onClick={() => navigate('/login?forgot=1')} className="mt-6 min-h-13! w-full rounded-2xl! text-base!">
          Get a new link
        </Button>
      ) : (
        <form onSubmit={(event) => void onSubmit(event)} className="mt-6 grid gap-5">
          <Field label="New password" htmlFor="new-password">
            <TicketPassword id="new-password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <Field label="New password again" htmlFor="new-password-again">
            <TicketPassword id="new-password-again" autoComplete="new-password" required minLength={8} maxLength={72} value={again} onChange={(event) => setAgain(event.target.value)} />
          </Field>
          {error ? <Notice tone="bad">{error}</Notice> : null}
          <TakeOffButton pending={pending} label="Save and sign in" pendingLabel="Saving" />
        </form>
      )}
    </TicketLayout>
  )
}
