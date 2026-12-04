import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { ArrowUpRight, Pause, Play, Shuffle, Star, X } from 'lucide-react'
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref } from 'react'
import type { GoogleReview } from '../../data/reviews'
import { useGoogleReviews } from '../../hooks/useGoogleReviews'
import { wrap } from './Link'
import { Heading } from './SectionIntro'

const BATCH = 5
const BATCH_MS = 9000
const EXCERPT = 120

type Tail = 'left' | 'right' | 'top'

/**
 * Where the five bubbles sit around the mark on wide screens.
 * `z` and `tilt` give the 3D depth; `from` is the offset back to the mark, so each new
 * comment appears to fly out of the logo.
 */
const slots: { style: CSSProperties; z: number; tilt: number; tail: Tail; from: { x: number; y: number }; bob: string }[] = [
  { style: { left: '0%', top: '2%' }, z: 50, tilt: 9, tail: 'right', from: { x: 380, y: 200 }, bob: '0s' },
  { style: { right: '0%', top: '0%' }, z: -40, tilt: -9, tail: 'left', from: { x: -380, y: 210 }, bob: '-2.1s' },
  { style: { left: '2%', top: '54%' }, z: -60, tilt: 11, tail: 'right', from: { x: 360, y: -150 }, bob: '-4.3s' },
  { style: { right: '1%', top: '51%' }, z: 70, tilt: -11, tail: 'left', from: { x: -360, y: -130 }, bob: '-1.2s' },
  { style: { left: 'calc(50% - 7.5rem)', top: '79%' }, z: 20, tilt: 0, tail: 'top', from: { x: 0, y: -300 }, bob: '-3.4s' },
]

/**
 * Google reviews as speech bubbles orbiting the JourneyCook mark.
 * Each visit shuffles the comments; batches of five swap in on a timer, the way new comments
 * would arrive. Every bubble keeps its real date: the motion is live, the reviews are as written.
 */
