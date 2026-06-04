export type PlanningType =
  | 'Corporate Events & Conferences'
  | 'Private Luxury Travel'
  | 'Company Offsite'
  | 'Leadership Retreat'

export type ArchitectureType =
  | 'Corporate Events & Conferences'
  | 'Private Luxury Travel'
  | 'Company Offsite'
  | 'Small Group Trips'

export interface KPIData {
  value: string
  label: string
  accent?: 'bronze' | 'emerald'
}

export interface PillarCard {
  id: string
  title: string
  idealFor: string
  items: string[]
  description: string
  cta: string
  image: string
}

export type ComparisonIcon =
  | 'coordination'
  | 'timeline'
  | 'pricing'
  | 'accountability'
  | 'support'
  | 'itinerary'

export interface ComparisonRow {
  topic: string
  icon: ComparisonIcon
  traditional: string
  traditionalDetail: string
  journeycook: string
  journeycookDetail: string
}

export interface ProcessStep {
  number: string
  title: string
  description: string
}

export interface FAQItem {
  question: string
  answer: string
}

export interface NavLink {
  label: string
  href: string
}

export interface FooterColumn {
  title: string
  links: string[]
}

export interface IntakeFormData {
  architecture: ArchitectureType | null
  destination: string
  peopleCount: string
  primaryObjective: string
  complianceRequirements: string
  budget: string
  destinationPreference: string
  travelPartySize: string
  accommodationTier: string
  luxuryRequirements: string
  firstName: string
  lastName: string
  company: string
  designation: string
  email: string
  phone: string
  message: string
  whatsappSame: boolean
}

export interface HeroIntakeData {
  planningType: PlanningType
  guestCount: string
}
