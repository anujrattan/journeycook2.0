import { ArrowRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from './Link'

/** Floating "Plan my trip" pill that appears once the hero is scrolled past. */
export function StickyCta({
  href,
  label,
  sub,
  mobileOnly = false,
}: {
  href: string
  label: string
  sub?: string
  /** Hide on wide screens where a sticky sidebar already carries the CTA */
  mobileOnly?: boolean
}) {
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const onScroll = () => setShown(window.scrollY > 520)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-4 max-sm:pr-20 transition-all duration-300 ${mobileOnly ? 'lg:hidden' : ''} ${
        shown ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0'
      }`}
    >
      <Link
        href={href}
        tabIndex={shown ? 0 : -1}
        aria-hidden={!shown}
        className={`${shown ? 'pointer-events-auto' : ''} flex min-h-14 w-full max-w-md items-center justify-between gap-4 rounded-full bg-ink py-2 pr-2 pl-6 text-white shadow-[0_20px_50px_rgba(11,20,38,0.35)] ring-1 ring-white/10 transition-colors duration-200 hover:bg-navy`}
      >
        <img src="/assets/logos/journeycook-mark-256.jpg" alt="" width={40} height={40} className="-ml-4 size-10 shrink-0 rounded-full" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{label}</span>
          {sub && <span className="block truncate text-xs text-white/75">{sub}</span>}
        </span>
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-navy">
          <ArrowRight className="size-4" aria-hidden />
        </span>
      </Link>
    </div>
  )
}
