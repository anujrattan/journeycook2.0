/**
 * Cloudflare Pages Function — /api/crm
 * GET lists JourneyCook leads. PATCH updates desk status and tracking.
 *
 * The anon key cannot read public.leads (row security returns nothing).
 * Add this as a Secret on the Pages project, then redeploy:
 *
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * SUPABASE_URL is already required by /api/leads.
 * The key stays on the server. The desk page never sees it.
 */

import {
  CLIENT_ID,
  LEAD_SELECT,
  type DeskState,
  type LeadRow,
  type PriorityId,
  type TripBriefPatch,
  dateOrNull,
  isLeadType,
  isPriority,
  isStage,
  readDesk,
  shapeLead,
  withDesk,
  withTripBrief,
} from '../../shared/crm'
import { authorizeDesk, deskFailureResponse, listDeskAssignees } from '../../shared/deskAccount'
import { readEnv } from '../../shared/deskGate'
import { normalizeEmail } from '../../shared/journey'
import { byline, emailsOn, isAdmin, maySee, refuseOthers } from '../../shared/journeyStore'
import { DEFAULT_SETTINGS } from '../../shared/settings'
import { loadSettings } from '../../shared/settingsStore'
import { listTravelerAccounts } from '../../shared/travelerAccount'

type Env = Record<string, string | undefined>


function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

function config(env: Env): { url: string; key: string } | { missing: string[] } {
  const url = readEnv(env, 'SUPABASE_URL')
  const key = readEnv(env, 'SUPABASE_SERVICE_ROLE_KEY')
  const missing: string[] = []
  if (!url) missing.push('SUPABASE_URL')
  if (!key) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  if (missing.length > 0) return { missing }
  return { url: url!.replace(/\/$/, ''), key: key! }
}

function headers(key: string, extra?: Record<string, string>): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
    ...extra,
  }
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string; error?: string }
    return body.message || body.error || `Database error (${response.status})`
  } catch {
    return `Database error (${response.status})`
  }
}

const PAGE_SIZE = 500
const MAX_PAGES = 10

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const resolved = config(context.env)
  if ('missing' in resolved) {
    return json(
      {
        error: 'Enquiries are not set up on the server yet.',
        missing: resolved.missing,
      },
      503,
    )
  }

  try {
    const accountsPromise = listTravelerAccounts(context.env).catch(() => [])
    const settingsPromise = loadSettings(resolved).catch(() => DEFAULT_SETTINGS)
    const all: LeadRow[] = []
    let truncated = false
    for (let page = 0; page < MAX_PAGES; page++) {
      const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
      endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
      endpoint.searchParams.set('deleted_at', 'is.null')
      endpoint.searchParams.set('select', LEAD_SELECT)
      endpoint.searchParams.set('order', 'created_at.desc')
      endpoint.searchParams.set('limit', String(PAGE_SIZE))
      endpoint.searchParams.set('offset', String(page * PAGE_SIZE))

      const upstream = await fetch(endpoint, { headers: headers(resolved.key) })
      if (!upstream.ok) {
        return json({ error: await readError(upstream) }, 502)
      }
      const rows = (await upstream.json()) as LeadRow[]
      all.push(...rows)
      if (rows.length < PAGE_SIZE) break
      if (page === MAX_PAGES - 1) truncated = true
    }
    const accounts = await accountsPromise
    const access = { finance: isAdmin(actor) }
    const { desk: rules } = await settingsPromise
    const visible = all.filter((row) => maySee(row, actor))
    // A customer whose records all belong to colleagues stays with them, sign-in details included.
    const open = new Set(visible.flatMap(emailsOn))
    const taken = new Set(all.flatMap(emailsOn).filter((email) => !open.has(email)))
    return json({
      leads: visible.map((row) => shapeLead(row, access)),
      truncated,
      accounts: accounts.filter((account) => !taken.has(normalizeEmail(account.email))),
      rules,
    })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}

