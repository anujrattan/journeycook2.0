import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { navigate } from '../../../lib/navigate'
import { changePassword, TravelerSignedOut } from '../../../lib/travelerClient'
import { field, panel, quiet } from './ui'

export function ChangePassword({ onNotice }: { onNotice: (message: string) => void }) {
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await changePassword(current, password)
      setCurrent('')
      setPassword('')
      onNotice('Your password was changed.')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      setError(reason instanceof Error ? reason.message : 'Your password did not change.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className={`${panel} mt-6 p-5 sm:p-6 lg:ml-[19.5rem]`}>
      <h2 className="flex items-center gap-2.5 font-display text-2xl text-primary">
        <KeyRound className="size-5 text-navy" aria-hidden />
        Password
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pw-current" className="text-sm font-semibold text-primary">
            Current password
          </label>
          <input id="pw-current" type="password" autoComplete="current-password" required value={current} onChange={(event) => setCurrent(event.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="pw-new" className="text-sm font-semibold text-primary">
            New password
          </label>
          <input id="pw-new" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className={field} />
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={`${quiet} mt-4`}>
        {pending ? 'Saving…' : 'Change password'}
      </button>
    </form>
  )
}
