/**
 * POST /api/interest
 * Someone opened WhatsApp with a drafted message. Mail the desk. The chat itself
 * still happens in their WhatsApp app, so this is the moment we can see.
 */

import { clipText, emailDesk } from '../../shared/notify'

type Env = Record<string, string | undefined>

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function allowedOrigin(request: Request): boolean {
  const origin = request.headers.get('Origin')
  if (!origin) return false
  let host = ''
  try {
    host = new URL(origin).hostname
  } catch {
    return false
  }
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true
  if (host === 'journeycook.com' || host === 'www.journeycook.com') return true
  return host.endsWith('.pages.dev')
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  if (!allowedOrigin(context.request)) return json({ error: 'This note has to come from the site.' }, 403)

  let body: Record<string, unknown>
  try {
    body = (await context.request.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400)
  }

  const place = clipText(body.place, 80)
  const trip = clipText(body.trip, 140)
  const message = clipText(body.message, 500)
  const path = clipText(body.path, 200)
  const kind = body.kind === 'group' || body.kind === 'cruise' ? body.kind : 'trip'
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
        '',
        'Message ready to send:',
        message || '—',
      ],
    }),
  )

  return json({ ok: true })
}
