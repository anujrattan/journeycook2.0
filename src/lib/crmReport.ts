import type { CrmLead } from '../../shared/crm'

export type BusinessSummary = {
  bookedCount: number
  bookedValue: number
  collected: number
  outstanding: number
  marginTotal: number
  marginPercent: number | null
  marginCount: number
  totalLeads: number
  conversionRate: number | null
  lostCount: number
  cancelledCount: number
  topReasons: { reason: string; count: number }[]
}

const BOOKED_STAGES = new Set(['Booked', 'Traveling', 'Completed'])

export function computeBusinessSummary(leads: CrmLead[]): BusinessSummary {
  let bookedCount = 0
  let bookedValue = 0
  let collected = 0
  let outstanding = 0
  let marginTotal = 0
  let marginBase = 0
  let marginCount = 0
  let lostCount = 0
  let cancelledCount = 0
  const reasons = new Map<string, number>()

  for (const lead of leads) {
    const isBooked = BOOKED_STAGES.has(lead.status)
    if (isBooked) bookedCount += 1
    if (lead.status === 'Lost') lostCount += 1
    if (lead.status === 'Cancelled') cancelledCount += 1

    if ((lead.status === 'Lost' || lead.status === 'Cancelled') && lead.desk.outcomeReason) {
      const key = lead.desk.outcomeReason.trim()
      if (key) reasons.set(key, (reasons.get(key) ?? 0) + 1)
    }

    const booking = lead.booking
    if (!booking) continue

    const isActiveMoney = isBooked || (lead.status === 'Holding' && booking.quoteStatus === 'accepted')
    if (isActiveMoney) {
      const total = booking.total ?? booking.quoteAmount ?? 0
      const paid = booking.paid ?? 0
      bookedValue += total
      collected += paid
      if (total > paid) outstanding += total - paid
    }

    if (
      lead.status !== 'Cancelled' &&
      lead.status !== 'Lost' &&
      booking.quoteAmount !== null &&
      booking.dmcAmount !== null
    ) {
      marginTotal += booking.quoteAmount - booking.dmcAmount
      marginBase += booking.quoteAmount
      marginCount += 1
    }
  }

  const totalLeads = leads.length
  const conversionRate = totalLeads > 0 ? Math.round((bookedCount / totalLeads) * 100) : null
  const marginPercent = marginBase > 0 ? Math.round((marginTotal / marginBase) * 100) : null
  const topReasons = [...reasons.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason))
    .slice(0, 5)

  return {
    bookedCount,
    bookedValue,
    collected,
    outstanding,
    marginTotal,
    marginPercent,
    marginCount,
    totalLeads,
    conversionRate,
    lostCount,
    cancelledCount,
    topReasons,
  }
}
