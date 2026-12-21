export type PassportState = 'none' | 'expired' | 'soon' | 'ok'

/** Check passport validity against the standard 6-month international travel window. */
export function passportExpiryStatus(expiry: string): { state: PassportState; label: string; monthsLeft: number | null } {
  if (!expiry || !/^\d{4}-\d{2}-\d{2}$/.test(expiry)) {
    return { state: 'none', label: 'No expiry set', monthsLeft: null }
  }
  const now = new Date()
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const target = Date.parse(`${expiry}T00:00:00Z`)
  if (Number.isNaN(target)) return { state: 'none', label: 'Invalid date', monthsLeft: null }
  const days = Math.round((target - today) / 86_400_000)
  const monthsLeft = Math.floor(days / 30)
  if (days < 0) return { state: 'expired', label: 'Passport expired', monthsLeft }
  if (days <= 180) return { state: 'soon', label: `Expires in ${Math.max(1, monthsLeft)} mo`, monthsLeft }
  return { state: 'ok', label: 'Valid (6+ mo)', monthsLeft }
}
