/** The signed-in traveler's trips, enquiries, approvals, and self-service profile updates. */

import { loadBilling, toBilledTrip } from '../../../shared/billing'
import { LEAD_SELECT, type LeadRow } from '../../../shared/crm'
import { json, select, selectAll, service, type Env, type Service } from '../../../shared/db'
import { readEnv } from '../../../shared/deskGate'
import { recordEvent, type EventKind } from '../../../shared/events'
import { applyTravelerAction } from '../../../shared/itinerary'
import { appendMessage, applyProfile, isUuid, normalizeEmail, readJourney, travelerCanSee } from '../../../shared/journey'
import { changeJourney, LIVE } from '../../../shared/journeyStore'
import { emailDesk } from '../../../shared/notify'
import { accountTravelers, choosePartyFromAccount, loadTravelerAccount, toTravelerEnquiry } from '../../../shared/travelerAccount'
import { readTravelerSession } from '../../../shared/travelerGate'

const NOT_YOURS = 'That trip is not on this sign-in.'

async function opened(context: { request: Request; env: Env }): Promise<{ email: string; db: Service } | Response> {
  const email = await readTravelerSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to see your trips.' }, 401)
  const db = service(context.env)
  return db ? { email, db } : json({ error: 'Your trips are not available yet.' }, 503)
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const session = await opened(context)
  if (session instanceof Response) return session
  const { email, db } = session
  try {
    const [journeyRows, ownRows] = await Promise.all([
      selectAll<LeadRow>(db, 'leads', { ...LIVE, 'additional_data->journey': 'not.is.null', select: LEAD_SELECT, order: 'created_at.desc' }),
      select<LeadRow>(db, 'leads', { ...LIVE, email: `ilike.${escapeLike(email)}`, select: LEAD_SELECT, order: 'created_at.desc', limit: '100' }),
    ])
    const mine = journeyRows.filter((row) => {
      const journey = readJourney(row.additional_data)
      return journey.trip && travelerCanSee(email, row.email, journey)
    })
    const billing = await loadBilling(context.env, db, mine.map((row) => row.id))
    return json({
      email,
      trips: mine.map((row) => toBilledTrip(row, email, billing)),
      enquiries: ownRows.filter((row) => normalizeEmail(row.email) === normalizeEmail(email)).map(toTravelerEnquiry),
    })
  } catch {
    return json({ error: 'Your trips could not be loaded.' }, 502)
  }
}

type After = {
  event?: { kind: EventKind; detail: string | null }
  mail?: { subject: string; lines: string[] }
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const session = await opened(context)
  if (session instanceof Response) return session
  const { email, db } = session
  let body: { id?: unknown; action?: unknown; note?: unknown; phone?: unknown; meal?: unknown; text?: unknown; travelers?: unknown; lead?: unknown }
  try {
    body = (await context.request.json()) as typeof body
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  const action = typeof body.action === 'string' ? body.action : ''
  const note = typeof body.note === 'string' ? body.note : ''
  if (!isUuid(id)) return json({ error: 'A trip id is required.' }, 400)
  // A customer acting on a trip brings it back from the archive.
  const extra = { archived_at: null, archived_by: null }

  try {
    const account = action === 'set_travelers' ? await loadTravelerAccount(context.env, email) : null
    const saved = await changeJourney<After>(db, id, NOT_YOURS, (current, journey) => {
      const trip = journey.trip
      if (!trip || !travelerCanSee(email, current.email, journey)) return { error: NOT_YOURS, status: 404 }
      const now = new Date().toISOString()

      if (action === 'update_profile') {
        const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) || null : null
        const meal = typeof body.meal === 'string' ? body.meal.trim().slice(0, 80) || null : null
        return { journey: applyProfile(journey, email, phone, meal), note: 'Traveler updated phone or meal preference', extra }
      }

      if (action === 'set_travelers' && account) {
        if (trip.end && trip.end < now.slice(0, 10)) return { error: 'This trip is over, so its travelers can no longer change.' }
        const refs = Array.isArray(body.travelers) ? body.travelers.filter((item): item is string => typeof item === 'string') : []
        const lead = typeof body.lead === 'string' ? body.lead : ''
        const chosen = choosePartyFromAccount(journey, accountTravelers({ email, profile: account.profile, companions: account.companions }), refs, lead)
        if ('error' in chosen) return { error: chosen.error }
        const names = chosen.journey.party.map((member) => `${member.name}${member.role === 'organizer' ? ' (lead)' : ''}`)
        return {
          journey: chosen.journey,
          note: `Traveler set who is travelling: ${names.join(', ').slice(0, 160)}`,
          extra,
          event: { kind: 'travelers', detail: names.join(', ') },
          mail: {
            subject: `Travelers updated: ${trip.title}`,
            lines: [`${email} updated who is travelling on ${trip.title}:`, '', ...names.map((name) => `• ${name}`)],
          },
        }
      }

      if (action === 'send_message') {
        const senderName = `${current.first_name ?? ''} ${current.last_name ?? ''}`.trim() || email
        const added = appendMessage(journey, { sender: 'traveler', senderName, text: typeof body.text === 'string' ? body.text : '', now })
        if ('error' in added) return { error: added.error }
        return {
          journey: added.journey,
          note: `Traveler message: ${added.message.text.slice(0, 140)}`,
          extra,
          event: { kind: 'message', detail: added.message.text },
          mail: {
            subject: `Trip message: ${trip.title} — ${senderName}`,
            lines: [`${senderName} (${email}) sent a message on ${trip.title}.`, '', added.message.text],
          },
        }
      }

      const result = applyTravelerAction(journey, action, note, now)
      if ('error' in result) return { error: result.error }
      const kinds: Record<string, EventKind> = { approve: 'plan_approved', request_changes: 'plan_changes', accept_quote: 'quote_accepted', decline_quote: 'quote_declined' }
      const kind = kinds[action]
      return { journey: result.journey, note: result.note, extra, event: kind ? { kind, detail: note.trim() || null } : undefined }
    })
    if (saved instanceof Response) return saved
    const { event, mail } = saved.change
    if (event) context.waitUntil(recordEvent(db, { leadId: id, ...event, actor: email }))
    if (mail) context.waitUntil(emailDesk(context.env, mail).catch(() => undefined))
    return json({ trip: toBilledTrip(saved.row, email, await loadBilling(context.env, db, [id])) })
  } catch {
    return json({ error: 'That update did not save.' }, 502)
  }
}

function escapeLike(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
}
