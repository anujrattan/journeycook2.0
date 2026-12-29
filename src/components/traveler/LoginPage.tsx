import { Mail, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { navigate } from '../../lib/navigate'
import {
  requestTravelerPasswordReset,
  resendTravelerVerification,
  signInTraveler,
  signUpTraveler,
  TravelerAuthError,
  useTravelerAuth,
} from '../../lib/travelerClient'
import { Field, Notice } from '../crm/ui'
import { TakeOffButton, TicketInput, TicketLayout, TicketPassword } from './TicketLogin'

type Mode = 'login' | 'signup' | 'forgot'

const WORDS: Record<Mode, { title: string; intro: string; action: string }> = {
  login: { title: 'Welcome back', intro: 'See your trips, approve itineraries and keep track of payments.', action: 'Sign in' },
  signup: { title: 'Create your account', intro: 'Verify your email once and your past enquiries and trips appear here.', action: 'Create account' },
  forgot: { title: 'Reset your password', intro: 'Enter your email and we will send a password reset link.', action: 'Send reset link' },
}

const textButton = 'cursor-pointer font-semibold text-crm-accent-strong underline-offset-4 hover:underline'

function safeNext(next: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return '/dashboard'
  return next
}

export function LoginPage({ verified, forgot = false, next }: { verified: boolean; forgot?: boolean; next: string }) {
  const auth = useTravelerAuth()
  const [mode, setMode] = useState<Mode>(forgot ? 'forgot' : 'login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(verified ? 'Your email is verified. You can sign in now.' : null)
  const [needsResend, setNeedsResend] = useState(false)

  const target = safeNext(next)

  useEffect(() => {
    if (auth.ready && auth.email) {
      navigate(target, { replace: true })
    }
  }, [auth.ready, auth.email, target])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    setInfo(null)
    setNeedsResend(false)
    try {
      if (mode === 'login') {
        await signInTraveler(email, password)
        navigate(target, { replace: true })
        return
      }
      if (mode === 'signup') {
        const result = await signUpTraveler(name, email, password)
        if (!result.needsVerification) {
          navigate(target, { replace: true })
          return
        }
        setInfo(result.message ?? 'Check your inbox to verify your email, then sign in.')
        setMode('login')
        setPassword('')
        return
      }
      const message = await requestTravelerPasswordReset(email)
      setInfo(message)
    } catch (reason: unknown) {
      if (reason instanceof TravelerAuthError && reason.code === 'email_not_verified') {
        setNeedsResend(true)
      }
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.')
    } finally {
      setPending(false)
    }
  }

  async function onResend() {
    setPending(true)
    setError(null)
    try {
      const message = await resendTravelerVerification(email)
      setInfo(message)
      setNeedsResend(false)
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The email could not be sent.')
    } finally {
      setPending(false)
    }
  }

  function switchTo(next: Mode) {
    setMode(next)
    setError(null)
    setInfo(null)
  }

  const words = WORDS[mode]
  return (
    <TicketLayout>
      <form onSubmit={(event) => void onSubmit(event)}>
        <h1 className="text-3xl font-semibold sm:text-4xl">{words.title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-crm-soft">{words.intro}</p>
        <div className="mt-6 grid gap-5">
          {info ? <Notice tone="ok">{info}</Notice> : null}
          {mode === 'signup' ? (
            <Field label="Full name" htmlFor="auth-name">
              <TicketInput icon={UserRound} id="auth-name" type="text" autoComplete="name" required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
          ) : null}
          <Field label="Email" htmlFor="auth-email">
            <TicketInput icon={Mail} id="auth-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          {mode !== 'forgot' ? (
            <div className="relative">
              <Field label="Password" htmlFor="auth-password">
                <TicketPassword
                  id="auth-password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  minLength={mode === 'signup' ? 8 : 1}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
              {mode === 'login' ? (
                <button type="button" onClick={() => switchTo('forgot')} className={`${textButton} absolute -top-3 right-0 inline-flex min-h-11 items-center text-[13px]`}>
                  Forgot password?
                </button>
              ) : null}
            </div>
          ) : null}
          {error ? (
            <Notice tone="bad">
              {error}
              {needsResend ? (
                <button type="button" disabled={pending || !email.includes('@')} onClick={() => void onResend()} className="mt-1 flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4 disabled:opacity-50">
                  Resend verification email
                </button>
              ) : null}
            </Notice>
          ) : null}
          <TakeOffButton pending={pending} label={words.action} pendingLabel="Please wait" />
        </div>
        {mode === 'signup' ? (
          <p className="mt-4 text-xs leading-relaxed text-crm-soft">
            By creating an account you agree to our{' '}
            <a href="/terms" target="_blank" rel="noreferrer" className={textButton}>
              terms
            </a>{' '}
            and{' '}
            <a href="/privacy" target="_blank" rel="noreferrer" className={textButton}>
              privacy policy
            </a>
            .
          </p>
        ) : null}
        <p className="mt-3 -mb-3 text-center text-sm text-crm-soft">
          {mode === 'login' ? 'New to JourneyCook?' : 'Already have an account?'}{' '}
          <button type="button" onClick={() => switchTo(mode === 'login' ? 'signup' : 'login')} className={`${textButton} inline-flex min-h-11 items-center`}>
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </form>
    </TicketLayout>
  )
}
