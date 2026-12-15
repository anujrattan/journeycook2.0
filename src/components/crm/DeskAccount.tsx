import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchProfile, profilePhotoSrc, saveProfile, uploadProfilePhoto, type DeskProfile } from '../../lib/deskProfile'
import { DeskModal } from './DeskModal'

const fieldClass =
  'mt-2 min-h-12 w-full rounded-xl border border-primary/10 bg-background px-4 text-base text-primary focus:border-navy/50 focus:outline-none'

const cta =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full bg-ink px-5 text-sm font-semibold text-white hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40'

function initials(profile: DeskProfile | null): string {
  const source = profile?.name || profile?.email || 'Desk'
  const parts = source.split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? `${parts[0]![0]}${parts[1]![0]}` : source.slice(0, 2)
  return letters.toUpperCase()
}

export function DeskAccount({
  onSignOut,
  onPassword,
}: {
  onSignOut: () => void
  onPassword: () => void
}) {
  const [open, setOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState<DeskProfile | null>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    fetchProfile()
      .then((next) => {
        if (!cancelled) setProfile(next)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: MouseEvent) => {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const photo = profile ? profilePhotoSrc(profile) : null

  return (
    <div className="relative" ref={menu}>
      <button
        type="button"
        className="inline-flex size-11 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-ink text-sm font-semibold text-white"
        aria-label="Account"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(profile)}
      </button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl bg-white p-3 shadow-[0_24px_60px_rgba(11,20,38,0.18)] ring-1 ring-primary/10">
          <p className="px-2 font-semibold text-primary">{profile?.name || 'Desk'}</p>
          {profile?.designation ? <p className="px-2 text-sm text-secondary">{profile.designation}</p> : null}
          <p className="truncate px-2 text-sm text-secondary">{profile?.email}</p>
          <button
            type="button"
            className="mt-2 flex min-h-10 w-full cursor-pointer items-center rounded-xl px-2 text-left text-sm font-semibold text-navy hover:bg-background"
            onClick={() => {
              setOpen(false)
              setProfileOpen(true)
            }}
          >
            Profile
          </button>
          <button
            type="button"
            className="flex min-h-10 w-full cursor-pointer items-center rounded-xl px-2 text-left text-sm font-semibold text-navy hover:bg-background"
            onClick={() => {
              setOpen(false)
              onPassword()
            }}
          >
            Password
          </button>
          <button
            type="button"
            className="flex min-h-10 w-full cursor-pointer items-center rounded-xl px-2 text-left text-sm font-semibold text-primary hover:bg-background"
            onClick={() => {
              setOpen(false)
              onSignOut()
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
      {profileOpen && profile ? (
        <ProfileForm
          profile={profile}
          onClose={() => setProfileOpen(false)}
          onSaved={(next) => {
            setProfile(next)
            setProfileOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}

function ProfileForm({
  profile,
  onClose,
  onSaved,
}: {
  profile: DeskProfile
  onClose: () => void
  onSaved: (profile: DeskProfile) => void
}) {
  const [name, setName] = useState(profile.name)
  const [designation, setDesignation] = useState(profile.designation)
  const [phone, setPhone] = useState(profile.phone)
  const [emergencyName, setEmergencyName] = useState(profile.emergencyName)
  const [emergencyPhone, setEmergencyPhone] = useState(profile.emergencyPhone)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const photo = profilePhotoSrc(profile)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      onSaved(await saveProfile({ name, designation, phone, emergencyName, emergencyPhone }))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The profile did not save.')
      setPending(false)
    }
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPending(true)
    setError(null)
    try {
      onSaved(await uploadProfilePhoto(file))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The picture did not save.')
      setPending(false)
    }
  }

  return (
    <DeskModal title="Profile" onClose={onClose}>
      <form onSubmit={onSubmit} className="px-4 pb-2">
        <p className="text-xs font-semibold tracking-[0.18em] text-accent-dark uppercase">Profile</p>
        <h2 className="mt-3 font-display text-4xl text-primary">Your details</h2>
        <div className="mt-6 flex items-center gap-4">
          <span className="inline-flex size-16 items-center justify-center overflow-hidden rounded-full bg-ink text-lg font-semibold text-white">
            {photo ? <img src={photo} alt="" className="size-full object-cover" /> : initials(profile)}
          </span>
          <label className="text-sm font-semibold text-navy">
            Upload a picture
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="mt-2 block text-sm font-normal text-secondary"
              onChange={(event) => void onPhoto(event.target.files?.[0])}
            />
          </label>
        </div>
        <div className="mt-6 grid gap-4">
          <label className="text-sm text-secondary" htmlFor="profile-name">
            Name
            <input id="profile-name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} className={fieldClass} />
          </label>
          <label className="text-sm text-secondary" htmlFor="profile-designation">
            Designation
            <input
              id="profile-designation"
              value={designation}
              maxLength={80}
              onChange={(event) => setDesignation(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-secondary" htmlFor="profile-phone">
            Phone
            <input id="profile-phone" value={phone} maxLength={40} onChange={(event) => setPhone(event.target.value)} className={fieldClass} />
          </label>
          <label className="text-sm text-secondary" htmlFor="profile-emergency-name">
            Emergency contact
            <input
              id="profile-emergency-name"
              value={emergencyName}
              maxLength={80}
              placeholder="Name"
              onChange={(event) => setEmergencyName(event.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm text-secondary" htmlFor="profile-emergency-phone">
            Emergency phone
            <input
              id="profile-emergency-phone"
              value={emergencyPhone}
              maxLength={40}
              onChange={(event) => setEmergencyPhone(event.target.value)}
              className={fieldClass}
            />
          </label>
        </div>
        {error ? <p className="mt-4 text-sm text-accent-dark">{error}</p> : null}
        <button type="submit" disabled={pending} className={`${cta} mt-6`}>
          {pending ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </DeskModal>
  )
}
