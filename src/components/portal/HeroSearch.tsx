import { useReducedMotion } from 'framer-motion'
import { ArrowRight, CalendarDays, ChevronDown, MapPin, Search, Users } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { destinations, findDestination, matchDestination } from '../../data/destinations'
import { namedPlace, usePublishInterest } from '../../lib/interest'
import { partySizes, upcomingMonths } from '../../lib/months'
import { navigate } from '../../lib/navigate'
import { Link } from './Link'

/**
 * Hero frames are not the destination-card photos. Those are tight crops.
 * Each of these is a wide shot with open sky above the landmark, so a
 * full-bleed cover crop takes sky and foreground instead of the subject.
 */
const heroFrames = [
  {
    slug: 'singapore',
    image: 'photo-1525625293386-3f8f99389edd',
    alt: 'Marina Bay Sands under an open evening sky',
    // Towers sit high in the frame. Hold the top so the skypark is not sliced.
    position: 'center 18%',
  },
  {
    slug: 'maldives',
    image: 'photo-1573843981267-be1999ff37cd',
    alt: 'Overwater villas on a Maldivian lagoon, with clouded sky above',
    position: 'center 30%',
  },
  {
    slug: 'japan',
    image: 'photo-1490806843957-31f4c9a91c65',
    alt: 'Mount Fuji under a clear sky, framed by cherry blossom',
    line: 'Fuji under a clear sky, with blossom in front.',
    // The peak sits low, with a wide sky above it.
    position: 'center 58%',
  },
  {
    slug: 'bali',
    image: 'photo-1604999333679-b86d54738315',
    alt: 'Ulun Danu temple on the lake, with open sky above the meru',
    position: 'center 28%',
  },
] as const

const slides = heroFrames
  .map((frame) => {
    const place = findDestination(frame.slug)
    if (!place) return undefined
    return {
      ...place,
      image: `https://images.unsplash.com/${frame.image}?auto=format&fit=max&w=2400&q=80`,
      imageAlt: frame.alt,
      position: frame.position,
      line: 'line' in frame ? frame.line : place.tagline,
    }
  })
  .filter((place) => place !== undefined)

