import { Pause, Plane, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { brand, type CrmHue, type Place } from '../../config/brand'
import { LAND_BITS, LAND_STEP } from '../../lib/landMask'

type Vec = readonly [number, number, number]
type Phase = 'Boarding' | 'In the air' | 'Landed'

const { from, to } = brand.routes
const HUES: CrmHue[] = ['mango', 'lagoon', 'orchid', 'leaf', 'violet', 'coral']

/** One flight, in milliseconds: the globe turns, the plane flies, then it rests before the next one. */
const TURN = 1700
const TAKE_OFF = 700
const LAND = 4700
const FLIGHT = 7000

const RAD = Math.PI / 180
const clamp = (value: number) => Math.min(1, Math.max(0, value))
const ease = (value: number) => (value < 0.5 ? 4 * value ** 3 : 1 - (-2 * value + 2) ** 3 / 2)

function toVec(lat: number, lon: number): Vec {
  const flat = Math.cos(lat * RAD)
  return [flat * Math.sin(lon * RAD), Math.sin(lat * RAD), flat * Math.cos(lon * RAD)]
}

/** Evenly spaced dots over the sphere, keeping only the ones on land. */
function landDots(count: number): Vec[] {
  const bits = Uint8Array.from(atob(LAND_BITS), (char) => char.charCodeAt(0))
  const columns = 360 / LAND_STEP
  const dots: Vec[] = []
  for (let index = 0; index < count; index++) {
    const lat = Math.asin(1 - (2 * (index + 0.5)) / count) / RAD
    const lon = ((index * 137.50776405) % 360) - 180
    const cell = Math.floor((90 - lat) / LAND_STEP) * columns + Math.floor((lon + 180) / LAND_STEP)
    if (bits[cell >> 3] & (1 << (cell & 7))) dots.push(toVec(lat, lon))
  }
  return dots
}

/** The great-circle path between two places, lifted off the surface in the middle. */
function flightPath(start: Place, end: Place) {
  const a = toVec(start.lat, start.lon)
  const b = toVec(end.lat, end.lon)
  const angle = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))
  const points: Vec[] = []
  for (let step = 0; step <= 72; step++) {
    const t = step / 72
    const p = Math.sin((1 - t) * angle) / Math.sin(angle)
    const q = Math.sin(t * angle) / Math.sin(angle)
    const lift = 1 + Math.sin(Math.PI * t) * angle * 0.2
    points.push([(a[0] * p + b[0] * q) * lift, (a[1] * p + b[1] * q) * lift, (a[2] * p + b[2] * q) * lift])
  }
  const [x, y, z] = [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
  return { points, lat: Math.atan2(y, Math.hypot(x, z)) / RAD, lon: Math.atan2(x, z) / RAD }
}

const STARS = Array.from({ length: 46 }, (_, index) => ({
  x: (index * 0.61803) % 1,
  y: ((index * 0.7549) % 1) * 0.5,
  size: 0.5 + ((index * 7) % 5) / 6,
}))

/**
 * A globe at sunrise with flights leaving the agency's home city. Decorative, so it is hidden from
 * screen readers. It can be paused, and it stays still for people who ask for less motion.
 */
