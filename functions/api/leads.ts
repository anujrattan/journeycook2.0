/**
 * POST /api/leads — saves a website enquiry, then emails the desk.
 *
 * Only what the forms ask for is kept. Trip, quote and team fields can never be set from here.
 *
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   save the enquiry
 *   RESEND_API_KEY                            emails the desk
 *   LEAD_NOTIFY_EMAIL, LEAD_FROM_EMAIL        optional, see shared/notify.ts
 */

import { CLIENT_ID, LEAD_TYPES, isLeadType, readOrigin } from '../../shared/crm'
import { insert, json, readBody, service, type Env } from '../../shared/db'
import { fromSite, tooMany, withinLimits } from '../../shared/limits'
import { clipText, emailDesk, type DeskNote } from '../../shared/notify'

const DETAILS = [
  'form_version', 'package_slug', 'package_title', 'offer_id', 'offer_title', 'travelers', 'preferred_month', 'group_type', 'group_size',
  'budget_per_head', 'destination', 'architecture', 'travel_profile', 'purpose_of_travel', 'budget', 'designation', 'hero_planning_type',
  'hero_guest_count', 'hero_captured_at', 'travel_party_size', 'stay_preference', 'people_count', 'compliance_requirements',
] as const

const SOURCES = ['journeycook_travel_portal', 'journeycook_lead_capture_form']
/** Nobody fills in the form faster than this. */
const FASTEST_MS = 1500

function readDetails(value: unknown): Record<string, unknown> {
  const from = value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
  const kept: Record<string, unknown> = {}
  for (const key of DETAILS) {
    const item = from[key]
    if (typeof item === 'string') kept[key] = item.trim().slice(0, 300) || null
    else if (typeof item === 'number' && Number.isFinite(item)) kept[key] = item
  }
  if (isLeadType(from.lead_type)) kept.lead_type = from.lead_type
  const origin = readOrigin(from.origin)
  if (origin) kept.origin = origin
  return kept
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  if (!fromSite(context.request)) return json({ error: 'Please send your enquiry from our website.' }, 403)
  const db = service(context.env)
  if (!db) return json({ error: 'Enquiries are not set up on the server yet. Please message us on WhatsApp.' }, 503)

  const body = await readBody(context.request)
  if (!body) return json({ error: 'Your enquiry did not arrive. Please try again.' }, 400)

  // People never see this field. Scripts fill in everything, so they get a polite answer and nothing is saved.
  if (typeof body.website === 'string' && body.website.trim()) return json({ success: true })
  if (typeof body.elapsed === 'number' && body.elapsed < FASTEST_MS) return json({ error: 'That was very quick. Please check your details and send again.' }, 400)

  const firstName = clipText(body.firstName, 80)
  const lastName = clipText(body.lastName, 80)
  const email = clipText(body.email, 180).toLowerCase()
  const phone = clipText(body.phone, 40)
  if (!firstName) return json({ error: 'Add your first name.' }, 400)
  if (!lastName) return json({ error: 'Add your last name.' }, 400)
  if (!email && !phone) return json({ error: 'Add a phone number or an email, so we can reply.' }, 400)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'That email address does not look right.' }, 400)
  if (phone && phone.replace(/\D/g, '').length < 7) return json({ error: 'That phone number looks too short.' }, 400)

  const hour = 3600
  const allowed = await withinLimits(context.env, context.request, [
    { name: 'lead-ip', max: 12, seconds: hour },
    { name: 'lead-person', max: 5, seconds: hour, by: email || phone.replace(/\D/g, '') },
  ])
  if (!allowed) return tooMany()

  const details = readDetails(body.additional_data)
  const company = clipText(body.company, 120) || null
  const source = typeof body.source === 'string' && SOURCES.includes(body.source) ? body.source : 'website'
  try {
    await insert(
      db,
      'leads',
      {
        client_id: CLIENT_ID,
        status: 'New',
        source,
        first_name: firstName,
        last_name: lastName,
        email: email || null,
        phone: phone || null,
        message: clipText(body.message, 4000) || null,
        service_need: clipText(body.service_need, 120) || 'General Inquiry',
        whatsapp_same: Boolean(phone) && body.whatsapp_same !== false,
        company,
        company_name: company,
        additional_data: details,
      },
      {},
      'return=minimal',
    )
  } catch {
    return json({ error: 'Your enquiry could not be saved. Please try again, or message us on WhatsApp.' }, 502)
  }
  context.waitUntil(emailDesk(context.env, enquiryNote({ name: `${firstName} ${lastName}`, email, phone, company, body, details })))
  return json({ success: true })
}

function enquiryNote(input: {
  name: string
  email: string
  phone: string
  company: string | null
  body: Record<string, unknown>
  details: Record<string, unknown>
}): DeskNote {
  const field = (key: string) => clipText(input.details[key], 200)
  const place = field('destination') || field('package_title') || 'a holiday'
  const origin = readOrigin(input.details.origin)
  const lines = [
    'A form was submitted on the site.',
    '',
    `Name: ${input.name}`,
    `Email: ${input.email || '—'}`,
    `Phone: ${input.phone || '—'}`,
    `Ask: ${clipText(input.body.service_need, 80) || '—'}`,
    `Place: ${field('destination') || '—'}`,
    `Trip: ${field('package_title') || '—'}`,
    `When: ${field('preferred_month') || '—'}`,
    `Travellers: ${field('travelers') || field('group_size') || '—'}`,
    `Type: ${LEAD_TYPES.find((type) => type.id === input.details.lead_type)?.label ?? '—'}`,
    `Group: ${field('group_type') || '—'}`,
    `Company: ${input.company || '—'}`,
    `Found us through: ${[origin?.source, origin?.campaign].filter(Boolean).join(', ') || '—'}`,
    `Note: ${clipText(input.body.message, 500) || '—'}`,
  ]
  return { subject: `New enquiry: ${input.name} — ${place}`, lines }
}
