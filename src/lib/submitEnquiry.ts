import type { LeadPayload, LeadSubmitResult } from '../types/lead'
import { postLead } from './submitLead'

export type PortalEnquiry = {
  firstName: string
  lastName: string
  email: string
  phone: string
  whatsappSame: boolean
  packageSlug: string | null
  packageTitle: string | null
  /** The place they picked, with or without a ready-made trip. */
  destination: string | null
  /** The trip is one of our group departures. */
  groupTour: boolean
  offerId: string | null
  offerTitle: string | null
  travelers: string
  month: string
  note: string
  /** The hidden field. Empty for people. */
  website: string
}

export function submitEnquiry(input: PortalEnquiry): Promise<LeadSubmitResult> {
  const payload: LeadPayload = {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim() || null,
    phone: input.phone.trim() || null,
    message: input.note.trim() || null,
    service_need: 'Travel package enquiry',
    whatsapp_same: input.whatsappSame,
    source: 'journeycook_travel_portal',
    client_id: 'journeycook',
    company: null,
    company_name: null,
    notes: null,
    additional_data: {
      form_version: 'portal_v1',
      lead_type: input.groupTour ? 'tour' : 'individual',
      package_slug: input.packageSlug,
      package_title: input.packageTitle,
      destination: input.destination?.trim() || null,
      offer_id: input.offerId,
      offer_title: input.offerTitle,
      travelers: input.travelers,
      preferred_month: input.month || null,
    },
  }

  return postLead(payload, input.website)
}

export type GroupEnquiry = {
  kind: string
  organisation: string
  firstName: string
  lastName: string
  email: string
  phone: string
  destination: string
  month: string
  size: string
  budget: string
  note: string
  /** The hidden field. Empty for people. */
  website: string
}

export function submitGroupEnquiry(input: GroupEnquiry): Promise<LeadSubmitResult> {
  const organisation = input.organisation.trim() || null
  const payload: LeadPayload = {
    firstName: input.firstName.trim(),
    lastName: input.lastName.trim(),
    email: input.email.trim() || null,
    phone: input.phone.trim() || null,
    message: input.note.trim() || null,
    service_need: 'Group travel enquiry',
    whatsapp_same: true,
    source: 'journeycook_travel_portal',
    client_id: 'journeycook',
    company: organisation,
    company_name: organisation,
    notes: null,
    additional_data: {
      form_version: 'groups_v1',
      lead_type: 'group',
      group_type: input.kind,
      destination: input.destination.trim() || null,
      preferred_month: input.month || null,
      group_size: input.size || null,
      budget_per_head: input.budget || null,
    },
  }

  return postLead(payload, input.website)
}
