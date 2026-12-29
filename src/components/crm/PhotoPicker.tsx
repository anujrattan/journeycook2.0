import { Check, ImageOff, Sparkles, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { HOUSE_LOOK, LOOKS, PHOTOS, type PlacePhoto } from '../../data/tripLooks'
import { cx } from '../../lib/crmFormat'
import { photoUrl } from '../../lib/tripLook'
import { Drawer } from './DeskModal'
import { Button, EmptyState, Field, Input, Notice } from './ui'

/** Photos of the trip's own destinations first, then everywhere else. */
export function PhotoPicker({
  title,
  value,
  looks,
  auto,
  own = [],
  allowNone = false,
  onUpload,
  onPick,
  onClose,
}: {
  title: string
  /** The saved choice: a photo id, 'none', or null for automatic. */
  value: string | null
  /** Names of the destinations on this trip. */
  looks: string[]
  /** What automatic gives now. */
  auto: string
  /** Pictures the desk already added to this trip. */
  own?: string[]
  allowNone?: boolean
  onUpload: (file: File) => Promise<string>
  onPick: (next: string | null) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  async function add(file: File) {
    setUploading(true)
    setError(null)
    try {
      onPick(await onUpload(file))
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The picture did not save.')
      setUploading(false)
    }
  }

  const needle = query.trim().toLowerCase()
  const order = [...looks, ...[...LOOKS, HOUSE_LOOK].map((look) => look.name).filter((name) => !looks.includes(name))]
  const groups = order
    .map((name) => ({ name, photos: PHOTOS.filter((photo) => photo.look === name && (!needle || [photo.place, photo.look, ...photo.words].some((word) => word.toLowerCase().includes(needle)))) }))
    .filter((group) => group.photos.length > 0)

  return (
    <Drawer title={title} subtitle="Photos show on the customer’s itinerary and PDF." onClose={onClose}>
      <div className="grid gap-5">
        <div className={cx('grid gap-2', allowNone && 'sm:grid-cols-2')}>
          <Choice active={value === null} icon={<Sparkles className="size-4" aria-hidden />} label="Automatic" hint={auto} onClick={() => onPick(null)} />
          {allowNone ? <Choice active={value === 'none'} icon={<ImageOff className="size-4" aria-hidden />} label="No photo" hint="Only the text for this day" onClick={() => onPick('none')} /> : null}
        </div>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <section aria-label="Your own pictures" className="grid gap-3">
          <Button className="w-fit" busy={uploading} onClick={() => input.current?.click()}>
            {uploading ? null : <Upload className="size-4" aria-hidden />}
            Upload your own
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            tabIndex={-1}
            aria-label="Picture file"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void add(file)
            }}
          />
          {own.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {own.map((id, index) => (
                <li key={id}>
                  <Thumb photo={{ id, place: `Your picture ${index + 1}`, look: '', words: [] }} active={value === id} onClick={() => onPick(id)} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
        <Field label="Find a place" htmlFor="photo-search">
          <Input id="photo-search" type="search" placeholder="Ubud, desert, beach…" value={query} onChange={(event) => setQuery(event.target.value)} />
        </Field>
        {groups.length === 0 ? <EmptyState title="No photo for that yet" body="Try the country or a nearby place." /> : null}
        {groups.map((group) => (
          <section key={group.name} aria-label={group.name}>
            <h3 className="text-sm font-semibold text-crm-ink">{group.name}</h3>
            <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {group.photos.map((photo) => (
                <li key={photo.id}>
                  <Thumb photo={photo} active={value === photo.id} onClick={() => onPick(photo.id)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Drawer>
  )
}

function Choice({ active, icon, label, hint, onClick }: { active: boolean; icon: React.ReactNode; label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        'flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2.5 text-left transition-colors duration-200',
        active ? 'border-crm-accent-strong bg-crm-accent-soft text-crm-accent-strong' : 'border-crm-line text-crm-soft hover:border-crm-control',
      )}
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-crm-ink">{label}</span>
        <span className="block text-[13px] text-crm-soft">{hint}</span>
      </span>
    </button>
  )
}

function Thumb({ photo, active, onClick }: { photo: PlacePhoto; active: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick} className="group block w-full cursor-pointer text-left">
      <span className={cx('relative block aspect-[4/3] overflow-hidden rounded-xl bg-crm-sunken ring-offset-2 ring-offset-crm-panel', active && 'ring-2 ring-crm-accent-strong')}>
        <img src={photoUrl(photo.id, 360)} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04] motion-reduce:transition-none" />
        {active ? (
          <span className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-full bg-crm-accent text-crm-on-accent">
            <Check className="size-3.5" aria-hidden />
          </span>
        ) : null}
      </span>
      <span className="mt-1.5 block text-[13px] leading-snug text-crm-soft group-hover:text-crm-ink">{photo.place}</span>
    </button>
  )
}
