/**
 * Opens a trip on an enquiry and assigns it to a contact.
 * The contact is someone who already left a name, a phone number, and an email.
 */

import { CLIENT_ID, LEAD_SELECT, type LeadRow, readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { insert, json, NOT_READY, service, UNREACHABLE, type Env } from '../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import {
  applyStartDate,
  proposeItinerary,
  publishQuote,
  reviseItinerary,
  reviseQuote,
  saveDays,
  saveParty,
  savePayments,
  saveQuote,
  updateTripDetails,
  type ActivityDraft,
  type DayDraft,
  type QuoteDraft,
} from '../../../shared/itinerary'
import {
  appendMessage,
  isUuid,
  openJourney,
  readJourney,
  withJourney,
  type Journey,
  type JourneyPayment,
  type PartyMember,
  type PaymentMode,
} from '../../../shared/journey'
import { byline, conflict, contactRows, findLead, isAdmin, maySeeContact, refuseOthers, saveJourney, tripPayload } from '../../../shared/journeyStore'
import { findTravelerAccount } from '../../../shared/travelerAccount'
import { mailTraveler } from '../../../shared/travelerMail'

function isRealContact(rows: LeadRow[]): LeadRow | null {
  return (
    rows.find((row) => {
      const name = `${row.first_name ?? ''} ${row.last_name ?? ''}`.trim()
      return Boolean(name && row.phone?.trim())
    }) ?? null
  )
}

