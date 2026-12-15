/**
 * First open of an enquiry. Clears the unread mark and assigns it to the person signed in.
 */

import { CLIENT_ID, type LeadRow, readDesk, shapeLead, withDesk } from '../../../shared/crm'
import { loadDeskProfile } from '../../../shared/deskAccount'
import { readDeskSession, readEnv } from '../../../shared/deskGate'

type Env = Record<string, string | undefined>

const SELECT =
  'id,first_name,last_name,email,phone,message,service_need,whatsapp_same,company,company_name,notes,status,additional_data,created_at,updated_at'

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const email = await readDeskSession(context.request, readEnv(context.env, 'CRM_SESSION_SECRET'))
  if (!email) return json({ error: 'Sign in to open the desk.' }, 401)

  const url = readEnv(context.env, 'SUPABASE_URL')?.replace(/\/$/, '')
  const key = readEnv(context.env, 'SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) return json({ error: 'The desk cannot update leads yet.' }, 503)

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

  const profile = await loadDeskProfile(context.env, email)
  const owner = 'profile' in profile && profile.profile.name ? profile.profile.name : email

  const endpoint = new URL(`${url}/rest/v1/leads`)
  endpoint.searchParams.set('id', `eq.${id}`)
  endpoint.searchParams.set('client_id', `eq.${CLIENT_ID}`)
  endpoint.searchParams.set('select', SELECT)
  const headers = { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' }

  try {
    const currentResponse = await fetch(endpoint, { headers })
    if (!currentResponse.ok) return json({ error: 'The enquiry could not be opened.' }, 502)
    const rows = (await currentResponse.json()) as LeadRow[]
    const current = rows[0]
    if (!current) return json({ error: 'That enquiry is not on the JourneyCook desk.' }, 404)

    const desk = readDesk(current.additional_data)
    if (desk.openedAt) return json({ lead: shapeLead(current) })

    const now = new Date().toISOString()
    desk.openedAt = now
    desk.owner = owner
    desk.touches = desk.touches.slice(-29)
    desk.touches.push({
      at: now,
      status: current.status ?? 'New',
      followUpOn: desk.followUpOn,
      priority: desk.priority,
      owner,
      note: `Opened by ${owner}`,
    })

    const update = await fetch(endpoint, {
      method: 'PATCH',
      headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify({
        additional_data: withDesk(current.additional_data, desk),
        updated_at: now,
      }),
    })
    if (!update.ok) return json({ error: 'The enquiry could not be opened.' }, 502)
    const updated = (await update.json()) as LeadRow[]
    const row = updated[0]
    if (!row) return json({ error: 'The enquiry could not be opened.' }, 502)
    return json({ lead: shapeLead(row) })
  } catch {
    return json({ error: 'The desk could not reach the leads table.' }, 502)
  }
}
