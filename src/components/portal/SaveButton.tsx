import { Heart } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { navigate } from '../../lib/navigate'
import { toggleSavedItem, TravelerSignedOut, useTravelerAuth } from '../../lib/travelerClient'

export function SaveButton({
  kind,
  slug,
  label,
  className = '',
  variant = 'icon',
}: {
  kind: 'package' | 'destination'
  slug: string
  label: string
  className?: string
  variant?: 'icon' | 'pill'
}) {
  const auth = useTravelerAuth()
  const [busy, setBusy] = useState(false)
  const isSaved = auth.saved.some((item) => item.kind === kind && item.slug === slug)

  async function onClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (!auth.email) {
      const next = `${window.location.pathname}${window.location.search}`
      navigate(`/login?next=${encodeURIComponent(next)}`)
      return
    }
    if (busy) return
    setBusy(true)
    try {
      await toggleSavedItem(kind, slug)
    } catch (reason: unknown) {
      if (reason instanceof TravelerSignedOut) {
        const next = `${window.location.pathname}${window.location.search}`
        navigate(`/login?next=${encodeURIComponent(next)}`)
      }
    } finally {
      setBusy(false)
    }
  }

  if (variant === 'pill') {
    return (
      <button
        type="button"
        disabled={busy}
        aria-pressed={isSaved}
        onClick={(event) => void onClick(event)}
        className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${
          isSaved
            ? 'bg-[#F3D3B8] text-ink'
            : 'bg-white/90 text-ink ring-1 ring-primary/10 backdrop-blur hover:bg-white'
        } ${className}`}
      >
        <Heart className={`size-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden />
        {isSaved ? 'Saved' : 'Save'}
      </button>
    )
  }

  return (
    <button
      type="button"
      disabled={busy}
      aria-label={isSaved ? `Remove ${label} from saved` : `Save ${label}`}
      aria-pressed={isSaved}
      onClick={(event) => void onClick(event)}
      className={`inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-white/90 text-ink shadow-sm backdrop-blur transition-transform hover:scale-105 disabled:opacity-60 ${
        isSaved ? 'text-accent-dark' : 'text-ink'
      } ${className}`}
    >
      <Heart className={`size-4 ${isSaved ? 'fill-current' : ''}`} aria-hidden />
    </button>
  )
}