type OpenBody = {
  id?: unknown
  contactEmail?: unknown
  title?: unknown
  destination?: unknown
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)

  let body: OpenBody
  try {
    body = (await context.request.json()) as OpenBody
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const rawId = typeof body.id === 'string' ? body.id.trim() : ''
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : ''
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const destination = typeof body.destination === 'string' ? body.destination.trim() : ''
  if (rawId && !isUuid(rawId)) return json({ error: 'A lead id is required.' }, 400)
  if (!contactEmail.includes('@')) return json({ error: 'Assign a contact before opening a trip.' }, 400)

  try {
    const [matches, portalAccount, allowed] = await Promise.all([
      contactRows(db, contactEmail),
      findTravelerAccount(context.env, contactEmail).catch(() => null),
      maySeeContact(db, contactEmail, actor),
    ])
    if (!allowed) return json({ error: 'Someone else on the team looks after this customer. Ask an admin to assign them to you.', code: 'not_yours' }, 403)
    const contactRow = isRealContact(matches)
    if (!contactRow && !portalAccount) {
      return json({ error: 'That contact needs a portal account, or a name, phone number, and email.' }, 400)
    }

    const now = new Date().toISOString()

    // Repeat trip or direct trip for a registered portal traveler when no unused lead id is provided.
    if (!rawId) {
      const fallbackParts = (portalAccount?.name ?? '').trim().split(/\s+/).filter(Boolean)
      const firstName = contactRow?.first_name ?? (fallbackParts[0] || contactEmail.split('@')[0] || 'Traveler')
      const lastName = contactRow?.last_name ?? fallbackParts.slice(1).join(' ')
      const phone = contactRow?.phone ?? (portalAccount?.phone || null)
      const name = `${firstName} ${lastName}`.trim() || contactEmail
      const opened = openJourney(
        readJourney(null),
        {
          contactEmail,
          title: title || `${name}'s trip`,
          destination: destination || null,
          name,
          phone,
          days: [],
        },
        now,
      )
      if (!opened?.trip) return json({ error: 'Assign a contact before opening a trip.' }, 400)
      const desk = readDesk(null)
      desk.openedAt = now
      desk.owner = actor.person.name || actor.person.email
      desk.ownerEmail = actor.person.email
      desk.touches = [
        {
          at: now,
          status: 'Contacted',
          followUpOn: null,
          priority: 'routine',
          owner: desk.owner,
          ...byline(actor),
          note: contactRow ? `Repeat trip created for ${contactEmail}` : `Trip created for portal user ${contactEmail}`,
        },
      ]
      const extra = withDesk(
        withJourney({ form_version: contactRow ? 'crm_repeat_trip_v1' : 'crm_portal_trip_v1', destination: destination || null }, opened),
        desk,
      )
      const [row] = await insert<LeadRow>(
        db,
        'leads',
        {
          client_id: CLIENT_ID,
          source: contactRow ? 'crm_repeat_trip' : 'crm_portal_trip',
          status: 'Contacted',
          first_name: firstName,
          last_name: lastName,
          email: contactEmail,
          phone,
          whatsapp_same: contactRow?.whatsapp_same === true,
          company: contactRow?.company ?? null,
          company_name: contactRow?.company_name ?? contactRow?.company ?? null,
          service_need: contactRow ? 'Repeat trip' : 'Portal trip',
          additional_data: extra,
          created_at: now,
          updated_at: now,
        },
        { select: LEAD_SELECT },
      )
      if (!row) return json({ error: 'The trip did not save.' }, 502)
      return json({ lead: shapeLead(row, { finance: isAdmin(actor) }) }, 201)
    }

    const current = await findLead(db, rawId)
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused
    if (readJourney(current.additional_data).trip) return json({ error: 'This enquiry already has a trip.' }, 409)

    const name = `${current.first_name ?? ''} ${current.last_name ?? ''}`.trim() || contactEmail
    const opened = openJourney(
      readJourney(current.additional_data),
      {
        contactEmail,
        title: title || 'Trip',
        destination: destination || null,
        name,
        phone: current.phone,
        days: [],
      },
      now,
    )
    if (!opened?.trip) return json({ error: 'Assign a contact before opening a trip.' }, 400)

    const saved = await saveJourney(db, current, opened, `Trip assigned to ${contactEmail}`, {}, actor)
    if (!saved) return conflict()
    return json({ lead: shapeLead(saved.row, { finance: isAdmin(actor) }) })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)
  const id = new URL(context.request.url).searchParams.get('id')?.trim() ?? ''
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)
  try {
    const current = await findLead(db, id)
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused
    const journey = readJourney(current.additional_data)
    if (!journey.trip) return json({ error: 'This enquiry does not have a trip yet.' }, 404)
    return json(tripPayload(current, journey, actor))
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)

  let body: Record<string, unknown>
  try {
    body = (await context.request.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const action = typeof body.action === 'string' ? body.action : ''
  const expectedUpdatedAt =
    typeof body.expectedUpdatedAt === 'string' && body.expectedUpdatedAt.trim() ? body.expectedUpdatedAt.trim() : null
  if (!isUuid(id)) return json({ error: 'A lead id is required.' }, 400)

  try {
    const current = await findLead(db, id)
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused
    if (expectedUpdatedAt && current.updated_at !== expectedUpdatedAt) {
      return conflict()
    }
    const journey = readJourney(current.additional_data)
    if (!journey.trip) return json({ error: 'This enquiry does not have a trip yet.' }, 404)

    if (action === 'save_payments' && !isAdmin(actor)) return json({ error: 'Only an admin can change payments.' }, 403)

    const now = new Date().toISOString()
    const result = applyDeskAction(journey, action, body, now, actor.name || actor.email)
    if ('error' in result) return json({ error: result.error }, 400)
    const saved = await saveJourney(db, current, result.journey, result.note, {}, actor)
    if (!saved) return conflict()
    let mailSent: boolean | undefined
    let mailError: string | undefined
    if (result.mail) {
      const email = saved.journey.trip?.contactEmail ?? ''
      const sent = await mailTraveler(context.env, context.request, email, result.mail.subject, result.mail.lines)
      mailSent = sent.ok
      mailError = sent.error
    }
    return json({ ...tripPayload(saved.row, saved.journey, actor), mailSent, mailError })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}

function applyDeskAction(
  journey: Journey,
  action: string,
  body: Record<string, unknown>,
  now: string,
  actorName: string,
): { journey: Journey; note: string; mail?: { subject: string; lines: string[] } } | { error: string } {
  if (action === 'save_days' || action === 'propose') {
    const days = readDays(body.days)
    if (!days) return { error: 'The days could not be read.' }
    const saved = saveDays(journey, days)
    if ('error' in saved) return saved
    if (action === 'save_days') {
      return { journey: saved.journey, note: journey.plan.status === 'proposed' ? 'Itinerary updated while with the traveler' : 'Itinerary saved' }
    }
    const proposed = proposeItinerary(saved.journey, now)
    if ('error' in proposed) return proposed
    const title = proposed.journey.trip?.title || 'your trip'
    return {
      journey: proposed.journey,
      note: 'Itinerary sent to the traveler',
      mail: {
        subject: `Your itinerary is ready — ${title}`,
        lines: [`Your itinerary for ${title} is ready to read.`, 'The link works for 30 minutes. You can ask for another from Your trips.'],
      },
    }
  }
  if (action === 'save_quote' || action === 'publish_quote') {
    const draft = readQuoteDraft(body.quote)
    if (!draft) return { error: 'The quote could not be read.' }
    const saved = saveQuote(journey, draft)
    if ('error' in saved) return saved
    if (action === 'save_quote') return { journey: saved.journey, note: 'Quote saved' }
    const published = publishQuote(saved.journey)
    if ('error' in published) return published
    const title = published.journey.trip?.title || 'your trip'
    return {
      journey: published.journey,
      note: 'Quote published to the traveler',
      mail: {
        subject: `Your quote is ready — ${title}`,
        lines: [`Your quote for ${title} is ready to read.`, 'The link works for 30 minutes. You can ask for another from Your trips.'],
      },
    }
  }
  if (action === 'set_start') {
    const start = typeof body.start === 'string' ? body.start : ''
    const dated = applyStartDate(journey, start)
    if ('error' in dated) return dated
    return { journey: dated.journey, note: `Itinerary dated from ${start}` }
  }
  if (action === 'revise_plan') {
    const revised = reviseItinerary(journey)
    if ('error' in revised) return revised
    return { journey: revised.journey, note: 'Itinerary reopened for revision' }
  }
  if (action === 'revise_quote') {
    const revised = reviseQuote(journey)
    if ('error' in revised) return revised
    return { journey: revised.journey, note: 'Quote reopened for revision' }
  }
  if (action === 'update_trip') {
    const updated = updateTripDetails(journey, {
      status: typeof body.status === 'string' ? body.status : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
      destination: body.destination === null ? null : typeof body.destination === 'string' ? body.destination : undefined,
      brochure: body.brochure,
    })
    if ('error' in updated) return updated
    return { journey: updated.journey, note: body.brochure === undefined ? 'Trip details updated' : 'Itinerary design updated' }
  }
  if (action === 'save_party') {
    const members = readParty(body.party)
    if (!members) return { error: 'Travelers could not be read.' }
    const saved = saveParty(journey, members)
    if ('error' in saved) return saved
    return { journey: saved.journey, note: 'Travelers saved' }
  }
  if (action === 'save_payments') {
    const payments = readPayments(body.payments)
    if (!payments) return { error: 'Payments could not be read.' }
    const total = asMoney(body.total)
    const paid = asMoney(body.paid)
    const listed = keepToLinks(journey, payments, paid)
    if ('error' in listed) return listed
    const saved = savePayments(journey, { total, ...listed })
    if ('error' in saved) return saved
    return { journey: saved.journey, note: 'Payments updated' }
  }
  if (action === 'send_message') {
    const text = typeof body.text === 'string' ? body.text : ''
    const added = appendMessage(journey, { sender: 'desk', senderName: actorName, text, now })
    if ('error' in added) return added
    const title = added.journey.trip?.title || 'your trip'
    return {
      journey: added.journey,
      note: `Message sent: ${added.message.text.slice(0, 140)}`,
      mail: {
        subject: `New message on ${title}`,
        lines: [`${actorName.includes('@') ? 'Your advisor' : actorName} from JourneyCook sent a message on ${title}:`, '', added.message.text],
      },
    }
  }
  return { error: 'That action is not available.' }
}

function readDays(value: unknown): DayDraft[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : undefined,
      title: typeof raw.title === 'string' ? raw.title : '',
      activities: Array.isArray(raw.activities) ? raw.activities.map(readActivityDraft) : [],
      photo: typeof raw.photo === 'string' ? raw.photo : null,
      intro: typeof raw.intro === 'string' ? raw.intro : '',
      stay: typeof raw.stay === 'string' ? raw.stay : '',
      meals: typeof raw.meals === 'string' ? raw.meals : '',
      tip: typeof raw.tip === 'string' ? raw.tip : '',
    }
  })
}