export function HeroSearch() {
  const months = upcomingMonths()
  const nextMonthName = (months[1] ?? months[0] ?? '').split(' ')[0]
  const reduce = useReducedMotion()
  const [slide, setSlide] = useState(0)
  const [where, setWhere] = useState('')
  const [month, setMonth] = useState(months[1] ?? months[0] ?? '')
  const [party, setParty] = useState('2')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const listId = useId()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (reduce) return
    const timer = window.setInterval(() => setSlide((index) => (index + 1) % slides.length), 6000)
    return () => window.clearInterval(timer)
  }, [reduce])

  const pickedPlace = namedPlace(where)
  usePublishInterest(pickedPlace ? { place: pickedPlace, trip: '', kind: 'trip' } : null)

  const suggestions = useMemo(() => {
    const q = where.trim().toLowerCase()
    if (!q) return destinations.slice(0, 6)
    return destinations
      .filter(
        (place) =>
          place.name.toLowerCase().includes(q) ||
          place.places.some((stop) => stop.name.toLowerCase().includes(q)),
      )
      .slice(0, 6)
  }, [where])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const picked = active >= 0 ? suggestions[active] : undefined
    const place = picked?.name ?? where.trim()
    const params = new URLSearchParams()
    if (place) params.set('where', matchDestination(place)?.name ?? place)
    if (month) params.set('month', month)
    if (party) params.set('travelers', party)
    navigate(`/enquire?${params.toString()}`)
  }

  const choose = (name: string) => {
    setWhere(name)
    setOpen(false)
    setActive(-1)
  }

  const current = slides[slide]

  return (
    // Lifted while the suggestions are open so the list sits above the promise strip that overlaps the hero.
    <section className={`relative ${open ? 'z-20' : ''}`}>
      <div className="relative flex min-h-[40rem] flex-col overflow-hidden sm:min-h-[46rem] bg-ink lg:h-[100svh] lg:max-h-[62rem] lg:min-h-[48rem]">
        {slides.map((place, index) => (
          <div
            key={place.slug}
            aria-hidden
            className={`absolute inset-0 transition-opacity duration-[1600ms] ease-out ${index === slide ? 'opacity-100' : 'opacity-0'}`}
          >
            <img
              key={index === slide ? `${place.slug}-on` : place.slug}
              src={place.image.replace('w=1800', 'w=2400')}
              alt=""
              fetchPriority={index === 0 ? 'high' : 'low'}
              loading={index === 0 ? 'eager' : 'lazy'}
              className={`h-full w-full origin-top object-cover ${index === slide ? 'animate-kenburns-hero' : ''}`}
              style={{ objectPosition: place.position }}
            />
          </div>
        ))}
        {/* Shade only where the words sit: a band under the nav, the lower edge, and the left side on wide screens. */}
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink/45 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 h-[70%] bg-gradient-to-t from-ink/90 via-ink/45 to-transparent lg:h-[60%] lg:from-ink/80 lg:via-ink/25" aria-hidden />
        <div className="absolute inset-y-0 left-0 hidden w-[62%] bg-gradient-to-r from-ink/65 via-ink/25 to-transparent lg:block" aria-hidden />

        <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-5 pt-[calc(var(--nav-height)+6rem)] pb-24 sm:px-8 lg:pb-28">
          <div className="max-w-3xl">
            <p className="hidden text-xs font-semibold tracking-[0.22em] text-white/80 uppercase sm:block">Holidays planned by people, priced in the open</p>
            <h1 className="font-display sm:mt-4 text-[3rem] leading-[0.98] text-white [text-shadow:0_2px_30px_rgba(14,23,38,0.35)] sm:text-6xl lg:text-[5.25rem]">
              Tell us where.
              <br />
              <span className="italic text-[#7DD3FC]">We write the trip.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85 sm:text-[17px]">
              Named hotels, the route night by night, and a price per person, usually within six hours.
            </p>

            <form onSubmit={submit} className="relative mt-6 max-w-3xl text-left sm:mt-8" role="search">
              <div className="flex items-stretch gap-1 rounded-full bg-white/95 p-1.5 sm:p-2 shadow-[0_24px_60px_rgba(0,0,0,0.3)] ring-1 ring-white/40 backdrop-blur-xl ">
                <label className="relative flex min-w-0 flex-1 items-center gap-3 rounded-full px-3 py-1 sm:px-4 sm:py-0">
                  <MapPin className="size-5 shrink-0 text-accent-dark" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-medium text-secondary">Where to?</span>
                    <input
                      ref={inputRef}
                      value={where}
                      role="combobox"
                      aria-expanded={open && suggestions.length > 0}
                      aria-controls={listId}
                      aria-autocomplete="list"
                      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                      onChange={(event) => {
                        setWhere(event.target.value)
                        setOpen(true)
                        setActive(-1)
                      }}
                      onFocus={() => setOpen(true)}
                      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
                      onKeyDown={(event) => {
                        if (!open) return
                        if (event.key === 'ArrowDown') {
                          event.preventDefault()
                          setActive((index) => Math.min(index + 1, suggestions.length - 1))
                        } else if (event.key === 'ArrowUp') {
                          event.preventDefault()
                          setActive((index) => Math.max(index - 1, -1))
                        } else if (event.key === 'Enter' && active >= 0) {
                          event.preventDefault()
                          choose(suggestions[active].name)
                        } else if (event.key === 'Escape') {
                          setOpen(false)
                        }
                      }}
                      placeholder="Bali, Japan, Greece…"
                      className="w-full bg-transparent py-0.5 text-[15px] text-primary placeholder:text-muted focus:outline-none"
                      autoComplete="off"
                    />
                  </span>
                </label>
                <Divider />
                <SelectField icon={<CalendarDays className="size-5 shrink-0 text-accent-dark" aria-hidden />} label="When" value={month} onChange={setMonth} options={months} />
                <Divider />
                <SelectField icon={<Users className="size-5 shrink-0 text-accent-dark" aria-hidden />} label="Travellers" value={party} onChange={setParty} options={[...partySizes]} narrow />
                <button
                  type="submit"
                  className="inline-flex size-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full bg-ink text-sm font-semibold text-white transition-colors duration-200 hover:bg-navy sm:size-auto sm:min-h-14 sm:px-6 lg:px-7"
                >
                  <Search className="size-4" aria-hidden />
                  <span className="sr-only sm:not-sr-only">Plan my trip</span>
                </button>
              </div>

              {open && suggestions.length > 0 && (
                <ul
                  id={listId}
                  role="listbox"
                  className="absolute top-full left-2 z-20 mt-2 w-[calc(100%-1rem)] overflow-hidden rounded-2xl bg-white py-2 shadow-[0_24px_60px_rgba(0,0,0,0.2)] sm:w-96"
                >
                  {!where.trim() && (
                    <li className="px-4 pt-1 pb-2 text-xs font-medium text-secondary" role="presentation">
                      Popular right now
                    </li>
                  )}
                  {suggestions.map((place, index) => (
                    <li
                      key={place.slug}
                      id={`${listId}-${index}`}
                      role="option"
                      aria-selected={index === active}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        choose(place.name)
                        inputRef.current?.blur()
                      }}
                      className={`flex cursor-pointer items-center gap-3 px-4 py-2.5 ${index === active ? 'bg-background' : 'hover:bg-background'}`}
                    >
                      <img src={place.image.replace('w=1800', 'w=120')} alt="" className="size-10 rounded-lg object-cover" />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-primary">{place.name}</span>
                        <span className="block truncate text-xs text-secondary">{place.tagline}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </form>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => document.getElementById('when')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' })}
                className={`${chipClass} inline-flex`}
              >
                Where to go in {nextMonthName}?
              </button>
              {[
                { label: 'Visa-free for Indians', href: '/destinations?entry=easy' },
                { label: 'Honeymoon in the Maldives', href: '/destinations/maldives' },
              ].map((chip) => (
                <Link key={chip.label} href={chip.href} className={`${chipClass} ${chip.label.startsWith('Honeymoon') ? 'hidden sm:inline-flex' : 'inline-flex'}`}>
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {current && (
          <div className="absolute right-8 bottom-28 z-10 hidden w-72 xl:block">
            <Link
              href={`/destinations/${current.slug}`}
              className="group block rounded-2xl bg-ink/35 p-4 text-white ring-1 ring-white/15 backdrop-blur-md transition-colors hover:bg-ink/50"
            >
              <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-white/65 uppercase">
                <MapPin className="size-3" aria-hidden />
                In the photo
              </span>
              <span className="mt-1.5 block font-display text-2xl leading-tight">{current.name}</span>
              <span className="mt-1 block text-[13px] leading-snug text-white/75">{current.line}</span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#7DD3FC]">
                Explore {current.name}
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
              </span>
            </Link>
            <div className="mt-4 flex gap-3" role="group" aria-label="Hero photos">
              {slides.map((place, index) => (
                <button
                  key={place.slug}
                  type="button"
                  onClick={() => setSlide(index)}
                  aria-label={`Show ${place.name}`}
                  aria-current={index === slide}
                  className="flex h-6 flex-1 cursor-pointer items-center"
                >
                  <span className="block h-0.5 w-full overflow-hidden rounded-full bg-white/30">
                    {index === slide && (
                      <span key={slide} className={`block h-full origin-left bg-white ${reduce ? '' : 'animate-progress'}`} />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

const chipClass =
  'min-h-9 items-center rounded-full border border-white/25 bg-ink/25 px-3.5 text-[13px] text-white backdrop-blur transition-colors duration-200 hover:bg-white/20'

function Divider() {
  return <span className="mx-1 hidden w-px self-stretch bg-primary/10 sm:block" aria-hidden />
}

function SelectField({
  icon,
  label,
  value,
  onChange,
  options,
  narrow = false,
}: {
  icon: ReactNode
  label: string
  value: string
  onChange: (value: string) => void
  options: string[]
  narrow?: boolean
}) {
  return (
    <label className={`relative hidden min-w-0 shrink-0 items-center gap-3 rounded-full px-4 sm:flex ${narrow ? 'sm:w-32 lg:w-36' : 'sm:w-44 lg:w-52'}`}>
      {icon}
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-xs font-medium text-secondary">{label}</span>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="w-full appearance-none bg-transparent py-0.5 pr-5 text-[15px] text-primary focus:outline-none"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </span>
      <ChevronDown className="pointer-events-none absolute right-3 size-3.5 text-secondary" aria-hidden />
    </label>
  )
}
