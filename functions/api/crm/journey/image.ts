/** The desk adds its own picture or a customer's logo to an itinerary. Read back through /api/trip-image. */

import { json, NOT_READY, service, UNREACHABLE, type Env } from '../../../../shared/db'
import { authorizeDesk, deskFailureResponse } from '../../../../shared/deskAccount'
import { isUuid } from '../../../../shared/journey'
import { findLead, refuseOthers } from '../../../../shared/journeyStore'
import { TRIP_IMAGE_BUCKET, TRIP_IMAGE_LIMIT, TRIP_IMAGE_TYPES, tripImagePath } from '../../../../shared/tripImages'

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const actor = await authorizeDesk(context.env, context.request)
  if ('ok' in actor) return deskFailureResponse(actor)
  const db = service(context.env)
  if (!db) return json({ error: NOT_READY }, 503)

  let form: FormData
  try {
    form = await context.request.formData()
  } catch {
    return json({ error: 'The picture did not arrive.' }, 400)
  }
  const leadId = String(form.get('lead') ?? '').trim()
  const file = form.get('file')
  if (!isUuid(leadId)) return json({ error: 'A trip is required.' }, 400)
  if (!(file instanceof File) || file.size === 0) return json({ error: 'Choose a picture.' }, 400)
  if (!TRIP_IMAGE_TYPES.has(file.type)) return json({ error: 'Use a JPEG, PNG or WebP picture.' }, 400)
  if (file.size > TRIP_IMAGE_LIMIT) return json({ error: 'Use a picture under 4 MB.' }, 400)

  try {
    const current = await findLead(db, leadId)
    if (!current) return json({ error: 'That enquiry no longer exists.' }, 404)
    const refused = refuseOthers(current, actor)
    if (refused) return refused

    const headers = { apikey: db.key, Authorization: `Bearer ${db.key}` }
    await fetch(`${db.url}/storage/v1/bucket`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: TRIP_IMAGE_BUCKET, name: TRIP_IMAGE_BUCKET, public: false }),
    }).catch(() => undefined)
    const id = `own-${crypto.randomUUID()}`
    const upload = await fetch(`${db.url}/storage/v1/object/${tripImagePath(id)}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': file.type },
      body: await file.arrayBuffer(),
    })
    if (!upload.ok) return json({ error: 'The picture did not save.' }, 502)
    return json({ id })
  } catch {
    return json({ error: UNREACHABLE }, 502)
  }
}