function readActivityDraft(value: unknown): ActivityDraft {
  const raw = recordOf(value)
  return {
    id: typeof raw.id === 'string' ? raw.id : undefined,
    time: typeof raw.time === 'string' ? raw.time : null,
    title: typeof raw.title === 'string' ? raw.title : '',
    note: typeof raw.note === 'string' ? raw.note : '',
  }
}

function readQuoteDraft(value: unknown): QuoteDraft | null {
  const raw = recordOf(value)
  if (!Object.keys(raw).length) return null
  return {
    title: typeof raw.title === 'string' ? raw.title : '',
    summary: typeof raw.summary === 'string' ? raw.summary : '',
    includes: typeof raw.includes === 'string' ? raw.includes : '',
    amount: asMoney(raw.amount),
    validUntil: typeof raw.validUntil === 'string' ? raw.validUntil : null,
    dmcName: typeof raw.dmcName === 'string' ? raw.dmcName : null,
    dmcAmount: asMoney(raw.dmcAmount),
    dmcNote: typeof raw.dmcNote === 'string' ? raw.dmcNote : null,
  }
}

function readParty(value: unknown): PartyMember[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : '',
      name: typeof raw.name === 'string' ? raw.name : '',
      email: typeof raw.email === 'string' ? raw.email : null,
      phone: typeof raw.phone === 'string' ? raw.phone : null,
      role: raw.role === 'organizer' ? 'organizer' : 'traveler',
      meal: typeof raw.meal === 'string' ? raw.meal : null,
      room: typeof raw.room === 'string' ? raw.room : null,
      ref: typeof raw.ref === 'string' ? raw.ref : null,
    }
  })
}

