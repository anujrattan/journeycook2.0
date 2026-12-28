import { ChevronDown, ExternalLink, KeyRound, LogOut, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { brand } from '../../config/brand'
import { cx } from '../../lib/crmFormat'
import { CRM_PAGES } from '../../lib/crmPages'
import type { NavSection } from '../../lib/crmQuery'
import { fetchProfile, profilePhotoSrc, saveProfile, uploadProfilePhoto, type DeskProfile } from '../../lib/deskProfile'
import { Drawer } from './DeskModal'
import { Avatar, Button, Field, Input, Notice } from './ui'

export function DeskAccount({
  fallbackName,
  onManage,
  onSignOut,
  onPassword,
  onProfileSaved,
}: {
  fallbackName: string
  /** Present for admins. On a phone the admin pages are reached from here. */
  onManage: ((section: NavSection) => void) | null
  onSignOut: () => void
  onPassword: () => void
  /** Called after the user saves their profile so greetings and "Assign to me" update immediately. */
  onProfileSaved?: (profile: DeskProfile) => void
}) {
  const [open, setOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profile, setProfile] = useState<DeskProfile | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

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
      if (event.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus()
    }
    window.addEventListener('mousedown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const name = profile?.name || fallbackName
  const photo = profile ? profilePhotoSrc(profile) : null

  function choose(run: () => void) {
    setOpen(false)
    run()
  }

  return (
    <div className="relative" ref={menu}>
      <button
        ref={trigger}
        type="button"
        className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full p-1 transition-[background-color,box-shadow] duration-200 hover:bg-crm-panel hover:shadow-crm-card aria-expanded:bg-crm-panel aria-expanded:shadow-crm-card sm:pr-3"
        aria-label={`Account, ${name}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar name={name} photo={photo} />
        <span className="hidden max-w-40 truncate text-sm font-medium sm:block">{name}</span>
        <ChevronDown className={cx('hidden size-4 text-crm-faint transition-transform duration-150 sm:block', open && 'rotate-180')} aria-hidden />
      </button>
      {open ? (
        <div className="crm-pop absolute right-0 z-30 mt-2 w-64 origin-top-right rounded-2xl bg-crm-panel p-2 shadow-crm-float">
          <div className="border-b border-crm-line px-3 pt-2 pb-3">
            <p className="truncate text-sm font-semibold">{name}</p>
            {profile?.designation ? <p className="truncate text-[13px] text-crm-soft">{profile.designation}</p> : null}
            {profile && profile.email !== name ? <p className="truncate text-[13px] text-crm-faint">{profile.email}</p> : null}
          </div>
          <div className="pt-1.5">
            {profile ? <MenuItem icon={UserRound} label="Profile" onClick={() => choose(() => setProfileOpen(true))} /> : null}
            <MenuItem icon={KeyRound} label="Change password" onClick={() => choose(onPassword)} />
            {onManage
              ? CRM_PAGES.filter((page) => page.adminOnly).map((page) => (
                  <MenuItem key={page.id} icon={page.icon} label={page.label} className="lg:hidden" onClick={() => choose(() => onManage(page.id))} />
                ))
              : null}
            {brand.websiteUrl ? (
              <a
                href={brand.websiteUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium text-crm-ink transition-colors duration-150 hover:bg-crm-accent-soft lg:hidden"
              >
                <ExternalLink className="size-4 text-crm-faint" aria-hidden />
                View website
              </a>
            ) : null}
            <MenuItem icon={LogOut} label="Sign out" onClick={() => choose(onSignOut)} />
          </div>
        </div>
      ) : null}
      {profileOpen && profile ? (
        <ProfileForm
          profile={profile}
          onClose={() => setProfileOpen(false)}
          onSaved={(next) => {
            setProfile(next)
            onProfileSaved?.(next)
          }}
        />
      ) : null}
    </div>
  )
}

function MenuItem({ icon: Icon, label, className, onClick }: { icon: LucideIcon; label: string; className?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cx('flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-crm-ink transition-colors duration-150 hover:bg-crm-accent-soft sm:min-h-10', className)}
    >
      <Icon className="size-4 text-crm-faint" aria-hidden />
      {label}
    </button>
  )
}

function ProfileForm({ profile, onClose, onSaved }: { profile: DeskProfile; onClose: () => void; onSaved: (profile: DeskProfile) => void }) {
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
      onClose()
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The profile did not save.')
      setPending(false)
    }
  }

  // The photo saves by itself, so the form stays open with whatever has been typed.
  async function onPhoto(file: File | undefined) {
    if (!file) return
    setPending(true)
    setError(null)
    try {
      onSaved(await uploadProfilePhoto(file))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The photo did not save.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Drawer
      title="Your profile"
      subtitle={profile.email}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" form="profile-form" variant="primary" busy={pending}>
            Save profile
          </Button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={onSubmit} className="grid gap-5">
        <div className="flex items-center gap-4">
          <Avatar name={name || profile.email} photo={photo} size="lg" />
          <label className="inline-flex min-h-11 cursor-pointer items-center rounded-[10px] px-3.5 text-sm font-medium shadow-crm-card transition-colors hover:bg-crm-sunken has-focus-visible:outline-2 has-focus-visible:outline-crm-accent sm:min-h-9">
            {photo ? 'Change photo' : 'Upload photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void onPhoto(event.target.files?.[0])} />
          </label>
        </div>
        <Field label="Name" htmlFor="profile-name">
          <Input id="profile-name" autoComplete="name" value={name} maxLength={80} onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Job title" htmlFor="profile-designation">
            <Input id="profile-designation" value={designation} maxLength={80} onChange={(event) => setDesignation(event.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="profile-phone">
            <Input id="profile-phone" type="tel" autoComplete="tel" value={phone} maxLength={40} onChange={(event) => setPhone(event.target.value)} />
          </Field>
          <Field label="Emergency contact" htmlFor="profile-emergency-name">
            <Input id="profile-emergency-name" value={emergencyName} maxLength={80} onChange={(event) => setEmergencyName(event.target.value)} />
          </Field>
          <Field label="Emergency phone" htmlFor="profile-emergency-phone">
            <Input id="profile-emergency-phone" type="tel" value={emergencyPhone} maxLength={40} onChange={(event) => setEmergencyPhone(event.target.value)} />
          </Field>
        </div>
        {error ? <Notice tone="bad">{error}</Notice> : null}
      </form>
    </Drawer>
  )
}