type CreateBody = {
  firstName?: unknown
  lastName?: unknown
  email?: unknown
  phone?: unknown
  whatsappSame?: unknown
  company?: unknown
  message?: unknown
  ask?: unknown
  notes?: unknown
  followUpOn?: unknown
  priority?: unknown
  owner?: unknown
  trip?: {
    title?: unknown
    destination?: unknown
    month?: unknown
    party?: unknown
    budget?: unknown
    offer?: unknown
    groupType?: unknown
    type?: unknown
    foundVia?: unknown
  }
}

function cleanOptionalText(value: unknown, max: number, label: string): { value: string | null } | { error: string } {
  if (value === null || value === undefined || value === '') return { value: null }
  if (typeof value !== 'string') return { error: `${label} must be text.` }
  const trimmed = value.trim()
  if (trimmed.length > max) return { error: `${label} is limited to ${max} characters.` }
  return { value: trimmed || null }
}

function cleanEmail(value: unknown): { value: string | null } | { error: string } {
  const cleaned = cleanOptionalText(value, 180, 'Email')
  if ('error' in cleaned) return cleaned
  if (cleaned.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned.value)) {
    return { error: 'Enter a valid email address.' }
  }
  return { value: cleaned.value ? cleaned.value.toLowerCase() : null }
}

function readBriefPatch(raw: unknown): { patch: TripBriefPatch } | { error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { patch: {} }
  const obj = raw as Record<string, unknown>
  const patch: TripBriefPatch = {}
  const fields: [Exclude<keyof TripBriefPatch, 'type'>, number, string][] = [
    ['title', 160, 'Trip title'],
    ['destination', 120, 'Destination'],
    ['month', 60, 'Travel month'],
    ['party', 60, 'Travelers'],
    ['budget', 80, 'Budget'],
    ['offer', 160, 'Offer'],
    ['groupType', 80, 'Group type'],
    ['foundVia', 80, 'How they found us'],
  ]
  for (const [key, max, label] of fields) {
    if (!(key in obj)) continue
    const cleaned = cleanOptionalText(obj[key], max, label)
    if ('error' in cleaned) return cleaned
    patch[key] = cleaned.value
  }
  if ('type' in obj) {
    if (!isLeadType(obj.type)) return { error: 'Choose individual, group or group tour.' }
    patch.type = obj.type
  }
  return { patch }
}

type Assignee = { owner: string | null; ownerEmail: string | null }

