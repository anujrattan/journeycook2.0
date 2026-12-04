export function upcomingMonths(count = 12) {
  const start = new Date()
  const fmt = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth() + index, 1)
    return fmt.format(date)
  })
}

export const partySizes = ['1', '2', '3', '4', '5', '6+'] as const
