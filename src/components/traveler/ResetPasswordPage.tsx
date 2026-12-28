import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { navigate } from '../../lib/navigate'
import { finishPasswordReset, TravelerAuthError } from '../../lib/travelerClient'
import { Link } from '../portal/Link'
import { cta, field } from './dashboard/ui'

/** Where the link in the reset email lands. */
export function ResetPasswordPage({ token: given }: { token: string }) {
  const [token] = useState(given)
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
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
    <div className="flex min-h-dvh flex-col bg-background px-5 py-6 sm:px-10 sm:py-8">
      <Link href="/login" className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-secondary hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden />
        Sign in
      </Link>
      <main className="m-auto w-full max-w-md py-6">
        <div className="rounded-[2rem] bg-white p-7 shadow-[0_24px_60px_rgba(11,20,38,0.08)] ring-1 ring-primary/[0.06] sm:p-10">
          <Link href="/" className="mx-auto mb-7 block w-fit" aria-label="JourneyCook, home">
            <img src="/assets/logos/JC - No bg.png" alt="JourneyCook" width={801} height={311} className="h-[4.5rem] w-auto object-contain sm:h-[5.5rem]" />
          </Link>
          <h1 className="font-display text-4xl leading-tight text-primary">{spent ? 'This link no longer works.' : 'Choose a new password.'}</h1>
          <p className="mt-3 text-sm leading-relaxed text-secondary">{spent ? 'Reset links work once, for 30 minutes. Ask for a new one and use the latest email.' : 'Use at least 8 characters. You are signed in as soon as it is saved.'}</p>
          {error && !spent ? (
            <p role="alert" className="mt-5 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
          {spent ? (
            <button type="button" onClick={() => navigate('/login?forgot=1')} className={`${cta} mt-7 min-h-12 w-full`}>
              Get a new link
              <ArrowRight className="size-4" aria-hidden />
            </button>
          ) : (
            <form onSubmit={(event) => void onSubmit(event)} className="mt-7 grid gap-4">
              <div>
                <label htmlFor="new-password" className="text-sm font-semibold text-primary">
                  New password
                </label>
                <div className="relative">
                  <input id="new-password" type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className={`${field} pr-12`} />
                  <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((value) => !value)} className="absolute top-[calc(50%+3px)] right-1.5 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-secondary hover:text-primary">
                    {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="new-password-again" className="text-sm font-semibold text-primary">
                  New password again
                </label>
                <input id="new-password-again" type={show ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} value={again} onChange={(event) => setAgain(event.target.value)} className={field} />
              </div>
              <button type="submit" disabled={pending} className={`${cta} mt-2 min-h-12 w-full`}>
                {pending ? 'Saving…' : 'Save and sign in'}
                <ArrowRight className="size-4" aria-hidden />
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