/** Only someone on the team can be given a record. A name nobody has would hide it from everyone. */
async function findAssignee(env: Env, owner: string | null): Promise<Assignee | Response> {
  if (!owner) return { owner: null, ownerEmail: null }
  const listed = await listDeskAssignees(env)
  if ('ok' in listed) return deskFailureResponse(listed)
  const needle = owner.toLowerCase()
  const person = listed.team.find((item) => item.email === needle) ?? listed.team.find((item) => item.name.toLowerCase() === needle)
  return person ? { owner: person.name, ownerEmail: person.email } : json({ error: `${owner} is not on the team. Choose someone from the list.` }, 400)
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const resolved = config(context.env)
  if ('missing' in resolved) {
    return json(
      {
        error: 'Enquiries are not set up on the server yet.',
        missing: resolved.missing,
      },
      503,
    )
  }

  let body: CreateBody
  try {
    body = (await context.request.json()) as CreateBody
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const first = cleanOptionalText(body.firstName, 80, 'First name')
  if ('error' in first) return json({ error: first.error }, 400)
  if (!first.value) return json({ error: 'Enter a first name.' }, 400)

  const last = cleanOptionalText(body.lastName, 80, 'Last name')
  if ('error' in last) return json({ error: last.error }, 400)

  const email = cleanEmail(body.email)
  if ('error' in email) return json({ error: email.error }, 400)

  const phone = cleanOptionalText(body.phone, 40, 'Phone')
  if ('error' in phone) return json({ error: phone.error }, 400)

  if (!email.value && !phone.value) {
    return json({ error: 'Add a phone number or an email address.' }, 400)
  }

  const company = cleanOptionalText(body.company, 120, 'Company')
  if ('error' in company) return json({ error: company.error }, 400)

  const message = cleanOptionalText(body.message, 4000, 'Customer note')
  if ('error' in message) return json({ error: message.error }, 400)

  const ask = cleanOptionalText(body.ask, 120, 'Asked for')
  if ('error' in ask) return json({ error: ask.error }, 400)

  const notes = cleanOptionalText(body.notes, 4000, 'Internal notes')
  if ('error' in notes) return json({ error: notes.error }, 400)

  let followUpOn: string | null = null
  if (body.followUpOn !== null && body.followUpOn !== undefined && body.followUpOn !== '') {
    if (typeof body.followUpOn !== 'string' || !dateOrNull(body.followUpOn)) {
      return json({ error: 'Follow-up must be a date.' }, 400)
    }
    followUpOn = body.followUpOn
  }

  let priority: PriorityId = 'routine'
  if (body.priority !== null && body.priority !== undefined && body.priority !== '') {
    if (typeof body.priority !== 'string' || !isPriority(body.priority)) {
      return json({ error: 'Priority must be routine, soon or urgent.' }, 400)
    }
    priority = body.priority
  }

  const ownerCleaned = cleanOptionalText(body.owner, 80, 'Assignee')
  if ('error' in ownerCleaned) return json({ error: ownerCleaned.error }, 400)

  const brief = readBriefPatch(body.trip)
  if ('error' in brief) return json({ error: brief.error }, 400)

  const assignee = await findAssignee(context.env, ownerCleaned.value)
  if (assignee instanceof Response) return assignee

  const now = new Date().toISOString()
  const creator = actor.name || actor.email
  const desk: DeskState = {
    followUpOn,
    priority,
    ...assignee,
    openedAt: now,
    outcomeReason: null,
    touches: [
      {
        at: now,
        status: 'New',
        followUpOn,
        priority,
        owner: assignee.owner,
        note: `Created by ${creator}`,
        ...byline(actor),
      },
    ],
  }

  const additional = withDesk(withTripBrief({ form_version: 'crm_desk_v1' }, brief.patch), desk)
  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('select', LEAD_SELECT)

  try {
    const insert = await fetch(endpoint, {
      method: 'POST',
      headers: headers(resolved.key, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        client_id: CLIENT_ID,
        source: 'crm_desk',
        status: 'New',
        first_name: first.value,
        last_name: last.value ?? '',
        email: email.value,
        phone: phone.value,
        whatsapp_same: Boolean(phone.value) && body.whatsappSame === true,
        company: company.value,
        company_name: company.value,
        service_need: ask.value ?? 'Manual enquiry',
        message: message.value,
        notes: notes.value,
        additional_data: additional,
        created_at: now,
        updated_at: now,
      }),
    })
    if (!insert.ok) return json({ error: await readError(insert) }, 502)
    const rows = (await insert.json()) as LeadRow[]
    const row = rows[0]
    if (!row) return json({ error: 'The enquiry could not be created.' }, 502)
    return json({ lead: shapeLead(row, { finance: isAdmin(actor) }) }, 201)
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}

type PatchBody = {
  id?: unknown
  status?: unknown
  notes?: unknown
  followUpOn?: unknown
  priority?: unknown
  owner?: unknown
  outcomeReason?: unknown
  expectedUpdatedAt?: unknown
  firstName?: unknown
  lastName?: unknown
  email?: unknown
  phone?: unknown
  whatsappSame?: unknown
  company?: unknown
  message?: unknown
  ask?: unknown
  trip?: unknown
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const resolved = config(context.env)
  if ('missing' in resolved) {
    return json(
      {
        error: 'Enquiries are not set up on the server yet.',
        missing: resolved.missing,
      },
      503,
    )
  }

  let body: PatchBody
  try {
    body = (await context.request.json()) as PatchBody
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return json({ error: 'A lead id is required.' }, 400)
  }

  const status = typeof body.status === 'string' ? body.status.trim() : ''
  if (!isStage(status)) {
    return json({ error: 'Choose a stage.' }, 400)
  }

  const notesCleaned = cleanOptionalText(body.notes, 4000, 'Notes')
  if ('error' in notesCleaned) return json({ error: notesCleaned.error }, 400)
  const notes = notesCleaned.value

  let followUpOn: string | null = null
  if (body.followUpOn !== null && body.followUpOn !== undefined && body.followUpOn !== '') {
    if (typeof body.followUpOn !== 'string' || !dateOrNull(body.followUpOn)) {
      return json({ error: 'Follow-up must be a date.' }, 400)
    }
    followUpOn = body.followUpOn
  }

  let priority: PriorityId = 'routine'
  if (body.priority !== null && body.priority !== undefined && body.priority !== '') {
    if (typeof body.priority !== 'string' || !isPriority(body.priority)) {
      return json({ error: 'Priority must be routine, soon or urgent.' }, 400)
    }
    priority = body.priority
  }

  const ownerCleaned = cleanOptionalText(body.owner, 80, 'Owner')
  if ('error' in ownerCleaned) return json({ error: ownerCleaned.error }, 400)

  const reasonProvided = 'outcomeReason' in body
  const reasonCleaned = reasonProvided ? cleanOptionalText(body.outcomeReason, 500, 'Reason') : null
  if (reasonCleaned && 'error' in reasonCleaned) return json({ error: reasonCleaned.error }, 400)

  const expectedUpdatedAt =
    typeof body.expectedUpdatedAt === 'string' && body.expectedUpdatedAt.trim() ? body.expectedUpdatedAt.trim() : null

  const editingDetails =
    'firstName' in body ||
    'lastName' in body ||
    'email' in body ||
    'phone' in body ||
    'whatsappSame' in body ||
    'company' in body ||
    'message' in body ||
    'ask' in body ||
    'trip' in body

  const rowPatch: Record<string, unknown> = {}
  if ('firstName' in body) {
    const cleaned = cleanOptionalText(body.firstName, 80, 'First name')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    if (!cleaned.value) return json({ error: 'Enter a first name.' }, 400)
    rowPatch.first_name = cleaned.value
  }
  if ('lastName' in body) {
    const cleaned = cleanOptionalText(body.lastName, 80, 'Last name')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.last_name = cleaned.value ?? ''
  }
  if ('email' in body) {
    const cleaned = cleanEmail(body.email)
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.email = cleaned.value
  }
  if ('phone' in body) {
    const cleaned = cleanOptionalText(body.phone, 40, 'Phone')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.phone = cleaned.value
  }
  if ('whatsappSame' in body) {
    rowPatch.whatsapp_same = body.whatsappSame === true
  }
  if ('company' in body) {
    const cleaned = cleanOptionalText(body.company, 120, 'Company')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.company = cleaned.value
    rowPatch.company_name = cleaned.value
  }
  if ('message' in body) {
    const cleaned = cleanOptionalText(body.message, 4000, 'Customer note')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.message = cleaned.value
  }
  if ('ask' in body) {
    const cleaned = cleanOptionalText(body.ask, 120, 'Asked for')
    if ('error' in cleaned) return json({ error: cleaned.error }, 400)
    rowPatch.service_need = cleaned.value
  }

  let briefPatch: TripBriefPatch | null = null
  if ('trip' in body) {
    const brief = readBriefPatch(body.trip)
    if ('error' in brief) return json({ error: brief.error }, 400)
    briefPatch = brief.patch
  }

  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('deleted_at', 'is.null')
  endpoint.searchParams.set('select', LEAD_SELECT)

  try {
    const currentResponse = await fetch(endpoint, { headers: headers(resolved.key) })
    if (!currentResponse.ok) return json({ error: await readError(currentResponse) }, 502)
    const rows = (await currentResponse.json()) as LeadRow[]
    const current = rows[0]
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused

    const reachable = ('email' in rowPatch ? rowPatch.email : current.email) || ('phone' in rowPatch ? rowPatch.phone : current.phone)
    if (!reachable && ('email' in rowPatch || 'phone' in rowPatch)) return json({ error: 'Keep a phone number or an email address.' }, 400)

    if (expectedUpdatedAt && current.updated_at !== expectedUpdatedAt) {
      return json(
        { error: 'Someone else updated this record. Refresh to see the latest changes before saving.', code: 'conflict' },
        409,
      )
    }

    // What the website recorded about a visitor is never replaced by a guess.
    if (briefPatch && !(current.source ?? '').startsWith('crm_')) delete briefPatch.foundVia

    const previous = readDesk(current.additional_data)
    // An assignee who has since left the team keeps the record until someone hands it over.
    let assignee: Assignee = { owner: previous.owner, ownerEmail: previous.ownerEmail }
    if (ownerCleaned.value !== previous.owner || (previous.owner && !previous.ownerEmail)) {
      const found = await findAssignee(context.env, ownerCleaned.value)
      if (!(found instanceof Response)) assignee = found
      else if (ownerCleaned.value !== previous.owner) return found
    }
    const { owner } = assignee
    const previousNotes = typeof current.notes === 'string' ? current.notes.trim() || null : null
    const outcomeStage = status === 'Lost' || status === 'Cancelled'
    const nextOutcomeReason = outcomeStage
      ? reasonCleaned
        ? reasonCleaned.value
        : previous.outcomeReason
      : null

    const next: DeskState = {
      followUpOn,
      priority,
      ...assignee,
      openedAt: previous.openedAt,
      outcomeReason: nextOutcomeReason,
      touches: previous.touches.slice(-29),
    }

    const notesChanged = previousNotes !== notes
    const reasonChanged = previous.outcomeReason !== nextOutcomeReason
    const trackingChanged =
      previous.followUpOn !== followUpOn ||
      previous.priority !== priority ||
      previous.owner !== owner ||
      (current.status ?? 'New') !== status ||
      reasonChanged

    if (notesChanged || trackingChanged || editingDetails) {
      const touchNote =
        outcomeStage && reasonChanged && nextOutcomeReason
          ? `Reason: ${nextOutcomeReason}`
          : notesChanged
            ? (notes?.slice(0, 180) ?? null)
            : editingDetails && !trackingChanged
              ? 'Customer details updated'
              : null
      next.touches.push({
        at: new Date().toISOString(),
        status,
        followUpOn,
        priority,
        owner,
        note: touchNote,
        ...byline(actor),
      })
    }

    const mergedExtra = withDesk(briefPatch ? withTripBrief(current.additional_data, briefPatch) : current.additional_data, next)
    const writeEndpoint = new URL(endpoint)
    writeEndpoint.searchParams.set('updated_at', `eq.${current.updated_at}`)

    const update = await fetch(writeEndpoint, {
      method: 'PATCH',
      headers: headers(resolved.key, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        ...rowPatch,
        status,
        notes,
        additional_data: mergedExtra,
        updated_at: new Date().toISOString(),
      }),
    })

    if (!update.ok) return json({ error: await readError(update) }, 502)
    const updated = (await update.json()) as LeadRow[]
    const row = updated[0]
    if (!row) {
      return json(
        { error: 'Someone else updated this record. Refresh to see the latest changes before saving.', code: 'conflict' },
        409,
      )
    }
    return json({ lead: shapeLead(row, { finance: isAdmin(actor) }) })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}
