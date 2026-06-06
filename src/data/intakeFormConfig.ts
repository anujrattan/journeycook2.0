import type { ArchitectureType } from '../types'

export const corporateBudgetRanges = ['₹10L–25L', '₹25L–50L', '₹50L–1Cr', '₹1Cr+']

export const personalBudgetRanges = [
  'Under ₹2L',
  '₹2L–5L',
  '₹5L–10L',
  '₹10L–25L',
  '₹25L+',
]

export type IntakeTravelProfile = 'corporate_mice' | 'corporate' | 'personal' | 'group'

export function getTravelProfile(architecture: ArchitectureType | null): IntakeTravelProfile | null {
  if (!architecture) return null
  switch (architecture) {
    case 'Corporate Events & Conferences':
      return 'corporate_mice'
    case 'Company Offsite':
      return 'corporate'
    case 'Private Luxury Travel':
      return 'personal'
    case 'Small Group Trips':
      return 'group'
    default:
      return null
  }
}

export function getBudgetRanges(profile: IntakeTravelProfile | null): string[] {
  if (profile === 'corporate_mice' || profile === 'corporate') {
    return corporateBudgetRanges
  }
  return personalBudgetRanges
}

export function showsCompliance(profile: IntakeTravelProfile | null): boolean {
  return profile === 'corporate_mice'
}

export function showsCorporateContact(profile: IntakeTravelProfile | null): boolean {
  return profile === 'corporate_mice' || profile === 'corporate'
}

/** Short hint shown on step 1 cards */
export const architectureHints: Record<ArchitectureType, string> = {
  'Corporate Events & Conferences':
    'Conferences, incentives, large corporate programs',
  'Private Luxury Travel': 'Personal, family, or private holidays',
  'Company Offsite': 'Team offsites and leadership meetings',
  'Small Group Trips': 'Friends, family, or small group getaways',
}
