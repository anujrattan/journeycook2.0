import { Eye, Image as ImageIcon, Plus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { TripBrochure, TripHotel } from '../../../shared/journey'
import { brand } from '../../config/brand'
import { cx } from '../../lib/crmFormat'
import { photoUrl } from '../../lib/tripLook'
import { Drawer } from './DeskModal'
import { PhotoPicker } from './PhotoPicker'
import { Button, Field, IconButton, Input, Notice, Select, Textarea } from './ui'

/** What the agency leaves out of most trips. The desk edits it from there. */
const USUAL_EXCLUSIONS = 'Tips, porterage and personal expenses such as laundry, phone calls and minibar.\nAnything not mentioned in the inclusions.'

const blankHotel = (): TripHotel => ({ place: '', name: '', stars: null, nights: null, room: '', meals: '', photo: null })

/** Everything in the itinerary document apart from the days: cover, logos, contact, hotels and what is included. */
export function BrochureDrawer({
  value,
  looks,
  autoCover,
  own,
  defaultPhone,
  dated,
  busy,
  onUpload,
  onSave,
  onClose,
}: {
  value: TripBrochure
  looks: string[]
  /** The cover the destination gives by itself. */
  autoCover: { id: string; place: string }
  /** Pictures already added to this trip. */
  own: string[]
  defaultPhone: string
  /** The trip has its own dates already. */
  dated: boolean
  busy: boolean
  onUpload: (file: File, kind: 'photo' | 'logo') => Promise<string>
  /** `preview` when the person wants to see it straight after. */
  onSave: (next: TripBrochure, preview: boolean) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(value)
  const [picking, setPicking] = useState<'cover' | number | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<TripBrochure>) => setDraft((current) => ({ ...current, ...patch }))
  const setHotel = (index: number, patch: Partial<TripHotel>) => setDraft((current) => ({ ...current, hotels: current.hotels.map((hotel, at) => (at === index ? { ...hotel, ...patch } : hotel)) }))
  const changed = JSON.stringify(draft) !== JSON.stringify(value)
  const cover = draft.cover ?? autoCover.id

  async function addLogo(file: File) {
    setUploading(true)
    setError(null)
    try {
      set({ clientLogo: await onUpload(file, 'logo') })
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : 'The logo did not save.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Drawer
      title="Itinerary design"
      subtitle="The cover, logos and pages around the days."
      onClose={() => (changed && !leaving ? setLeaving(true) : onClose())}
      footer={
        leaving && changed ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p role="alert" className="text-sm font-medium text-crm-ink">
              Close without saving?
            </p>
            <div className="flex gap-2">
              <Button onClick={onClose}>Discard changes</Button>
              <Button variant="primary" onClick={() => setLeaving(false)}>
                Keep editing
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex justify-end gap-2">
            <Button disabled={!changed || uploading} busy={busy} onClick={() => onSave(draft, false)}>
              Save
            </Button>
            <Button variant="primary" disabled={uploading || busy} onClick={() => onSave(draft, true)}>
              <Eye className="size-4" aria-hidden />
              {changed ? 'Save and preview' : 'Preview'}
            </Button>
          </div>
        )
      }
    >
      <div className="grid gap-8">
        {error ? <Notice tone="bad">{error}</Notice> : null}

        <section aria-labelledby="design-cover" className="grid gap-4">
          <h3 id="design-cover" className="text-base font-semibold">
            Cover
          </h3>
          <div className="relative overflow-hidden rounded-xl bg-crm-sunken">
            <img src={photoUrl(cover, 800)} alt="" className="aspect-[16/9] w-full object-cover" />
            <Button className="absolute right-3 bottom-3" onClick={() => setPicking('cover')}>
              <ImageIcon className="size-4" aria-hidden />
              Change photo
            </Button>
          </div>
          <Field label="Line above the title" htmlFor="design-kicker">
            <Input id="design-kicker" maxLength={80} placeholder="Specially curated for…" value={draft.kicker} onChange={(event) => set({ kicker: event.target.value })} />
          </Field>
          <Field label="Line below the title" htmlFor="design-subtitle">
            <Input id="design-subtitle" maxLength={80} placeholder="The destination, unless you write something here" value={draft.subtitle} onChange={(event) => set({ subtitle: event.target.value })} />
          </Field>
          <Field label="Highlights, separated by commas" htmlFor="design-highlights">
            <Input id="design-highlights" maxLength={200} placeholder="Burj Khalifa, Desert Safari, Yacht Party" value={draft.highlights} onChange={(event) => set({ highlights: event.target.value })} />
          </Field>
          <Field label="Welcome note" htmlFor="design-welcome">
            <Textarea id="design-welcome" rows={5} maxLength={900} placeholder="Two or three lines to open the itinerary. Leave it empty and we write a short one from the trip." value={draft.welcome} onChange={(event) => set({ welcome: event.target.value })} />
          </Field>
          {dated ? null : (
            <Field label="Start date to show" htmlFor="design-start">
              <Input id="design-start" type="date" className="sm:max-w-52" value={draft.startsOn ?? ''} onChange={(event) => set({ startsOn: event.target.value || null })} />
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact person" htmlFor="design-contact">
              <Input id="design-contact" maxLength={80} value={draft.contactName} onChange={(event) => set({ contactName: event.target.value })} />
            </Field>
            <Field label="Contact phone" htmlFor="design-phone">
              <Input id="design-phone" type="tel" maxLength={40} placeholder={defaultPhone} value={draft.contactPhone} onChange={(event) => set({ contactPhone: event.target.value })} />
            </Field>
          </div>
        </section>

        <section aria-labelledby="design-logos" className="grid gap-4">
          <h3 id="design-logos" className="text-base font-semibold">
            Logos
          </h3>
          <div>
            <p className="text-sm font-medium text-crm-ink">Customer logo, top left</p>
            <p className="text-[13px] text-crm-soft">For corporate bookings. Leave it empty for families and individuals.</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {draft.clientLogo ? <img src={photoUrl(draft.clientLogo, 300)} alt="Customer logo" className="h-16 max-w-44 rounded-lg border border-crm-line bg-white object-contain p-2" /> : null}
              <Button busy={uploading} onClick={() => logoInput.current?.click()}>
                {uploading ? null : <Upload className="size-4" aria-hidden />}
                {draft.clientLogo ? 'Replace logo' : 'Upload logo'}
              </Button>
              {draft.clientLogo ? (
                <Button variant="ghost" onClick={() => set({ clientLogo: null })}>
                  Remove
                </Button>
              ) : null}
              <input
                ref={logoInput}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                className="hidden"
                tabIndex={-1}
                aria-label="Customer logo file"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (file) void addLogo(file)
                }}
              />
            </div>
          </div>
          {brand.jointLogo ? (
            <fieldset>
              <legend className="text-sm font-medium text-crm-ink">Your logo, top right</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                <Pick active={!draft.joint} label={`${brand.name} only`} onClick={() => set({ joint: false })}>
                  <img src={brand.logo.src} alt="" className="h-10 object-contain" />
                </Pick>
                <Pick active={draft.joint} label={brand.jointLogo.label} onClick={() => set({ joint: true })}>
                  <img src={brand.jointLogo.src} alt="" className="h-10 max-w-full object-contain" />
                </Pick>
              </div>
            </fieldset>
          ) : null}
          <fieldset>
            <legend className="text-sm font-medium text-crm-ink">Pages</legend>
            <div className="mt-2 grid grid-cols-2 gap-3">
              <Pick active={draft.style === 'light'} label="Ivory" onClick={() => set({ style: 'light' })}>
                <span className="h-10 w-full rounded-md border border-[#dcdcd6] bg-[linear-gradient(#141c3f_0_5px,#c2933f_5px_7px,#fcfaf5_7px)]" />
              </Pick>
              <Pick active={draft.style === 'dark'} label="Midnight and gold" onClick={() => set({ style: 'dark' })}>
                <span className="h-10 w-full rounded-md bg-[linear-gradient(#0b0f1d_0_5px,#ecc987_5px_7px,#1a1210_7px)]" />
              </Pick>
            </div>
          </fieldset>
        </section>

        <section aria-labelledby="design-hotels" className="grid gap-3">
          <h3 id="design-hotels" className="text-base font-semibold">
            Hotels
          </h3>
          {draft.hotels.map((hotel, index) => (
            <div key={index} className="grid gap-3 rounded-xl border border-crm-line p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold">Hotel {index + 1}</p>
                <IconButton label={`Remove hotel ${index + 1}`} onClick={() => set({ hotels: draft.hotels.filter((_, at) => at !== index) })}>
                  <Trash2 className="size-4" aria-hidden />
                </IconButton>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Hotel name" htmlFor={`hotel-name-${index}`}>
                  <Input id={`hotel-name-${index}`} maxLength={120} value={hotel.name} onChange={(event) => setHotel(index, { name: event.target.value })} />
                </Field>
                <Field label="City or area" htmlFor={`hotel-place-${index}`}>
                  <Input id={`hotel-place-${index}`} maxLength={80} value={hotel.place} onChange={(event) => setHotel(index, { place: event.target.value })} />
                </Field>
                <Field label="Stars" htmlFor={`hotel-stars-${index}`}>
                  <Select id={`hotel-stars-${index}`} value={hotel.stars ?? ''} onChange={(event) => setHotel(index, { stars: event.target.value ? Number(event.target.value) : null })}>
                    <option value="">Not shown</option>
                    {[3, 4, 5].map((stars) => (
                      <option key={stars} value={stars}>
                        {stars} star
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Nights" htmlFor={`hotel-nights-${index}`}>
                  <Input id={`hotel-nights-${index}`} type="number" inputMode="numeric" min={1} max={60} value={hotel.nights ?? ''} onChange={(event) => setHotel(index, { nights: event.target.value ? Number(event.target.value) : null })} />
                </Field>
                <Field label="Room" htmlFor={`hotel-room-${index}`}>
                  <Input id={`hotel-room-${index}`} maxLength={120} placeholder="Deluxe double" value={hotel.room} onChange={(event) => setHotel(index, { room: event.target.value })} />
                </Field>
                <Field label="Meals" htmlFor={`hotel-meals-${index}`}>
                  <Input id={`hotel-meals-${index}`} maxLength={120} placeholder="Daily breakfast" value={hotel.meals} onChange={(event) => setHotel(index, { meals: event.target.value })} />
                </Field>
              </div>
              <Button variant="ghost" className="-ml-3 w-fit" onClick={() => setPicking(index)}>
                {hotel.photo ? <img src={photoUrl(hotel.photo, 120)} alt="" className="h-7 w-10 rounded-md object-cover" /> : <ImageIcon className="size-4" aria-hidden />}
                {hotel.photo ? 'Change photo' : 'Add a photo of the hotel'}
              </Button>
            </div>
          ))}
          <Button className="w-fit" disabled={draft.hotels.length >= 12} onClick={() => set({ hotels: [...draft.hotels, blankHotel()] })}>
            <Plus className="size-4" aria-hidden />
            Add hotel
          </Button>
        </section>

        <section aria-labelledby="design-lists" className="grid gap-4">
          <h3 id="design-lists" className="text-base font-semibold">
            What is included
          </h3>
          <Field label="Included, one per line" htmlFor="design-included">
            <Textarea id="design-included" rows={6} maxLength={4000} value={draft.included} onChange={(event) => set({ included: event.target.value })} />
          </Field>
          <Field label="Not included, one per line" htmlFor="design-excluded">
            <Textarea id="design-excluded" rows={4} maxLength={4000} value={draft.excluded} onChange={(event) => set({ excluded: event.target.value })} />
          </Field>
          {draft.excluded.trim() ? null : (
            <Button variant="ghost" className="-mt-2 -ml-3 w-fit" onClick={() => set({ excluded: USUAL_EXCLUSIONS })}>
              <Plus className="size-4" aria-hidden />
              Add the usual exclusions
            </Button>
          )}
        </section>
      </div>

      {picking !== null ? (
        <PhotoPicker
          title={picking === 'cover' ? 'Cover photo' : `Photo for hotel ${picking + 1}`}
          value={picking === 'cover' ? draft.cover : draft.hotels[picking]!.photo}
          looks={looks}
          auto={picking === 'cover' ? autoCover.place : 'A view of the city, when there is one'}
          own={[...new Set([...own, ...[draft.cover, ...draft.hotels.map((hotel) => hotel.photo)].filter((id): id is string => id?.startsWith('own-') ?? false)])]}
          onUpload={(file) => onUpload(file, 'photo')}
          onPick={(next) => {
            if (picking === 'cover') set({ cover: next })
            else setHotel(picking, { photo: next })
            setPicking(null)
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </Drawer>
  )
}

function Pick({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx('grid cursor-pointer justify-items-center gap-2 rounded-xl border bg-white p-3 text-[13px] font-medium transition-colors duration-200', active ? 'border-crm-accent-strong text-crm-accent-strong shadow-[inset_0_0_0_1px_var(--color-crm-accent-strong)]' : 'border-crm-line text-crm-soft hover:border-crm-control')}
    >
      {children}
      {label}
    </button>
  )
}
