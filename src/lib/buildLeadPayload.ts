import type { IntakeFormData } from '../types'
import type { LeadPayload } from '../types/lead'
import { readHeroIntake } from './heroIntake'

const SOURCE = 'journeycook_lead_capture_form'
const CLIENT_ID = 'journeycook'
const SERVICE_NEED = 'Request for Quote'

function tripType(architecture: IntakeFormData['architecture']): 'enterprise' | 'luxury' | null {
  if (!architecture) return null
  if (architecture === 'Private Luxury Travel') return 'luxury'
  return 'enterprise'
}

export function buildLeadPayload(formData: IntakeFormData): LeadPayload {
  const hero = readHeroIntake()
  const isLuxury = formData.architecture === 'Private Luxury Travel'

  const additional_data: Record<string, unknown> = {
    designation: formData.designation || null,
    architecture: formData.architecture,
    trip_type: tripType(formData.architecture),
    budget: formData.budget || null,
    form_version: 'journeycook_v1',
  }

  if (hero) {
    additional_data.hero_planning_type = hero.planningType
    additional_data.hero_guest_count = hero.guestCount || null
    additional_data.hero_captured_at = hero.capturedAt
  }

  if (isLuxury) {
    additional_data.destination_preference = formData.destinationPreference || null
    additional_data.travel_party_size = formData.travelPartySize || null
    additional_data.accommodation_tier = formData.accommodationTier || null
    additional_data.luxury_requirements = formData.luxuryRequirements || null
  } else {
    additional_data.destination = formData.destination || null
    additional_data.people_count = formData.peopleCount || null
    additional_data.primary_objective = formData.primaryObjective || null
    additional_data.compliance_requirements = formData.complianceRequirements || null
  }

  return {
    firstName: formData.firstName.trim(),
    lastName: formData.lastName.trim(),
    email: formData.email.trim() || null,
    phone: formData.phone.trim() || null,
    message: formData.message.trim() || null,
    service_need: SERVICE_NEED,
    whatsapp_same: formData.whatsappSame,
    source: SOURCE,
    client_id: CLIENT_ID,
    company: formData.company.trim() || null,
    company_name: formData.company.trim() || null,
    notes: null,
    additional_data,
  }
}
