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
  type DeskState,
  type LeadRow,
  type PriorityId,
  dateOrNull,
  isPriority,
  isStage,
  readDesk,
  shapeLead,
  withDesk,
} from '../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../shared/deskAccount'
import { readEnv } from '../../shared/deskGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'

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

async function signedIn(context: { request: Request; env: Env }): Promise<Response | null> {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  return null
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const denied = await signedIn(context)
  if (denied) return denied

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

  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  endpoint.searchParams.set('order', 'created_at.desc')
  endpoint.searchParams.set('limit', '500')

  try {
    const upstream = await fetch(endpoint, { headers: headers(resolved.key) })
    if (!upstream.ok) {
      return json({ error: await readError(upstream) }, 502)
    }
    const rows = (await upstream.json()) as LeadRow[]
    return json({ leads: rows.map(shapeLead) })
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
}

export const onRequestPatch: PagesFunction<Env> = async (context) => {
  const denied = await signedIn(context)
  if (denied) return denied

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

  let notes: string | null = null
  if (body.notes !== null && body.notes !== undefined && body.notes !== '') {
    if (typeof body.notes !== 'string') return json({ error: 'Notes must be text.' }, 400)
    notes = body.notes.trim()
    if (notes.length > 4000) return json({ error: 'Notes are limited to 4000 characters.' }, 400)
    if (!notes) notes = null
  }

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

  let owner: string | null = null
  if (body.owner !== null && body.owner !== undefined && body.owner !== '') {
    if (typeof body.owner !== 'string') return json({ error: 'Owner must be text.' }, 400)
    owner = body.owner.trim()
    if (owner.length > 80) return json({ error: 'Owner is limited to 80 characters.' }, 400)
    if (!owner) owner = null
  }

  const endpoint = new URL(`${resolved.url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)

  try {
    const currentResponse = await fetch(endpoint, { headers: headers(resolved.key) })
    if (!currentResponse.ok) return json({ error: await readError(currentResponse) }, 502)
    const rows = (await currentResponse.json()) as LeadRow[]
    const current = rows[0]
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)

    const previous = readDesk(current.additional_data)
    const previousNotes = typeof current.notes === 'string' ? current.notes.trim() || null : null
    const next: DeskState = {
      followUpOn,
      priority,
      owner,
      openedAt: previous.openedAt,
      touches: previous.touches.slice(-29),
    }

    const notesChanged = previousNotes !== notes
    const trackingChanged =
      previous.followUpOn !== followUpOn ||
      previous.priority !== priority ||
      previous.owner !== owner ||
      (current.status ?? 'New') !== status

    if (notesChanged || trackingChanged) {
      next.touches.push({
        at: new Date().toISOString(),
        status,
        followUpOn,
        priority,
        owner,
        note: notesChanged ? notes?.slice(0, 180) ?? null : null,
      })
    }

    const update = await fetch(endpoint, {
      method: 'PATCH',
      headers: headers(resolved.key, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify({
        status,
        notes,
        additional_data: withDesk(current.additional_data, next),
        updated_at: new Date().toISOString(),
      }),
    })

    if (!update.ok) return json({ error: await readError(update) }, 502)
    const updated = (await update.json()) as LeadRow[]
    const row = updated[0]
    if (!row) return json({ error: 'The enquiry did not save.' }, 502)
    return json({ lead: shapeLead(row) })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}
