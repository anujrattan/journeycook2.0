import type { LeadOrigin } from '../../shared/crm'

/** Remembers which ad, link or site brought a visitor, on their own device, so an enquiry can say so. No outside service. */

const KEY = 'jc_origin'
const KEEP_MS = 30 * 86_400_000

const clean = (value: string | null, max: number) => value?.trim().slice(0, max) || null

function read(): LeadOrigin | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { at: number; origin: LeadOrigin } | null
    return saved && Date.now() - saved.at < KEEP_MS ? saved.origin : null
  } catch {
    return null
  }
}

function refererHost(): string | null {
  try {
    return document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : null
  } catch {
    return null
  }
}

/** Runs once when the site opens. A direct visit never replaces an earlier ad or link. */
export function rememberOrigin(): void {
  const { pathname, search, hostname } = window.location
  if (/^\/(crm|dashboard|login|trips|reset-password)(\/|$)/.test(pathname)) return
  const params = new URLSearchParams(search)
  const from = refererHost()
  const host = from === hostname.replace(/^www\./, '') ? null : from
  const paid = params.has('gclid') || params.has('gbraid') || params.has('wbraid') ? 'google' : params.has('fbclid') ? 'facebook' : null
  const source = clean(params.get('utm_source'), 80) ?? paid
  const earlier = read()
  if (!source && !host && earlier) return
  const origin: LeadOrigin = {
    source,
    // Facebook adds its marker to ordinary posts too, so only Google's marker proves an ad.
    medium: clean(params.get('utm_medium'), 80) ?? (paid === 'google' ? 'ad' : null),
    campaign: clean(params.get('utm_campaign'), 120),
    term: clean(params.get('utm_term'), 120),
    content: clean(params.get('utm_content'), 120),
    referrer: clean(host, 120),
    landing: pathname.slice(0, 200),
  }
  try {
    localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), origin }))
  } catch {
    // Private browsing can refuse storage. The enquiry is still sent without this.
  }
}

export function visitorOrigin(): LeadOrigin | null {
  return read()
}
