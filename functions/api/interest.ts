/**
 * POST /api/interest
 * Someone opened WhatsApp with a drafted message. Email Anuj only. The chat
 * itself still happens in their WhatsApp app, on the one business number.
 */

import { readOrigin } from '../../shared/crm'
import { fromSite, tooMany, withinLimits } from '../../shared/limits'
import { clipText, emailDesk, WHATSAPP_NOTIFY } from '../../shared/notify'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  if (!fromSite(context.request)) return json({ error: 'This note has to come from the site.' }, 403)

  let body: Record<string, unknown>
  try {
    body = (await context.request.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  if (!(await withinLimits(context.env, context.request, [{ name: 'interest-ip', max: 20, seconds: 3600 }]))) return tooMany()

  const place = clipText(body.place, 80)
  const trip = clipText(body.trip, 140)
  const message = clipText(body.message, 500)
  const path = clipText(body.path, 200)
  const kind = body.kind === 'group' || body.kind === 'cruise' ? body.kind : 'trip'
  const origin = readOrigin(body.origin)
  const about = place || trip || 'a holiday'

  context.waitUntil(
    emailDesk(context.env, {
      subject: `WhatsApp interest: ${about}`,
      lines: [
        'Someone opened WhatsApp to message the desk. They still tap send in WhatsApp.',
        '',
        `Page: ${path || '—'}`,
        `Place: ${place || '—'}`,
        `Trip: ${trip || '—'}`,
        `Kind: ${kind}`,
        `Found us through: ${[origin?.source, origin?.campaign].filter(Boolean).join(', ') || '—'}`,
        '',
        'Message ready to send:',
        message || '—',
      ],
    }, WHATSAPP_NOTIFY),
  )

  return json({ ok: true })
}
