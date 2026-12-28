export type PolicyId = 'privacy' | 'terms' | 'cancellation'

export const POLICY_UPDATED = '28 December 2026'

export const POLICIES: readonly { id: PolicyId; path: string; title: string; summary: string }[] = [
  { id: 'privacy', path: '/privacy', title: 'Privacy policy', summary: 'What JourneyCook collects when you plan a trip, why, who sees it, and how to have it corrected or removed.' },
  { id: 'terms', path: '/terms', title: 'Terms of booking', summary: 'How quotes, bookings, payments and changes work when you travel with JourneyCook.' },
  { id: 'cancellation', path: '/cancellation', title: 'Cancellation and refunds', summary: 'What you pay if a JourneyCook trip is cancelled, by days before departure, and how refunds are sent.' },
]

export const CANCELLATION_STEPS: readonly { when: string; charge: string }[] = [
  { when: '45 days or more', charge: '10%' },
  { when: '30 to 44 days', charge: '25%' },
  { when: '15 to 29 days', charge: '50%' },
  { when: '7 to 14 days', charge: '75%' },
  { when: 'Less than 7 days', charge: '100%' },
]
