/**
 * Marks a trip's traveler messages as read by the desk.
 *
 * The read time lives in additional_data.inbox, apart from the trip and desk state, and the row's
 * updated_at is left alone. Reading a thread is not an edit, so it never makes a colleague's open
 * trip page report a conflict.
 */

import { CLIENT_ID, type LeadRow, shapeLead, withInboxRead } from '../../../shared/crm'
import { authorizeDesk, deskFailureResponse } from '../../../shared/deskAccount'
import { readEnv } from '../../../shared/deskGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)

  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'Enquiries are not set up on the server yet.' }, 503)

  let body: { id?: unknown }
  try {
    body = (await context.request.json()) as { id?: unknown }
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }
  const id = typeof body.id === 'string' ? body.id.trim() : ''
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return json({ error: 'A lead id is required.' }, 400)
  }

  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' }

  try {
    const currentResponse = await fetch(endpoint, { headers })
    if (!currentResponse.ok) return json({ error: 'The messages could not be marked read.' }, 502)
    const rows = (await currentResponse.json()) as LeadRow[]
    const current = rows[0]
    if (!current) return json({ error: 'That trip no longer exists.' }, 404)

    // Only write if nobody saved the record in the meantime, so their change is never overwritten.
    const guarded = new URL(endpoint)
    guarded.searchParams.set('updated_at', `eq.${current.updated_at}`)
    const update = await fetch(guarded, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({ additional_data: withInboxRead(current.additional_data, new Date().toISOString()) }),
    })
    if (!update.ok) return json({ error: 'The messages could not be marked read.' }, 502)
    const updated = (await update.json()) as LeadRow[]
    // A save landed first. The thread stays unread and the next open marks it.
    return json({ lead: shapeLead(updated[0] ?? current) })
  } catch {
    return json({ error: 'The database could not be reached. Try again.' }, 502)
  }
}
