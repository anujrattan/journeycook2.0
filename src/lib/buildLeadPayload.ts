import { getTravelProfile, showsCompliance, showsCorporateContact } from '../data/intakeFormConfig'
import type { IntakeFormData } from '../types'
import type { LeadPayload } from '../types/lead'
import { readHeroIntake } from './heroIntake'

const SOURCE = 'journeycook_lead_capture_form'
const CLIENT_ID = 'journeycook'
const SERVICE_NEED = 'Request for Quote'

export function buildLeadPayload(formData: IntakeFormData): LeadPayload {
  const hero = readHeroIntake()
  const profile = getTravelProfile(formData.architecture)
  const isPersonal = profile === 'personal'
  const company =
    showsCorporateContact(profile) ? formData.company.trim() || null : null

  const additional_data: Record<string, unknown> = {
    architecture: formData.architecture,
    travel_profile: profile,
    purpose_of_travel: formData.primaryObjective || null,
    budget: formData.budget || null,
    form_version: 'journeycook_v2',
  }

  if (showsCorporateContact(profile)) {
    additional_data.designation = formData.designation || null
  }

  if (hero) {
    additional_data.hero_planning_type = hero.planningType
    additional_data.hero_guest_count = hero.guestCount || null
    additional_data.hero_captured_at = hero.capturedAt
  }

  if (isPersonal) {
    additional_data.destination = formData.destinationPreference || null
    additional_data.travel_party_size = formData.travelPartySize || null
    additional_data.stay_preference = formData.accommodationTier || null
  } else {
    additional_data.destination = formData.destination || null
    additional_data.people_count = formData.peopleCount || null
    if (showsCompliance(profile)) {
      additional_data.compliance_requirements = formData.complianceRequirements || null
    }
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
    company,
    company_name: company,
    notes: null,
    additional_data,
  }
}