function readPayments(value: unknown): JourneyPayment[] | null {
  if (!Array.isArray(value)) return null
  return value.map((item) => {
    const raw = recordOf(item)
    return {
      id: typeof raw.id === 'string' ? raw.id : '',
      date: typeof raw.date === 'string' ? raw.date : '',
      amount: asMoney(raw.amount) ?? 0,
      mode: (typeof raw.mode === 'string' ? raw.mode : 'other') as PaymentMode,
      note: typeof raw.note === 'string' ? raw.note : null,
      refund: raw.refund === true,
      invoiceId: typeof raw.invoiceId === 'string' ? raw.invoiceId : null,
      linkId: null,
    }
  })
}

/** Money received only comes in through a payment link, so this form can correct what is listed but not add to it. */
function keepToLinks(journey: Journey, payments: JourneyPayment[], paid: number | null): { payments: JourneyPayment[]; paid: number | null } | { error: string } {
  const before = new Map(journey.payments.map((item) => [item.id, item]))
  if (payments.some((item) => !item.refund && before.get(item.id)?.refund !== false)) return { error: 'Make a payment link first, then record the money on it.' }
  const typed = journey.payments.length > 0 ? 0 : (journey.trip?.paid ?? 0)
  if (payments.length === 0 && paid !== null && paid > typed && journey.payments.length === 0) return { error: 'Make a payment link first, then record the money on it.' }
  return {
    payments: payments.map((item) => ({ ...item, linkId: item.refund ? null : (before.get(item.id)?.linkId ?? null) })),
    // With the last payment removed, nothing has been received.
    paid: journey.payments.length > 0 && payments.length === 0 ? null : paid,
  }
}

function asMoney(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return Math.round(value)
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}
