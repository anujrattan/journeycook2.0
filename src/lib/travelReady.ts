import type { CustomerDocument, PassportDetails } from '../../shared/travelerAccount'
import { passportExpiryStatus } from './passport'

export type Readiness = { ready: boolean; missing: string[] }

/**
 * What an international booking needs for one traveler: passport details on file, a passport valid for
 * six months, and scans of the passport's front and back in the vault.
 */
export function travelReadiness(passport: PassportDetails, documents: CustomerDocument[], holderId: string): Readiness {
  const missing: string[] = []
  const expiry = passportExpiryStatus(passport.passportExpiry)
  if (!passport.passportNumber) missing.push('Passport number')
  if (expiry.state === 'none') missing.push('Passport expiry date')
  else if (expiry.state === 'expired') missing.push('A valid passport (this one has expired)')
  else if (expiry.state === 'soon') missing.push('Passport valid 6+ months (renew soon)')
  if (!passport.dob) missing.push('Date of birth')
  if (!passport.nationality) missing.push('Nationality')
  const own = documents.filter((doc) => (doc.holderId || 'self') === holderId)
  if (!own.some((doc) => doc.kind === 'passport_front')) missing.push('Passport front scan')
  if (!own.some((doc) => doc.kind === 'passport_back')) missing.push('Passport back scan')
  return { ready: missing.length === 0, missing }
}

/** Shows only the last four characters, the way cards are shown. */
export function maskPassport(number: string): string {
  if (!number) return ''
  return number.length <= 4 ? number : `•••• ${number.slice(-4)}`
}
