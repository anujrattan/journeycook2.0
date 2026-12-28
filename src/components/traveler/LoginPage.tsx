import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { destinations } from '../../data/destinations'
import { navigate } from '../../lib/navigate'
import {
  requestTravelerPasswordReset,
  resendTravelerVerification,
  signInTraveler,
  signUpTraveler,
  TravelerAuthError,
  useTravelerAuth,
} from '../../lib/travelerClient'
import { Link } from '../portal/Link'

type Mode = 'login' | 'signup' | 'forgot'

const field =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/12 bg-background px-4 text-base text-primary transition-colors focus:border-navy focus:outline-none'
const cta =
  'inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy disabled:cursor-not-allowed disabled:opacity-45'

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
  const [showPassword, setShowPassword] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(verified ? 'Your email is verified. You can sign in now.' : null)
  const [needsResend, setNeedsResend] = useState(false)

  const target = safeNext(next)
  const hero = destinations.find((place) => place.slug === 'kerala') ?? destinations[0]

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

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-5 py-6 sm:px-10 sm:py-8">
        <Link href="/" className="-my-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-secondary hover:text-primary">
          <ArrowLeft className="size-4" aria-hidden />
          Back to website
        </Link>
        <div className="m-auto w-full max-w-md py-6">
          <div className="w-full rounded-[2rem] bg-white p-7 shadow-[0_24px_60px_rgba(11,20,38,0.08)] ring-1 ring-primary/[0.06] sm:p-10">
          <Link href="/" className="mx-auto mb-6 block w-fit sm:mb-7" aria-label="JourneyCook, home">
            <img src="/assets/logos/JC - No bg.png" alt="JourneyCook" width={801} height={311} className="h-[4.5rem] w-auto object-contain sm:h-[5.5rem]" />
          </Link>
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Traveler account</p>
          <h1 className="mt-3 font-display text-4xl leading-tight text-primary sm:text-5xl">
            {mode === 'login' ? 'Welcome back.' : mode === 'signup' ? 'Create your account.' : 'Reset your password.'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-secondary">
            {mode === 'login'
              ? 'View your trips, approve itineraries, track enquiries, and manage saved holidays.'
              : mode === 'signup'
                ? 'Verify your email once to automatically link your past enquiries and booked trips.'
                : 'Enter your email and we will send a password reset link.'}
          </p>

          {info ? (
            <p role="status" className="mt-5 flex items-start gap-2.5 rounded-2xl bg-sand/70 px-4 py-3 text-sm text-primary">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-navy" aria-hidden />
              <span>{info}</span>
            </p>
          ) : null}

          {error ? (
            <div role="alert" className="mt-5 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
              <p>{error}</p>
              {needsResend ? (
                <button
                  type="button"
                  disabled={pending || !email.includes('@')}
                  onClick={() => void onResend()}
                  className="mt-2 cursor-pointer font-semibold text-navy underline underline-offset-4 disabled:opacity-50"
                >
                  Resend verification email
                </button>
              ) : null}
            </div>
          ) : null}

          <form className="mt-7 grid gap-4" onSubmit={(event) => void onSubmit(event)}>
            {mode === 'signup' ? (
              <div>
                <label htmlFor="auth-name" className="text-sm font-semibold text-primary">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={80}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={field}
                />
              </div>
            ) : null}

            <div>
              <label htmlFor="auth-email" className="text-sm font-semibold text-primary">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={field}
              />
            </div>

            {mode !== 'forgot' ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="text-sm font-semibold text-primary">
                    Password
                  </label>
                  {mode === 'login' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot')
                        setError(null)
                        setInfo(null)
                      }}
                      className="cursor-pointer text-xs font-semibold text-navy hover:underline"
                    >
                      Forgot password?
                    </button>
                  ) : null}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={`${field} pr-12`}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute top-[calc(50%+4px)] right-1.5 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-secondary hover:bg-background hover:text-primary"
                  >
                    {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                  </button>
                </div>
              </div>
            ) : null}

            <button type="submit" disabled={pending} className={`${cta} mt-2`}>
              {pending
                ? 'Please wait…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Send reset link'}
              <ArrowRight className="size-4" aria-hidden />
            </button>
            {mode === 'signup' ? (
              <p className="text-xs leading-relaxed text-secondary">
                By creating an account you agree to our{' '}
                <a href="/terms" target="_blank" rel="noreferrer" className="font-semibold text-navy hover:underline">
                  terms
                </a>{' '}
                and{' '}
                <a href="/privacy" target="_blank" rel="noreferrer" className="font-semibold text-navy hover:underline">
                  privacy policy
                </a>
                .
              </p>
            ) : null}
          </form>

          <div className="mt-6 border-t border-subtle pt-5 text-center text-sm text-secondary">
            {mode === 'login' ? (
              <>
                New to JourneyCook?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup')
                    setError(null)
                    setInfo(null)
                  }}
                  className="cursor-pointer font-semibold text-navy hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setError(null)
                    setInfo(null)
                  }}
                  className="cursor-pointer font-semibold text-navy hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </div>
          </div>
        </div>
        <p className="text-xs text-muted">© {new Date().getFullYear()} JourneyCook</p>
      </div>

      <div className="relative hidden overflow-hidden bg-ink lg:block" aria-hidden>
        {hero ? (
          <img
            src={hero.image.replace('w=1800', 'w=1600')}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-70"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-ink/15" />
        <div className="relative flex h-full flex-col justify-end p-14 text-white">
          <p className="text-xs font-semibold tracking-[0.18em] text-[#7DD3FC] uppercase">One place for every holiday</p>
          <p className="mt-4 max-w-md font-display text-5xl leading-[1.05]">
            Your routes, quotes, payments, and vouchers together.
          </p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80">
            Save favourite trips while you browse, compare them side by side, and approve your itinerary directly with your desk advisor.
          </p>
        </div>
      </div>
    </div>
  )
}
