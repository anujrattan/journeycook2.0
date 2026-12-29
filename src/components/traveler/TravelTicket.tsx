import { Moon, Sun } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { brand, type Place } from '../../config/brand'
import { LAND_BITS, LAND_STEP } from '../../lib/landMask'
import { Link } from '../portal/Link'

const { from, to } = brand.routes
const CLOCKS = [from, ...to.slice(0, 3)]

/** How much of the map is drawn around the home city, in degrees. */
const WIDE = 100
const TALL = 104

/** One path of dots, so the whole map is a single element. */
function mapPath(): string {
  const bits = Uint8Array.from(atob(LAND_BITS), (char) => char.charCodeAt(0))
  const columns = 360 / LAND_STEP
  let path = ''
  for (let row = 0; row < 180 / LAND_STEP; row++) {
    for (let column = 0; column < columns; column++) {
      const cell = row * columns + column
      if (!(bits[cell >> 3] & (1 << (cell & 7)))) continue
      const x = (column + 0.5) * LAND_STEP - 180 - from.lon + WIDE / 2
      const y = (row + 0.5) * LAND_STEP - 90 + from.lat + TALL * 0.42
      if (x > 0 && x < WIDE && y > 0 && y < TALL) path += `M${x.toFixed(1)} ${y.toFixed(1)}h0`
    }
  }
  return path
}

/** A faint map around the agency's home city, for the page behind the ticket. */
export function HomeMap() {
  const [path] = useState(mapPath)
  return (
    <svg viewBox={`0 0 ${WIDE} ${TALL}`} preserveAspectRatio="xMidYMid slice" className="absolute inset-0 hidden size-full lg:block" aria-hidden>
      <path d={path} stroke="color-mix(in oklab, var(--crm-coral) 40%, var(--crm-canvas))" strokeWidth="0.42" strokeLinecap="round" />
    </svg>
  )
}

/** The form as a travel ticket. The tear-off end shows the time where the agency's travelers are. */
export function TravelTicket({ children }: { children: ReactNode }) {
  return (
    <div className="crm-pass crm-ticket crm-in w-full max-w-[27.5rem]">
      <div className="bg-crm-panel px-6 pt-5 pb-6 sm:px-10 sm:pt-8 sm:pb-9">
        <Link href="/" aria-label={`${brand.name}, home`} className="mx-auto mb-5 block w-fit sm:mb-7">
          <img src={brand.logo.src} alt="" width={brand.logo.width} height={brand.logo.height} className="h-[4.5rem] w-auto object-contain sm:h-[5.5rem]" />
        </Link>
        {children}
      </div>
      <LocalTimes />
    </div>
  )
}

function LocalTimes() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(timer)
  }, [])
  return (
    <ul aria-label="Local times" className="grid grid-cols-[repeat(4,auto)] justify-between gap-1 bg-[color-mix(in_oklab,var(--crm-mango)_30%,white)] px-6 py-3.5 sm:px-10 sm:py-4">
      {CLOCKS.map((place) => (
        <LocalTime key={place.code} place={place} now={now} />
      ))}
    </ul>
  )
}

function LocalTime({ place, now }: { place: Place; now: Date }) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: place.timeZone, hour: '2-digit', hourCycle: 'h23' }).format(now))
  const Sky = hour >= 6 && hour < 18 ? Sun : Moon
  return (
    <li className="min-w-0">
      <span className="flex items-center gap-1 text-xs text-crm-soft">
        <Sky className="size-3 shrink-0" aria-hidden />
        <span className="truncate">{place.city}</span>
      </span>
      <span className="crm-figure mt-0.5 block text-[13px] font-semibold sm:text-[15px] whitespace-nowrap">
        {now.toLocaleTimeString(brand.region.locale, { timeZone: place.timeZone, hour: 'numeric', minute: '2-digit' })}
      </span>
    </li>
  )
}