export function FlightGlobe() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pass = useRef<HTMLDivElement>(null)
  const playing = useRef(true)
  const [paused, setPaused] = useState(false)
  const [route, setRoute] = useState(0)
  const [phase, setPhase] = useState<Phase>('Boarding')

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context) return
    const pen = context
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    const wide = window.matchMedia('(min-width: 1024px)')
    const dots = landDots(15000)
    const paths = to.map((place) => flightPath(from, place))
    const style = getComputedStyle(element)
    const colour = (name: string) => style.getPropertyValue(`--crm-${name}`).trim()
    const deep = colour('deep')
    const coral = colour('coral')
    const mango = colour('mango')
    const font = style.fontFamily

    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let clock = 0
    let shownRoute = 0
    let shownPhase: Phase = 'Boarding'

    function draw() {
      if (!width || !height) return
      const quiet = still.matches
      const index = quiet ? 0 : Math.floor(clock / FLIGHT) % to.length
      const time = quiet ? LAND : clock % FLIGHT
      const flown = quiet ? 0.62 : ease(clamp((time - TAKE_OFF) / (LAND - TAKE_OFF)))
      const fade = quiet ? 1 : 1 - clamp((time - (FLIGHT - 500)) / 500)

      // The globe rises from the bottom edge, so its sunlit rim is always in view.
      // In the short band above the form it is smaller, so both ends of a flight fit.
      const beside = wide.matches
      const radius = beside ? width * 0.64 : Math.min(width * 0.62, height * 0.92)
      const cx = width * (beside ? 0.56 : 0.5)
      const cy = height * (beside ? 0.31 : 0.14) + radius
      const offset = Math.asin(clamp((cy - height * (beside ? 0.6 : 0.48)) / radius)) / RAD

      const now = paths[index]
      const before = clock < FLIGHT ? now : paths[(index + to.length - 1) % to.length]
      const turn = quiet ? 1 : ease(clamp(time / TURN))
      const lon0 = (before.lon + (now.lon - before.lon) * turn) * RAD
      const lat0 = (before.lat + (now.lat - before.lat) * turn - offset) * RAD
      const [sinLon, cosLon, sinLat, cosLat] = [Math.sin(lon0), Math.cos(lon0), Math.sin(lat0), Math.cos(lat0)]
      const project = ([x, y, z]: Vec): Vec => {
        const side = x * cosLon - z * sinLon
        const front = x * sinLon + z * cosLon
        return [cx + side * radius, cy - (y * cosLat - front * sinLat) * radius, y * sinLat + front * cosLat]
      }
      const hidden = ([x, y, z]: Vec) => z < 0 && Math.hypot(x - cx, y - cy) < radius

      pen.clearRect(0, 0, width, height)

      pen.fillStyle = '#fff'
      for (const star of STARS) {
        pen.globalAlpha = 0.12 + star.size * 0.22
        pen.beginPath()
        pen.arc(star.x * width, star.y * height, star.size, 0, 7)
        pen.fill()
      }

      // Sunrise behind the rim, brightest at the upper right.
      const glow = pen.createRadialGradient(cx + radius * 0.16, cy - radius * 0.14, radius * 0.84, cx + radius * 0.16, cy - radius * 0.14, radius * 1.3)
      glow.addColorStop(0, `color-mix(in oklab, ${mango} 80%, transparent)`)
      glow.addColorStop(0.3, `color-mix(in oklab, ${coral} 48%, transparent)`)
      glow.addColorStop(1, `color-mix(in oklab, ${coral} 0%, transparent)`)
      pen.globalAlpha = 1
      pen.fillStyle = glow
      pen.fillRect(0, 0, width, height)

      const body = pen.createRadialGradient(cx + radius * 0.56, cy - radius * 0.84, 0, cx + radius * 0.56, cy - radius * 0.84, radius * 1.15)
      body.addColorStop(0, `color-mix(in oklab, ${coral} 66%, ${deep})`)
      body.addColorStop(0.22, `color-mix(in oklab, ${coral} 34%, ${deep})`)
      body.addColorStop(0.55, `color-mix(in oklab, ${coral} 8%, ${deep})`)
      body.addColorStop(1, `color-mix(in oklab, ${deep} 80%, black)`)
      pen.fillStyle = body
      pen.beginPath()
      pen.arc(cx, cy, radius, 0, 7)
      pen.fill()

      const rim = pen.createLinearGradient(cx - radius, cy, cx + radius * 0.8, cy - radius)
      rim.addColorStop(0, `color-mix(in oklab, ${coral} 0%, transparent)`)
      rim.addColorStop(0.55, coral)
      rim.addColorStop(1, `color-mix(in oklab, ${mango} 55%, white)`)
      pen.strokeStyle = rim
      pen.lineWidth = 1.75
      pen.stroke()

      // Land, in four passes from the dim edge to the bright middle.
      const shades: Vec[][] = [[], [], [], []]
      for (const dot of dots) {
        const point = project(dot)
        if (point[2] > 0.04 && point[1] < height + 4) shades[Math.min(3, Math.floor(point[2] * 4))].push(point)
      }
      const size = Math.max(0.85, radius / 330)
      pen.fillStyle = `color-mix(in oklab, ${mango} 34%, white)`
      shades.forEach((points, shade) => {
        pen.globalAlpha = 0.26 + shade * 0.17
        pen.beginPath()
        for (const [x, y, z] of points) {
          const dotSize = size * (0.55 + z * 0.55)
          pen.moveTo(x + dotSize, y)
          pen.arc(x, y, dotSize, 0, 7)
        }
        pen.fill()
      })

      function trace(points: Vec[]) {
        pen.beginPath()
        let drawing = false
        for (const point of points) {
          if (hidden(point)) {
            drawing = false
            continue
          }
          if (drawing) pen.lineTo(point[0], point[1])
          else pen.moveTo(point[0], point[1])
          drawing = true
        }
        pen.stroke()
      }

      pen.lineCap = 'round'
      pen.lineJoin = 'round'
      pen.strokeStyle = '#fff'
      pen.lineWidth = 1
      paths.forEach((path, other) => {
        pen.globalAlpha = other === index ? 0.42 : 0.16
        pen.setLineDash(other === index ? [2, 6] : [])
        trace(path.points.map(project))
      })
      pen.setLineDash([])

      const place = (point: Vec, live: boolean) => {
        const [x, y, z] = project(point)
        if (z < 0.05) return
        pen.globalAlpha = live ? 0.28 : 0.14
        pen.fillStyle = live ? mango : '#fff'
        pen.beginPath()
        pen.arc(x, y, live ? 9 : 5, 0, 7)
        pen.fill()
        pen.globalAlpha = live ? 1 : 0.7
        pen.beginPath()
        pen.arc(x, y, live ? 3.5 : 2, 0, 7)
        pen.fill()
      }
      to.forEach((stop, other) => {
        if (other !== index) place(toVec(stop.lat, stop.lon), false)
      })

      const line = now.points.map(project)
      const reach = flown * 72
      const whole = Math.floor(reach)
      const tip = Math.min(72, whole + 1)
      const part = reach - whole
      const nose: Vec = [
        line[whole][0] + (line[tip][0] - line[whole][0]) * part,
        line[whole][1] + (line[tip][1] - line[whole][1]) * part,
        line[whole][2],
      ]
      pen.globalAlpha = fade
      pen.strokeStyle = mango
      pen.lineWidth = 2.5
      pen.shadowColor = coral
      pen.shadowBlur = 14
      trace([...line.slice(0, whole + 1), nose])
      pen.shadowBlur = 0

      place(toVec(from.lat, from.lon), true)
      place(toVec(to[index].lat, to[index].lon), true)

      pen.font = `600 ${beside ? 13 : 12}px ${font}`
      pen.textBaseline = 'middle'
      const label = (spot: Place, other: Place, alpha: number) => {
        const [x, y, z] = project(toVec(spot.lat, spot.lon))
        if (z < 0.12) return
        // Each name sits on the outer side of its dot, away from the flight.
        const outer = project(toVec(other.lat, other.lon))[0] > x ? -1 : 1
        pen.textAlign = outer < 0 ? 'right' : 'left'
        pen.globalAlpha = alpha
        pen.lineWidth = 4
        pen.strokeStyle = deep
        pen.strokeText(spot.city, x + outer * 15, y)
        pen.fillStyle = '#fff'
        pen.fillText(spot.city, x + outer * 15, y)
      }
      label(from, to[index], 1)
      label(to[index], from, (quiet ? 1 : clamp((time - 900) / 500)) * fade)

      if (flown > 0.004 && flown < 0.996 && !hidden(nose)) {
        const back = line[Math.max(0, whole - 1)]
        const ahead = line[Math.min(72, whole + 2)]
        pen.save()
        pen.globalAlpha = 1
        pen.translate(nose[0], nose[1])
        pen.rotate(Math.atan2(ahead[1] - back[1], ahead[0] - back[0]))
        pen.scale(1.15, 1.15)
        pen.fillStyle = '#fff'
        pen.shadowColor = 'rgb(0 0 0 / 0.45)'
        pen.shadowBlur = 8
        pen.fill(new Path2D('M11 0C11 1 9.6 1.6 8 1.6H3.4L-1.6 9H-4L-1.6 1.6H-6L-8 4.2H-9.6L-8.6 0L-9.6 -4.2H-8L-6 -1.6H-1.6L-4 -9H-1.6L3.4 -1.6H8C9.6 -1.6 11 -1 11 0Z'))
        pen.restore()
      }
      pen.globalAlpha = 1

      pass.current?.style.setProperty('--flown', String(flown))
      const nextPhase: Phase = flown < 0.004 ? 'Boarding' : flown > 0.996 ? 'Landed' : 'In the air'
      if (index !== shownRoute) setRoute((shownRoute = index))
      if (nextPhase !== shownPhase) setPhase((shownPhase = nextPhase))
    }

    function tick(now: number) {
      // A tab left in the background picks up where it stopped.
      // The first frame can be stamped just before the start time, so never step backwards.
      if (playing.current) clock += Math.min(64, Math.max(0, now - last))
      last = now
      if (playing.current) draw()
      frame = requestAnimationFrame(tick)
    }

    function start() {
      cancelAnimationFrame(frame)
      if (still.matches) draw()
      else {
        last = performance.now()
        frame = requestAnimationFrame(tick)
      }
    }

    const watcher = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width
      height = entry.contentRect.height
      const scale = Math.min(2, window.devicePixelRatio || 1)
      element.width = Math.round(width * scale)
      element.height = Math.round(height * scale)
      pen.setTransform(scale, 0, 0, scale, 0, 0)
      draw()
    })
    watcher.observe(element)
    still.addEventListener('change', start)
    void document.fonts?.ready.then(draw)
    start()
    return () => {
      cancelAnimationFrame(frame)
      watcher.disconnect()
      still.removeEventListener('change', start)
    }
  }, [])

  const stop = to[route]
  return (
    <>
      <div className="absolute inset-0" aria-hidden>
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        <div ref={pass} className="absolute bottom-10 left-10 crm-pass hidden w-[21rem] text-crm-ink drop-shadow-[0_18px_28px_rgb(0_0_0/0.45)] lg:block">
          <div className="flex items-center gap-4 bg-crm-panel p-5 pt-4">
            <PassStop place={from} />
            <span className="relative h-px flex-1 bg-crm-control/40">
              <span className="absolute inset-y-[-0.5px] left-0 w-full origin-left bg-crm-accent" style={{ transform: 'scaleX(var(--flown, 0))' }} />
              <Plane className="absolute top-1/2 size-4 -translate-1/2 rotate-45 fill-crm-panel text-crm-ink" style={{ left: 'calc(var(--flown, 0) * 100%)' }} />
            </span>
            <PassStop key={stop.code} place={stop} end />
          </div>
          <div data-hue={HUES[route % HUES.length]} className="crm-bright flex items-center justify-between px-5 py-2.5 text-[13px] font-medium">
            <span>Boarding pass</span>
            <span>{phase}</span>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => {
          playing.current = paused
          setPaused(!paused)
        }}
        aria-label={paused ? 'Play the globe animation' : 'Pause the globe animation'}
        className="absolute right-3 bottom-9 inline-flex size-11 cursor-pointer items-center justify-center rounded-full bg-crm-deep/70 text-white transition-[background-color,transform] duration-200 hover:bg-crm-deep active:scale-90 motion-reduce:hidden lg:right-8 lg:bottom-10"
      >
        {paused ? <Play className="size-4 fill-current" aria-hidden /> : <Pause className="size-4 fill-current" aria-hidden />}
      </button>
    </>
  )
}

function PassStop({ place, end = false }: { place: Place; end?: boolean }) {
  return (
    <span className={end ? 'crm-in text-right' : undefined}>
      <span className="block font-display text-2xl leading-none font-semibold">{place.code}</span>
      <span className="mt-1 block text-xs text-crm-soft">{place.city}</span>
    </span>
  )
}
