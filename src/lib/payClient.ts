import type { TravelerTrip } from '../../shared/journey'
import { TravelerSignedOut } from './travelerClient'

type Order = { order: string; key: string; amount: number; name: string; description: string; prefill: { name: string; email: string; contact: string } }
type Paid = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type Checkout = { open: () => void }
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => Checkout
  }
}

async function post<T>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch('/api/traveler/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const data = (await response.json().catch(() => ({}))) as T & { error?: string }
  if (response.status === 401) throw new TravelerSignedOut()
  if (!response.ok) throw new Error(data.error || 'That did not go through. Please try again.')
  // 202 means the bank has not finished yet.
  if (response.status === 202) throw new Error(data.error || 'Your payment is still being processed. It will show here once it completes.')
  return data
}

export async function reportPayment(input: { trip: string; invoice: string | null; amount: number; method: 'upi' | 'bank_transfer'; reference: string }): Promise<TravelerTrip> {
  return (await post<{ trip: TravelerTrip }>({ action: 'report', ...input })).trip
}

let loading: Promise<void> | null = null

/** The payment service's own form. It is fetched only when somebody chooses to pay online. */
function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve()
    script.onerror = () => {
      loading = null
      script.remove()
      reject(new Error('The payment page did not open. Check your connection and try again.'))
    }
    document.head.append(script)
  })
  return loading
}

/** Opens the payment form. Null when the customer closes it without paying. */
export async function payOnline(input: { trip: string; invoice: string | null; amount: number }): Promise<TravelerTrip | null> {
  await loadCheckout()
  const order = await post<Order>({ action: 'order', ...input })
  const paid = await new Promise<Paid | null>((resolve, reject) => {
    if (!window.Razorpay) return reject(new Error('The payment page did not open. Try again.'))
    new window.Razorpay({
      key: order.key,
      order_id: order.order,
      amount: order.amount,
      currency: 'INR',
      name: order.name,
      description: order.description,
      prefill: order.prefill,
      theme: { color: '#0f2a4a' },
      handler: (response: Paid) => resolve(response),
      modal: { ondismiss: () => resolve(null) },
    }).open()
  })
  if (!paid) return null
  return (await post<{ trip: TravelerTrip }>({ action: 'verify', trip: input.trip, order: paid.razorpay_order_id, payment: paid.razorpay_payment_id, signature: paid.razorpay_signature })).trip
}
