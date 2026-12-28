import type { Period } from '../../lib/financeReport'

export const PERIODS: readonly { id: Period; label: string }[] = [
  { id: 'month', label: 'This month' },
  { id: 'year', label: 'Financial year' },
  { id: 'all', label: 'All time' },
]
