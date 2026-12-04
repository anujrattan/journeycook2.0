import { useEffect, useState } from 'react'

export function navigate(to: string, options?: { replace?: boolean }) {
  const current = window.location.pathname + window.location.search
  if (to === current) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  if (options?.replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.scrollTo(0, 0)
}

export function useLocation() {
  const [loc, setLoc] = useState(
    () => window.location.pathname + window.location.search,
  )

  useEffect(() => {
    const sync = () => setLoc(window.location.pathname + window.location.search)
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  return loc
}