export function GoogleReviews({
  kicker = 'Reviews',
  title,
  summary,
}: {
  kicker?: string
  title?: ReactNode
  /** Shown beside the mark when Google has not returned any comments. */
  summary?: ReactNode
}) {
  const data = useGoogleReviews()
  const reduce = useReducedMotion() ?? false
  const total = data.reviews.length
  const batches = Math.max(1, Math.ceil(total / BATCH))
  const cycling = total > BATCH

  const [batch, setBatch] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [inView, setInView] = useState(false)
  const [open, setOpen] = useState<GoogleReview | null>(null)
  const section = useRef<HTMLElement>(null)

  // Only run while the section is on screen.
  useEffect(() => {
    const el = section.current
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const paused = userPaused || reduce || hovering || !inView || open !== null || !cycling
  useEffect(() => {
    if (paused) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setBatch((index) => (index + 1) % batches)
    }, BATCH_MS)
    return () => window.clearInterval(timer)
  }, [paused, batches])

  const current = batchAt(data.reviews, batch % batches)
  const first = total ? (batch % batches) * BATCH + 1 : 0
  const last = Math.min(first + BATCH - 1, total)

  return (
    <section ref={section} className="relative overflow-hidden bg-[radial-gradient(ellipse_at_50%_58%,#FFFFFF_0%,#F1F7FC_38%,#E2EEF8_72%,#F5F3EF_100%)] py-20 text-primary lg:py-28" aria-labelledby="reviews-title">
      <div className="pointer-events-none absolute top-1/3 left-1/2 size-[44rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute top-[44%] left-1/2 size-[26rem] -translate-x-1/2 rounded-full bg-white blur-3xl" aria-hidden />

      <div className={`${wrap} relative`}>
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div id="reviews-title" className="max-w-2xl">
            <Heading
              kicker={kicker}
              title={
                title ?? (
                  <>
                    Rated {data.rating.toFixed(1)} on Google, <span className="accent text-accent-dark">in their own words.</span>
                  </>
                )
              }
            />
            <a
              href={data.mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-3 text-sm text-secondary hover:text-primary"
            >
              <Stars value={data.rating} />
              <span>
                <strong className="font-semibold text-primary">{data.rating.toFixed(1)}</strong> from {data.count} Google reviews
              </span>
              <ArrowUpRight className="size-3.5" aria-hidden />
            </a>
          </div>

          {total > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="mr-1 inline-flex items-center gap-2 text-xs text-secondary">
                <span className="relative flex size-2">
                  {!paused && <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand opacity-75" />}
                  <span className="relative inline-flex size-2 rounded-full bg-brand" />
                </span>
                {cycling ? `Comments ${first}–${last} of ${total}` : 'Comments from Google'}
              </span>
              {cycling && (
                <>
                  <button
                    type="button"
                    onClick={() => setUserPaused((value) => !value)}
                    aria-pressed={userPaused}
                    aria-label={userPaused ? 'Play the comments' : 'Pause the comments'}
                    className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-primary/15 bg-white text-primary transition-colors hover:border-primary/40"
                  >
                    {userPaused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatch((index) => (index + 1) % batches)}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-primary/15 bg-white px-4 text-sm font-medium text-primary transition-colors hover:border-primary/40"
                  >
                    <Shuffle className="size-4" aria-hidden /> Next five
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {total > 0 ? (
          <>
            <Stage
              reviews={current}
              batch={batch}
              reduce={reduce}
              onHover={setHovering}
              onOpen={setOpen}
              centre={<Nucleus rating={data.rating} count={data.count} />}
            />
            <MobileStack reviews={current.slice(0, 3)} reduce={reduce} onOpen={setOpen} rating={data.rating} count={data.count} />
          </>
        ) : (
          <EmptyStage rating={data.rating} count={data.count} mapsUrl={data.mapsUrl} summary={summary} />
        )}
      </div>

      <ReviewDialog review={open} onClose={() => setOpen(null)} />
    </section>
  )
}

function batchAt(reviews: GoogleReview[], index: number): GoogleReview[] {
  const start = index * BATCH
  const slice = reviews.slice(start, start + BATCH)
  // A short last batch borrows from the start so all five bubbles stay filled.
  return reviews.length > BATCH && slice.length < BATCH ? [...slice, ...reviews.slice(0, BATCH - slice.length)] : slice
}

// ---------- Wide screens: the 3D stage ----------

function Stage({
  reviews,
  batch,
  reduce,
  onHover,
  onOpen,
  centre,
}: {
  reviews: GoogleReview[]
  batch: number
  reduce: boolean
  onHover: (hovering: boolean) => void
  onOpen: (review: GoogleReview) => void
  centre: ReactNode
}) {
  const tiltX = useMotionValue(0)
  const tiltY = useMotionValue(0)
  const rotateX = useSpring(tiltX, { stiffness: 60, damping: 18 })
  const rotateY = useSpring(tiltY, { stiffness: 60, damping: 18 })

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (reduce) return
    const box = event.currentTarget.getBoundingClientRect()
    tiltY.set(((event.clientX - box.left) / box.width - 0.5) * 10)
    tiltX.set(-((event.clientY - box.top) / box.height - 0.5) * 7)
  }

  return (
    <div
      className="relative mx-auto mt-10 hidden h-[46rem] max-w-6xl lg:block"
      style={{ perspective: '1600px' }}
      onPointerMove={move}
      onPointerLeave={() => {
        tiltX.set(0)
        tiltY.set(0)
      }}
    >
      <motion.div className="absolute inset-0" style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}>
        <div className="absolute top-[40%] left-1/2" style={{ transform: 'translateZ(30px)' }}>
          <Orbiting reduce={reduce} size={720}>
            {!reduce && <span key={batch} className="absolute inset-0 animate-beacon rounded-full border border-brand/60" aria-hidden />}
            {centre}
          </Orbiting>
        </div>

        {slots.map((slot, index) => {
          const review = reviews[index]
          return (
            <div
              key={index}
              className="absolute w-[15rem]"
              style={{ ...slot.style, transform: `translateZ(${slot.z}px) rotateY(${slot.tilt}deg)`, transformStyle: 'preserve-3d' }}
            >
              <AnimatePresence mode="popLayout">
                {review && (
                  <motion.div
                    key={review.id}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.25, x: slot.from.x, y: slot.from.y }}
                    animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                    exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: -24, transition: { duration: 0.45, delay: index * 0.12 } }}
                    transition={{ type: 'spring', stiffness: 70, damping: 15, delay: 0.35 + index * 0.35 }}
                  >
                    <div className="animate-bob" style={{ animationDelay: slot.bob }}>
                      <Bubble review={review} tail={slot.tail} onOpen={onOpen} onHover={onHover} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </motion.div>
    </div>
  )
}

/** Three tilted orbits, like the atom symbol, each with a plane flying it. Drawn around (0, 0). */
const orbits = [
  { angle: 0, duration: 11, begin: 0 },
  { angle: 60, duration: 14, begin: -5 },
  { angle: -60, duration: 17, begin: -9 },
]
const ORBIT_PATH = 'M -265 0 A 265 98 0 1 1 265 0 A 265 98 0 1 1 -265 0'
/** A top-down airliner pointing along +x, so `rotate="auto"` keeps its nose on the path. */
const PLANE =
  'M15 0c0-1.3-1.6-2.2-3.2-2.2H5L-3-11h-3.4l4.6 8.8h-6.3l-3.1-3.6h-2.4l2 5.8-2 5.8h2.4l3.1-3.6h6.3L-6.4 11H-3l8-8.8h6.8C13.4 2.2 15 1.3 15 0z'

/**
 * The logo sits between two copies of the atom: the far half of each orbit is drawn behind it and
 * the near half in front, so every plane loops behind the logo and then across the front of it.
 */
function Orbiting({ reduce, size, children }: { reduce: boolean; size: number; children: ReactNode }) {
  const back = useRef<SVGSVGElement>(null)
  const front = useRef<SVGSVGElement>(null)

  // Both SVGs run their own animation clock; line them up so a plane hands over cleanly.
  useEffect(() => {
    if (back.current && front.current) front.current.setCurrentTime(back.current.getCurrentTime())
  }, [])

  return (
    <>
      <Atom ref={back} layer="back" reduce={reduce} size={size} />
      <div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2">{children}</div>
      <Atom ref={front} layer="front" reduce={reduce} size={size} />
    </>
  )
}

function Atom({
  ref,
  layer,
  reduce,
  size,
}: {
  ref: Ref<SVGSVGElement>
  layer: 'back' | 'front'
  reduce: boolean
  size: number
}) {
  const id = useId().replace(/:/g, '')
  const glow = `plane-glow-${id}`
  const half = `orbit-half-${id}`
  return (
    <svg
      ref={ref}
      viewBox="-400 -400 800 800"
      width={size}
      height={size}
      className="pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 overflow-visible"
      aria-hidden
    >
      <defs>
        <filter id={glow} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* In each orbit's own (rotated) frame: y < 0 is the far half, y > 0 the near half */}
        <clipPath id={half} clipPathUnits="userSpaceOnUse">
          <rect x="-420" y={layer === 'back' ? -420 : 0} width="840" height="420" />
        </clipPath>
      </defs>
      {orbits.map((orbit, index) => (
        <g key={orbit.angle} transform={`rotate(${orbit.angle})`}>
          <g clipPath={`url(#${half})`}>
            <path
              d={ORBIT_PATH}
              fill="none"
              stroke={layer === 'back' ? 'rgba(43,57,144,0.2)' : 'rgba(43,57,144,0.28)'}
              strokeWidth="1.5"
              strokeDasharray={index === 1 ? '2 7' : undefined}
            />
            {/* A short contrail of fading dots behind each plane */}
            {[0.9, 0.6, 0.3].map((lag, dot) => (
              <circle key={lag} r={3 - dot * 0.7} fill={index === 2 ? '#B86B3F' : '#29ABE2'} opacity={0.55 - dot * 0.15}>
                {!reduce && (
                  <animateMotion dur={`${orbit.duration}s`} begin={`${orbit.begin - lag * 0.35}s`} repeatCount="indefinite" path={ORBIT_PATH} />
                )}
              </circle>
            ))}
            <g filter={`url(#${glow})`}>
              <path d={PLANE} fill="#2B3990" transform="scale(1.35)">
                {!reduce && (
                  <animateMotion dur={`${orbit.duration}s`} begin={`${orbit.begin}s`} repeatCount="indefinite" rotate="auto" path={ORBIT_PATH} />
                )}
              </path>
            </g>
          </g>
        </g>
      ))}
    </svg>
  )
}

/**
 * The full JourneyCook logo floating as a 3D object in its own colours: it tilts and bobs,
 * has a slim extruded edge, and casts a soft shadow on the sky below it.
 */
const extruded: CSSProperties = {
  filter: [
    'drop-shadow(0 1px 0 rgba(43,57,144,0.22))',
    'drop-shadow(0 2px 0 rgba(43,57,144,0.16))',
    'drop-shadow(0 3px 0 rgba(43,57,144,0.12))',
    'drop-shadow(0 18px 22px rgba(14,23,38,0.22))',
  ].join(' '),
}

function Nucleus({ rating, count, small = false }: { rating: number; count: number; small?: boolean }) {
  return (
    <div className="relative flex flex-col items-center" style={{ perspective: '900px' }}>
      <span
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(255,255,255,0.95),rgba(255,255,255,0.55)_55%,transparent)] ${
          small ? 'size-[19rem]' : 'size-[32rem]'
        }`}
        aria-hidden
      />
      <img
        src="/assets/logos/JC - No bg.png"
        alt="JourneyCook"
        width={801}
        height={311}
        className={`relative h-auto max-w-none animate-float3d object-contain ${small ? 'w-64' : 'w-[26rem]'}`}
        style={extruded}
      />
      <span className={`relative mt-3 block h-3 animate-float-shadow rounded-[50%] bg-primary/25 blur-md ${small ? 'w-36' : 'w-60'}`} aria-hidden />
      <span className="relative mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs whitespace-nowrap text-secondary shadow-[0_8px_24px_rgba(14,23,38,0.08)] ring-1 ring-primary/10">
        <Star className="size-3.5 fill-[#F4B400] text-[#F4B400]" aria-hidden />
        <strong className="font-semibold text-primary">{rating.toFixed(1)}</strong> · {count} reviews
      </span>
    </div>
  )
}

// ---------- One comment ----------

function Bubble({
  review,
  tail,
  onOpen,
  onHover,
  className = '',
}: {
  review: GoogleReview
  tail: Tail
  onOpen: (review: GoogleReview) => void
  onHover?: (hovering: boolean) => void
  className?: string
}) {
  const short = excerpt(review.text, EXCERPT)
  const trimmed = short.length < review.text.length

  return (
    <article
      onMouseEnter={() => onHover?.(true)}
      onMouseLeave={() => onHover?.(false)}
      className={`relative rounded-[1.2rem] bg-white p-4 text-primary shadow-[0_18px_44px_rgba(14,23,38,0.13)] ring-1 ring-primary/[0.06] ${className}`}
    >
      <span
        className={`absolute size-4 rotate-45 bg-white ${
          tail === 'right' ? 'top-1/2 -right-1.5 -translate-y-1/2' : tail === 'left' ? 'top-1/2 -left-1.5 -translate-y-1/2' : '-top-1.5 left-1/2 -translate-x-1/2'
        }`}
        aria-hidden
      />
      <div className="relative flex items-center justify-between gap-3">
        {review.rating !== null ? <Stars value={review.rating} small /> : <span />}
        <span className="text-[10.5px] text-secondary">{when(review)}</span>
      </div>
      <p className="relative mt-2 text-[13px] leading-snug text-primary/85">“{short}”</p>
      <div className="relative mt-3 flex items-center gap-2 border-t border-subtle pt-2.5">
        <Avatar review={review} />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{review.author}</span>
        {trimmed ? (
          <button
            type="button"
            onClick={() => onOpen(review)}
            className="shrink-0 cursor-pointer text-xs font-semibold text-navy hover:text-primary"
          >
            Read all
          </button>
        ) : (
          <GoogleMark className="size-4 shrink-0" />
        )}
      </div>
    </article>
  )
}

// ---------- Small screens: three bubbles stacked under the mark ----------

function MobileStack({
  reviews,
  reduce,
  onOpen,
  rating,
  count,
}: {
  reviews: GoogleReview[]
  reduce: boolean
  onOpen: (review: GoogleReview) => void
  rating: number
  count: number
}) {
  return (
    <div className="mt-10 lg:hidden">
      <div className="relative mx-auto h-[21rem] w-full overflow-hidden">
        <div className="absolute top-1/2 left-1/2">
          <Orbiting reduce={reduce} size={470}>
            <Nucleus rating={rating} count={count} small />
          </Orbiting>
        </div>
      </div>
      <div className="mt-6 grid gap-4">
        <AnimatePresence mode="popLayout" initial={false}>
          {reviews.map((review, index) => (
            <motion.div
              key={review.id}
              layout={!reduce}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: -30, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.5, delay: index * 0.25 }}
              className={index % 2 ? 'ml-6' : 'mr-6'}
            >
              <Bubble review={review} tail="top" onOpen={onOpen} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

function EmptyStage({
  rating,
  count,
  mapsUrl,
  summary,
}: {
  rating: number
  count: number
  mapsUrl: string
  summary?: ReactNode
}) {
  return (
    <div className="relative mx-auto mt-12 flex max-w-3xl flex-col items-center text-center">
      <div className="relative h-[26rem] w-full">
        <div className="absolute top-1/2 left-1/2">
          <Orbiting reduce={false} size={560}>
            <Nucleus rating={rating} count={count} />
          </Orbiting>
        </div>
      </div>
      <p className="mt-8 font-display text-3xl leading-tight text-primary lg:text-4xl">
        {summary ?? (
          <>
            {count} travellers have reviewed the desk on Google. <span className="accent text-accent-dark">Read them in their own words.</span>
          </>
        )}
      </p>
      <a
        href={mapsUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-navy"
      >
        Read the reviews on Google <ArrowUpRight className="size-4" aria-hidden />
      </a>
    </div>
  )
}

// ---------- Full comment ----------

function ReviewDialog({ review, onClose }: { review: GoogleReview | null; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialog.current
    if (!el) return
    if (review && !el.open) el.showModal()
    if (!review && el.open) el.close()
  }, [review])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-[1.75rem] bg-white p-0 text-primary shadow-[0_40px_120px_rgba(0,0,0,0.45)] backdrop:bg-ink/70 backdrop:backdrop-blur-sm"
    >
      {review && (
        <div className="p-7 lg:p-8">
          <div className="flex items-start gap-3">
            <Avatar review={review} large />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{review.author}</p>
              <div className="mt-1 flex items-center gap-2">
                {review.rating !== null && <Stars value={review.rating} small />}
                <span className="text-xs text-secondary">{when(review)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full hover:bg-background"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <p className="mt-5 max-h-[55vh] overflow-y-auto text-[15px] leading-relaxed whitespace-pre-line text-primary/85">{review.text}</p>
          <div className="mt-6 flex items-center justify-between border-t border-subtle pt-4 text-xs text-secondary">
            <span className="inline-flex items-center gap-2">
              <GoogleMark className="size-4" /> Posted on Google
            </span>
            {review.url && (
              <a href={review.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-navy hover:text-primary">
                View on Google <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            )}
          </div>
        </div>
      )}
    </dialog>
  )
}

// ---------- Helpers ----------

function excerpt(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ') > max * 0.6 ? cut.lastIndexOf(' ') : max).replace(/[\s,.;:!-]+$/, '')}…`
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

/** The review's real age, from Google's own wording or its publish date. */
function when(review: GoogleReview): string {
  if (review.when) return review.when
  if (!review.publishTime) return ''
  const published = Date.parse(review.publishTime)
  if (Number.isNaN(published)) return ''
  const days = Math.round((published - Date.now()) / 86_400_000)
  if (Math.abs(days) < 30) return relative.format(days, 'day')
  if (Math.abs(days) < 365) return relative.format(Math.round(days / 30), 'month')
  return relative.format(Math.round(days / 365), 'year')
}

function Avatar({ review, large = false }: { review: GoogleReview; large?: boolean }) {
  const size = large ? 'size-11' : 'size-7'
  if (review.photo) {
    return <img src={review.photo} alt="" referrerPolicy="no-referrer" className={`${size} shrink-0 rounded-full object-cover`} loading="lazy" />
  }
  return (
    <span className={`${size} inline-flex shrink-0 items-center justify-center rounded-full bg-sand text-xs font-semibold text-accent-dark`} aria-hidden>
      {review.author.trim().charAt(0).toUpperCase() || 'G'}
    </span>
  )
}

function Stars({ value, small = false }: { value: number; small?: boolean }) {
  const percent = Math.max(0, Math.min(100, (value / 5) * 100))
  const size = small ? 'size-3.5' : 'size-4'
  return (
    <span className="relative inline-flex" role="img" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      <span className="flex gap-0.5 text-current opacity-20" aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <Star key={index} className={`${size} fill-current`} />
        ))}
      </span>
      <span className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden text-[#F4B400]" style={{ width: `${percent}%` }} aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <Star key={index} className={`${size} shrink-0 fill-current`} />
        ))}
      </span>
    </span>
  )
}

/** The Google "G", used as attribution beside Google ratings and reviews. */
function GoogleMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Google" role="img">
      <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
    </svg>
  )
}
