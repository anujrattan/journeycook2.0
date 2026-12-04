import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/**
 * Horizontal shelf with scroll-snap and previous/next buttons.
 * Children should be fixed-width items (use `shelfItem` widths).
 */
export function Carousel({
  title,
  aside,
  label,
  children,
}: {
  title?: ReactNode
  aside?: ReactNode
  label: string
  children: ReactNode
}) {
  const track = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(false)

  const sync = useCallback(() => {
    const el = track.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    sync()
    const el = track.current
    if (!el) return
    const observer = new ResizeObserver(sync)
    observer.observe(el)
    return () => observer.disconnect()
  }, [sync, children])

  const move = (direction: 1 | -1) => {
    const el = track.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">{title}</div>
        <div className="flex shrink-0 items-center gap-3">
          {aside}
          <div className="hidden gap-2 sm:flex">
            <ShelfButton label={`Previous ${label}`} disabled={!canPrev} onClick={() => move(-1)}>
              <ChevronLeft className="size-4" aria-hidden />
            </ShelfButton>
            <ShelfButton label={`Next ${label}`} disabled={!canNext} onClick={() => move(1)}>
              <ChevronRight className="size-4" aria-hidden />
            </ShelfButton>
          </div>
        </div>
      </div>
      <div
        ref={track}
        onScroll={sync}
        role="region"
        aria-label={label}
        tabIndex={0}
        style={edgeFade(canPrev, canNext)}
        className="no-scrollbar mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto pt-1 pb-6"
      >
        {children}
      </div>
    </div>
  )
}

function ShelfButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-11 items-center justify-center rounded-full border border-primary/15 bg-white text-primary transition-colors duration-200 hover:border-primary/40 disabled:cursor-default disabled:opacity-35 disabled:hover:border-primary/15"
    >
      {children}
    </button>
  )
}

/**
 * The shelf stays inside the content width. Where more cards wait off to one side, that edge
 * fades out instead of cutting a card in half.
 */
function edgeFade(fadeStart: boolean, fadeEnd: boolean): CSSProperties | undefined {
  if (!fadeStart && !fadeEnd) return undefined
  const mask = `linear-gradient(to right, ${fadeStart ? 'transparent 0, #000 4rem' : '#000 0'}, ${fadeEnd ? '#000 calc(100% - 6rem), transparent 100%' : '#000 100%'})`
  return { maskImage: mask, WebkitMaskImage: mask }
}

export const shelfItem = 'w-[80%] shrink-0 snap-start sm:w-[calc((100%-2rem)/2.35)] lg:w-[calc((100%-4rem)/4.35)]'
export const shelfItemWide = 'w-[86%] shrink-0 snap-start sm:w-[calc((100%-1rem)/1.6)] lg:w-[calc((100%-3rem)/3.3)]'
