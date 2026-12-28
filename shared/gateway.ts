/**
 * Online payments through Razorpay. Off until all of these are set as Secrets on the Pages project:
 *
 *   RAZORPAY_KEY_ID
 *   RAZORPAY_KEY_SECRET
 *   RAZORPAY_WEBHOOK_SECRET   (for the webhook at /api/payments/razorpay)
 *
 * Links: https://razorpay.com/docs/api/payments/payment-links/
 */

import type { Env } from './db'
import { readEnv } from './deskGate'

export type GatewayKeys = { id: string; secret: string }

export function gatewayKeys(env: Env): GatewayKeys | null {
  const id = readEnv(env, 'RAZORPAY_KEY_ID')
  const secret = readEnv(env, 'RAZORPAY_KEY_SECRET')
  return id && secret ? { id, secret } : null
}

/** What the CRM is told about the setup. Never the keys. */
export function gatewayStatus(env: Env): { gatewayReady: boolean; gatewayTest: boolean; webhookReady: boolean } {
  const keys = gatewayKeys(env)
  return { gatewayReady: keys !== null, gatewayTest: keys?.id.startsWith('rzp_test_') === true, webhookReady: Boolean(readEnv(env, 'RAZORPAY_WEBHOOK_SECRET')) }
}

/** Razorpay answered and said no, in words an admin can act on. */
export class GatewayError extends Error {}

const BASE = 'https://api.razorpay.com/v1'

async function call<T>(keys: GatewayKeys, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Basic ${btoa(`${keys.id}:${keys.secret}`)}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as T & { error?: { description?: string } }
  if (!response.ok) throw new GatewayError(data.error?.description || 'Razorpay did not answer.')
  return data
}

export type GatewayPayment = { id: string; order_id: string | null; amount: number; currency: string; status: string; method?: string }

/** Amounts go to the gateway in paise. */
export function createOrder(keys: GatewayKeys, rupees: number, receipt: string): Promise<{ id: string }> {
  return call(keys, '/orders', { amount: rupees * 100, currency: 'INR', receipt: receipt.slice(0, 40) })
}

export function fetchPayment(keys: GatewayKeys, id: string): Promise<GatewayPayment> {
  return call(keys, `/payments/${encodeURIComponent(id)}`)
}

export function capturePayment(keys: GatewayKeys, payment: GatewayPayment): Promise<GatewayPayment> {
  return call(keys, `/payments/${encodeURIComponent(payment.id)}/capture`, { amount: payment.amount, currency: payment.currency })
}

export type GatewayLink = {
  id: string
  short_url: string
  status: 'created' | 'partially_paid' | 'paid' | 'expired' | 'cancelled'
  payments: { payment_id: string; amount: number; status: string; method?: string }[] | null
}

/**
 * One link for one full payment. Part payments stay off because Razorpay cannot cancel a link once part of it is paid.
 * Razorpay sends nothing itself: the link goes out from the CRM.
 */
export function createPaymentLink(
  keys: GatewayKeys,
  ask: { amount: number; code: string; description: string; customer: { name: string; email: string; phone: string } },
): Promise<GatewayLink> {
  const digits = ask.customer.phone.replace(/\D/g, '')
  const contact = digits.length === 10 ? `+91${digits}` : `+${digits}`
  return call(keys, '/payment_links', {
    amount: ask.amount * 100,
    currency: 'INR',
    accept_partial: false,
    reference_id: ask.code,
    description: ask.description.slice(0, 2048),
    customer: {
      ...(ask.customer.name ? { name: ask.customer.name } : {}),
      ...(ask.customer.email ? { email: ask.customer.email } : {}),
      ...(contact.length >= 11 && contact.length <= 14 ? { contact } : {}),
    },
    notify: { sms: false, email: false },
    reminder_enable: false,
    notes: { reference: ask.code },
  })
}

export function fetchPaymentLink(keys: GatewayKeys, id: string): Promise<GatewayLink> {
  return call(keys, `/payment_links/${encodeURIComponent(id)}`)
}

export function cancelPaymentLink(keys: GatewayKeys, id: string): Promise<GatewayLink> {
  return call(keys, `/payment_links/${encodeURIComponent(id)}/cancel`, {})
}

export async function signatureMatches(secret: string, message: string, signature: string): Promise<boolean> {
  if (!/^[0-9a-f]{64}$/i.test(signature)) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const bytes = Uint8Array.from(signature.match(/../g)!, (pair) => parseInt(pair, 16))
  return crypto.subtle.verify('HMAC', key, bytes, new TextEncoder().encode(message))
}
