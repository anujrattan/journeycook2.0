/**
 * Desk email for a new enquiry. Resend sends it. The lead still saves if this is not configured.
 *
 * RESEND_API_KEY       Secret on the Pages project
 * LEAD_NOTIFY_EMAIL    Optional comma-separated override. Defaults to Sahil and Anuj.
 * LEAD_FROM_EMAIL      Verified sender. Defaults to JourneyCook <info@journeycook.com>
 */

import { readEnv } from './deskGate'

type Env = Record<string, string | undefined>

export type DeskNote = {
  subject: string
  lines: string[]
}

const DEFAULT_TO = ['sahil@journeycook.com', 'jc.anujrattan@gmail.com']
const DEFAULT_FROM = 'JourneyCook <info@journeycook.com>'

function recipients(env: Env): string[] {
  const configured = readEnv(env, 'LEAD_NOTIFY_EMAIL')
  if (!configured) return DEFAULT_TO
  const list = configured
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes('@'))
  return list.length > 0 ? list : DEFAULT_TO
}

export async function emailDesk(env: Env, note: DeskNote): Promise<boolean> {
  const key = readEnv(env, 'RESEND_API_KEY')
  if (!key) return false
  const to = recipients(env)
  const from = readEnv(env, 'LEAD_FROM_EMAIL') ?? DEFAULT_FROM
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        subject: note.subject.slice(0, 180),
        text: note.lines.filter((line) => line !== undefined).join('\n'),
      }),
    })
    return response.ok
  } catch {
    return false
  }
}

export function clipText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}
