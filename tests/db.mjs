// In-memory stand-in for Supabase, Resend and Razorpay. Nothing leaves this computer.
import { createHmac, randomUUID } from 'node:crypto'
export const T = { leads: [], crm_events: [], crm_event_reads: [], crm_settings: [], invoice_templates: [], invoices: [], invoice_counters: [], payment_requests: [], payment_links: [], rate_limits: [] }
export const users = [], mails = [], files = new Map(), orders = new Map(), plinks = new Map(), pays = new Map(), unknown = []
export const state = { failRate: false }
let tick = 0
const now = () => { const d = Date.now() * 1000 + (tick++ % 1000); return new Date(Math.floor(d / 1000)).toISOString().replace('Z', String(d % 1000).padStart(3, '0') + '+00:00') }
const NN = { crm_events: ['lead_id', 'kind', 'title'], invoices: ['lead_id'], payment_requests: ['lead_id', 'payer_email', 'amount', 'method'], invoice_templates: ['name'], payment_links: ['lead_id', 'gateway_link_id', 'url', 'code', 'amount', 'purpose'] }
const DEF = {
  leads: () => ({ status: 'New', first_name: null, last_name: null, email: null, phone: null, message: null, notes: null, company: null, company_name: null, service_need: null, whatsapp_same: null, source: null, additional_data: {}, deleted_at: null, deleted_by: null, archived_at: null, archived_by: null, updated_at: now() }),
  crm_events: () => ({ detail: null, actor: null, admin_only: false }), crm_event_reads: () => ({ read_at: now() }), crm_settings: () => ({ value: {} }),
  invoice_templates: () => ({ is_default: false, config: {}, deleted_at: null, updated_at: now() }),
  invoices: () => ({ number: null, status: 'draft', issue_date: null, due_date: null, total: 0, content: {}, created_by: null, issued_at: null, sent_at: null, cancelled_at: null, cancel_reason: null, updated_at: now() }),
  payment_links: () => ({ invoice_id: null, due_date: null, status: 'open', sent_at: null, created_by: null, closed_by: null, updated_at: now() }),
  payment_requests: () => ({ link_id: null, invoice_id: null, status: 'created', reference: null, gateway_order_id: null, gateway_payment_id: null, note: null, decided_by: null, updated_at: now() }),
}
const COLS = Object.fromEntries(Object.keys(DEF).map((t) => [t, new Set([...Object.keys(DEF[t]()), ...(NN[t] ?? []), 'id', 'client_id', 'created_at', ...(t === 'crm_event_reads' ? ['event_id', 'email'] : []), ...(t === 'crm_settings' ? ['key', 'updated_by', 'updated_at'] : [])])]))
const get = (row, col) => { const parts = col.split(/->>?/); let v = row[parts[0]]; for (const p of parts.slice(1)) v = v?.[p]; return v ?? null }
const cmp = (a, b) => { const ta = Date.parse(a), tb = Date.parse(b); if (typeof a === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && !Number.isNaN(tb)) return a.slice(0, 19) === String(b).slice(0, 19) ? String(a).localeCompare(String(b)) : ta - tb; return typeof a === 'number' ? a - Number(b) : String(a).localeCompare(String(b)) }
function test(row, col, spec) {
  let not = false; if (spec.startsWith('not.')) { not = true; spec = spec.slice(4) }
  const i = spec.indexOf('.'), op = spec.slice(0, i), val = spec.slice(i + 1), v = get(row, col)
  let r
  if (op === 'eq') r = v !== null && (typeof v === 'object' ? false : String(v) === val)
  else if (op === 'neq') r = v !== null && String(v) !== val
  else if (op === 'is') r = val === 'null' ? v === null : String(v) === val
  else if (op === 'in') r = v !== null && val.slice(1, -1).split(',').map((x) => x.replace(/^"|"$/g, '')).includes(String(v))
  else if (op === 'gte') r = v !== null && cmp(v, val) >= 0
  else if (op === 'lte') r = v !== null && cmp(v, val) <= 0
  else if (op === 'lt') r = v !== null && cmp(v, val) < 0
  else if (op === 'ilike') r = v !== null && new RegExp('^' + val.replace(/\\(.)|([.*+?^${}()|[\]])|(%)|(_)/g, (m, e, s, p, u) => e ? e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : s ? '\\' + s : p ? '.*' : '.') + '$', 'i').test(v)
  else throw new Error('filter ' + op)
  return not ? !r : r
}
const J = (b, s = 200) => new Response(b === null ? null : JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
const bad = (m, s = 400) => J({ message: m, msg: m }, s)
function pick(row, select) { if (!select || select === '*') return structuredClone(row); return Object.fromEntries(select.split(',').map((c) => [c, structuredClone(row[c] ?? null)])) }
function rest(url, init) {
  const table = url.pathname.split('/rest/v1/')[1], q = url.searchParams, method = init.method ?? 'GET', body = init.body ? JSON.parse(init.body) : null
  if (table.startsWith('rpc/')) return rpc(table.slice(4), body)
  const rows = T[table]; if (!rows) return bad('no table ' + table, 404)
  const filters = [...q].filter(([k]) => !['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k))
  const match = () => rows.filter((r) => filters.every(([k, v]) => test(r, k, v)))
  const check = (row) => { for (const k of Object.keys(row)) if (!COLS[table].has(k)) return `column ${k} of ${table} does not exist` }
  const prefer = new Headers(init.headers).get('Prefer') ?? ''
  if (method === 'GET') {
    let out = match(); const order = q.get('order')
    if (order) { const keys = order.split(',').map((o) => o.split('.')); out = [...out].sort((a, b) => { for (const [k, d] of keys) { const x = get(a, k), y = get(b, k); if (x === y) continue; if (x === null) return 1; if (y === null) return -1; const c = cmp(x, y); if (c) return d === 'desc' ? -c : c } return 0 }) }
    const off = Number(q.get('offset') ?? 0); return J(out.slice(off, off + Number(q.get('limit') ?? 1000)).map((r) => pick(r, q.get('select'))))
  }
  if (method === 'POST') {
    const made = []
    for (const given of Array.isArray(body) ? body : [body]) {
      const wrong = check(given); if (wrong) return bad(wrong)
      const row = { ...(['crm_event_reads', 'crm_settings'].includes(table) ? {} : { id: randomUUID() }), client_id: 'journeycook', created_at: now(), ...DEF[table](), ...structuredClone(given) }
      for (const k of NN[table] ?? []) if (row[k] === null || row[k] === undefined) return bad(`null value in ${k}`)
      const conflict = q.get('on_conflict')?.split(',')
      if (conflict) { const same = rows.find((r) => conflict.every((k) => r[k] === row[k])); if (same) { if (prefer.includes('merge-duplicates')) Object.assign(same, structuredClone(given)); continue } }
      if (table === 'invoice_templates' && row.is_default && rows.some((r) => r.is_default && !r.deleted_at)) return bad('duplicate default', 409)
      rows.push(row); made.push(row)
    }
    return prefer.includes('minimal') ? J(null, 201) : J(made.map((r) => pick(r, q.get('select'))), 201)
  }
  const hit = match()
  if (method === 'PATCH') { const wrong = check(body); if (wrong) return bad(wrong); hit.forEach((r) => Object.assign(r, structuredClone(body))); return prefer.includes('representation') ? J(hit.map((r) => pick(r, q.get('select')))) : J(null, 204) }
  if (method === 'DELETE') { T[table] = rows.filter((r) => !hit.includes(r)); return J(hit.map((r) => pick(r, q.get('select')))) }
}
function rpc(name, a) {
  if (name === 'take_rate') { if (state.failRate) return bad('down', 500); let r = T.rate_limits.find((x) => x.bucket === a.p_bucket); if (!r) T.rate_limits.push((r = { bucket: a.p_bucket, hits: 0 })); r.hits++; return J(r.hits <= a.p_limit) }
  if (name === 'issue_invoice') {
    const v = T.invoices.find((x) => x.id === a.p_id && x.client_id === a.p_client); if (!v || v.status !== 'draft' || Date.parse(v.updated_at) !== Date.parse(a.p_expected)) return J([])
    let c = T.invoice_counters.find((x) => x.series === a.p_series); if (!c) T.invoice_counters.push((c = { client_id: a.p_client, series: a.p_series, last_number: 0 })); c.last_number++
    const number = a.p_series + String(c.last_number).padStart(4, '0'); if (number.length > 16) { c.last_number--; return bad(`The invoice number ${number} is longer than 16 characters.`) }
    Object.assign(v, { status: 'issued', number, issue_date: a.p_issue_date, due_date: a.p_due_date, total: a.p_total, content: a.p_content, issued_at: now(), updated_at: now() }); return J([v])
  }
  if (name === 'confirm_payment') {
    const r = T.payment_requests.find((x) => x.id === a.p_request); if (!r) return J([]); if (r.status === 'confirmed') return J([{ lead_id: r.lead_id, added: false }])
    const l = T.leads.find((x) => x.id === r.lead_id), j = l?.additional_data?.journey; if (!j?.trip) return bad('This payment has no trip to be added to.')
    const p = Array.isArray(j.payments) ? j.payments : []
    if (!p.length && j.trip.paid > 0) p.push({ id: randomUUID(), date: a.p_payment.date, amount: j.trip.paid, mode: 'other', note: 'Paid before payments were listed' })
    p.push(a.p_payment); j.payments = p; j.trip.paid = p.reduce((s, x) => s + (x.refund ? -x.amount : x.amount), 0); l.updated_at = now()
    Object.assign(r, { status: 'confirmed', gateway_payment_id: a.p_gateway_payment ?? r.gateway_payment_id, decided_by: a.p_by, updated_at: now() }); return J([{ lead_id: r.lead_id, added: true }])
  }
  return bad('no rpc ' + name, 404)
}
const pub = (u) => { const { password, ...rest } = u; return structuredClone(rest) }
export function addUser(email, password, app_metadata, user_metadata = {}) { const u = { id: randomUUID(), email, password, app_metadata, user_metadata, created_at: now(), email_confirmed_at: now(), banned_until: null }; users.push(u); return u }
function auth(url, init) {
  const p = url.pathname.split('/auth/v1')[1], m = init.method ?? 'GET', b = init.body ? JSON.parse(init.body) : {}
  if (p === '/token') { const u = users.find((x) => x.email === String(b.email).toLowerCase() && x.password === b.password); return u ? J({ access_token: 'token-' + u.id, user: pub(u) }) : J({ error_description: 'Invalid login credentials', msg: 'Invalid login credentials' }, 400) }
  if (p === '/logout') return J(null, 204)
  if (p === '/signup') { if (users.some((u) => u.email === b.email)) return J({ user: { id: randomUUID(), email: b.email, identities: [] } }); const u = addUser(b.email, b.password, {}, b.data); u.identities = [{}]; return J({ user: pub(u), id: u.id, email: u.email, identities: [{}] }) }
  if (p === '/admin/users') { if (m === 'GET') { const page = Number(url.searchParams.get('page') ?? 1), per = Number(url.searchParams.get('per_page') ?? 50); return J({ users: users.slice((page - 1) * per, page * per).map(pub) }) } if (users.some((u) => u.email === b.email)) return J({ msg: 'already registered' }, 422); return J(pub(addUser(b.email, b.password, b.app_metadata ?? {}, b.user_metadata ?? {}))) }
  const u = users.find((x) => p === '/admin/users/' + x.id); if (!u) return J({ msg: 'not found' }, 404)
  if (m === 'GET') return J(pub(u))
  if (m === 'DELETE') { users.splice(users.indexOf(u), 1); return J({}) }
  if (b.password) u.password = b.password; if (b.ban_duration) u.banned_until = b.ban_duration === 'none' ? null : '2099-01-01T00:00:00Z'
  // Supabase merges these and drops keys sent as null.
  for (const k of ['app_metadata', 'user_metadata']) if (b[k]) for (const [n, v] of Object.entries(b[k])) if (v === null) delete u[k][n]; else u[k][n] = v
  return J(pub(u))
}
const real = globalThis.fetch, types = new Map()
globalThis.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url)
  if (url.host === 'mock.supabase') {
    if (url.pathname.startsWith('/rest/')) return rest(url, init)
    if (url.pathname.startsWith('/auth/')) return auth(url, init)
    if (url.pathname.startsWith('/storage/')) { const m = init.method ?? 'GET'; if (url.pathname.endsWith('/bucket')) return J({}); if (m === 'POST' || m === 'PUT') { files.set(url.pathname, await new Response(init.body).arrayBuffer()); types.set(url.pathname, new Headers(init.headers).get('content-type')); return J({}) } if (m === 'DELETE') { files.delete(url.pathname); return J({}) } const f = files.get(url.pathname); return f ? new Response(f, { headers: { 'Content-Type': types.get(url.pathname) ?? 'application/octet-stream' } }) : J({}, 404) }
  }
  if (url.host === 'api.resend.com') { mails.push(JSON.parse(init.body)); return J({ id: 'mail' }) }
  if (url.host === 'api.razorpay.com') {
    const p = url.pathname.slice(3), b = init.body ? JSON.parse(init.body) : null
    if (p === '/orders') { const o = { id: 'order_' + randomUUID().slice(0, 12), ...b }; orders.set(o.id, o); return J(o) }
    if (p.startsWith('/payment_links')) {
      const [, , lid, what] = p.split('/')
      if (!lid) { for (const k of Object.keys(b)) if (!['amount', 'currency', 'accept_partial', 'reference_id', 'description', 'customer', 'notify', 'reminder_enable', 'notes'].includes(k)) return J({ error: { description: 'extra fields sent' } }, 400); if (b.amount < 100 || b.reference_id.length > 40) return J({ error: { description: 'bad' } }, 400); const l = { id: 'plink_' + randomUUID().slice(0, 12), short_url: 'https://rzp.io/rzp/' + randomUUID().slice(0, 8), status: 'created', payments: null, ...b }; plinks.set(l.id, l); return J(l) }
      const l = plinks.get(lid); if (!l) return J({ error: { description: 'The id provided does not exist' } }, 400)
      if (what === 'cancel') { if (l.status !== 'created') return J({ error: { description: 'cannot cancel or expire an already paid/partially paid link' } }, 400); l.status = 'cancelled' }
      return J(l)
    }
    const [, , id, act] = p.split('/'), pay = pays.get(id); if (!pay) return J({ error: { description: 'no' } }, 400); if (act === 'capture') pay.status = 'captured'; return J(pay)
  }
  if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') return real(input, init)
  unknown.push(url.href); throw new Error('blocked ' + url.host)
}
export const sign = (secret, text) => createHmac('sha256', secret).update(text).digest('hex')
