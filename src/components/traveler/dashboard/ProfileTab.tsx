import { BadgeCheck, HeartPulse, LogOut, Mail, Plane, UserRound } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { navigate } from '../../../lib/navigate'
import { saveTravelerProfile, TravelerSignedOut, useTravelerAuth } from '../../../lib/travelerClient'
import { ChangePassword } from './ChangePassword'
import { cta, eyebrow, field, panel, PageHead, ProgressBar, quiet, StatusPill } from './ui'

const MEAL_OPTIONS = ['Vegetarian', 'Jain', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'No beef', 'No pork', 'Gluten-free']
const ROOM_OPTIONS = ['King bed', 'Twin beds', 'Connecting rooms', 'Extra bed for a child', 'High floor', 'Ground floor']
const CITY_OPTIONS = ['Delhi', 'Mumbai', 'Bengaluru', 'Chandigarh', 'Hyderabad', 'Chennai', 'Kolkata', 'Ahmedabad', 'Pune', 'Amritsar', 'Jaipur', 'Kochi']

export function MealOptions() {
  return (
    <datalist id="meal-options">
      {MEAL_OPTIONS.map((option) => (
        <option key={option} value={option} />
      ))}
    </datalist>
  )
}

export function ProfileTab({
  onSaved,
  onError,
  onSignOut,
}: {
  onSaved: (message: string) => void
  onError: (message: string) => void
  onSignOut: () => void
}) {
  const auth = useTravelerAuth()
  const profile = auth.profile
  const initial = {
    name: profile?.name ?? '',
    phone: profile?.phone ?? '',
    departureCity: profile?.departureCity ?? '',
    meal: profile?.meal ?? '',
    room: profile?.room ?? '',
    emergencyName: profile?.emergencyName ?? '',
    emergencyPhone: profile?.emergencyPhone ?? '',
  }
  const [form, setForm] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [pending, setPending] = useState(false)

  const dirty = (Object.keys(form) as (keyof typeof form)[]).some((key) => form[key] !== saved[key])
  const filled = (Object.keys(form) as (keyof typeof form)[]).filter((key) => form[key].trim()).length
  const total = Object.keys(form).length

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      await saveTravelerProfile(form)
      setSaved(form)
      onSaved('Your profile and travel preferences are saved.')
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) return navigate('/login?next=%2Fdashboard', { replace: true })
      onError(reason instanceof Error ? reason.message : 'Your profile did not save.')
    } finally {
      setPending(false)
    }
  }

  const initials = (form.name || auth.email || 'T')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

  return (
    <div className="pb-24 lg:pb-0">
      <PageHead eyebrow="Account" title="Profile & preferences" description="Saved once, used to pre-fill enquiries and shared with your advisor for every booking." />

      <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start">
        <aside className={`${panel} p-5 sm:p-6 lg:sticky lg:top-24`}>
          <div className="flex items-center gap-4 lg:flex-col lg:items-start">
            <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-full bg-ink font-display text-2xl text-white">{initials}</span>
            <div className="min-w-0">
              <p className="truncate font-display text-2xl text-primary">{form.name || 'Your name'}</p>
              <p className="flex items-center gap-1.5 truncate text-sm text-secondary">
                <Mail className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{auth.email}</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {profile?.verified ? (
                  <StatusPill tone="ok">
                    <BadgeCheck className="size-3.5" aria-hidden />
                    Email verified
                  </StatusPill>
                ) : null}
                {profile?.isDemo ? <StatusPill tone="attention">Demo account</StatusPill> : null}
              </div>
            </div>
          </div>
          <div className="mt-6">
            <div className="mb-2 flex justify-between text-xs">
              <span className="font-semibold text-primary">Profile complete</span>
              <span className="text-secondary tabular-nums">
                {filled}/{total}
              </span>
            </div>
            <ProgressBar value={(filled / total) * 100} label={`Profile ${filled} of ${total} fields filled`} tone="accent" />
          </div>
          <button type="button" onClick={onSignOut} className={`${quiet} mt-6 w-full text-accent-dark`}>
            <LogOut className="size-4" aria-hidden />
            Sign out
          </button>
        </aside>

        <form onSubmit={(event) => void onSubmit(event)} className="grid gap-6">
          <Group icon={UserRound} title="Contact" hint="How your advisor reaches you.">
            <div className="sm:col-span-2">
              <label htmlFor="pref-name" className="text-sm font-semibold text-primary">
                Full name <span className="font-normal text-secondary">(as on passport)</span>
              </label>
              <input id="pref-name" autoComplete="name" maxLength={80} value={form.name} onChange={(event) => set('name', event.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="pref-phone" className="text-sm font-semibold text-primary">
                Mobile number
              </label>
              <input
                id="pref-phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                maxLength={40}
                placeholder="+91 98765 43210"
                value={form.phone}
                onChange={(event) => set('phone', event.target.value)}
                className={field}
              />
            </div>
            <div>
              <label htmlFor="pref-city" className="text-sm font-semibold text-primary">
                Departure city
              </label>
              <input
                id="pref-city"
                list="city-options"
                maxLength={80}
                placeholder="e.g. Delhi"
                value={form.departureCity}
                onChange={(event) => set('departureCity', event.target.value)}
                className={field}
              />
              <datalist id="city-options">
                {CITY_OPTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </div>
          </Group>

          <Group icon={Plane} title="Travel preferences" hint="Shared with hotels and airlines where possible.">
            <div>
              <label htmlFor="pref-meal" className="text-sm font-semibold text-primary">
                Meal preference
              </label>
              <input id="pref-meal" list="meal-options" maxLength={80} placeholder="e.g. Vegetarian" value={form.meal} onChange={(event) => set('meal', event.target.value)} className={field} />
              <MealOptions />
            </div>
            <div>
              <label htmlFor="pref-room" className="text-sm font-semibold text-primary">
                Room preference
              </label>
              <input id="pref-room" list="room-options" maxLength={80} placeholder="e.g. King bed" value={form.room} onChange={(event) => set('room', event.target.value)} className={field} />
              <datalist id="room-options">
                {ROOM_OPTIONS.map((option) => (
                  <option key={option} value={option} />
                ))}
              </datalist>
            </div>
          </Group>

          <Group icon={HeartPulse} title="Emergency contact" hint="Someone at home we can call if something goes wrong on the trip.">
            <div>
              <label htmlFor="pref-em-name" className="text-sm font-semibold text-primary">
                Name
              </label>
              <input id="pref-em-name" maxLength={80} value={form.emergencyName} onChange={(event) => set('emergencyName', event.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="pref-em-phone" className="text-sm font-semibold text-primary">
                Phone
              </label>
              <input
                id="pref-em-phone"
                type="tel"
                inputMode="tel"
                maxLength={40}
                value={form.emergencyPhone}
                onChange={(event) => set('emergencyPhone', event.target.value)}
                className={field}
              />
            </div>
          </Group>

          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-primary/[0.08] bg-white/95 px-4 py-3 backdrop-blur lg:static lg:rounded-[1.5rem] lg:border lg:px-6">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
              <p className="text-sm text-secondary" aria-live="polite">
                {dirty ? 'You have unsaved changes.' : 'All changes saved.'}
              </p>
              <div className="flex gap-2">
                {dirty ? (
                  <button type="button" className={quiet} onClick={() => setForm(saved)}>
                    Discard
                  </button>
                ) : null}
                <button type="submit" disabled={pending || !dirty} className={cta}>
                  {pending ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
      {profile?.isDemo ? null : <ChangePassword onNotice={onSaved} />}
    </div>
  )
}

function Group({ icon: Icon, title, hint, children }: { icon: typeof UserRound; title: string; hint: string; children: ReactNode }) {
  return (
    <fieldset className={`${panel} p-5 sm:p-7`}>
      <legend className="sr-only">{title}</legend>
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sand text-accent-dark">
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <div>
          <p className={eyebrow}>{title}</p>
          <p className="mt-0.5 text-sm text-secondary">{hint}</p>
        </div>
      </div>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}
