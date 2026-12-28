import { useEffect, useState } from 'react'
import { DEFAULT_SETTINGS, type BusinessDetails } from '../../shared/settings'

export type PublicBusiness = Omit<BusinessDetails, 'pan' | 'stateCode'>

let known: PublicBusiness | null = null
let asked: Promise<PublicBusiness> | null = null

function load(): Promise<PublicBusiness> {
  asked ??= fetch('/api/business')
    .then(async (response) => {
      if (!response.ok) throw new Error('unavailable')
      known = { ...DEFAULT_SETTINGS.business, ...((await response.json()) as Partial<PublicBusiness>) }
      return known
    })
    .catch(() => {
      asked = null
      return DEFAULT_SETTINGS.business
    })
  return asked
}

/** The name, address and contacts set in the CRM. Starts with the built-in ones, so nothing jumps in late. */
export function useBusiness(): PublicBusiness {
  const [business, setBusiness] = useState<PublicBusiness>(known ?? DEFAULT_SETTINGS.business)
  useEffect(() => {
    let gone = false
    void load().then((next) => {
      if (!gone) setBusiness(next)
    })
    return () => {
      gone = true
    }
  }, [])
  return business
}
