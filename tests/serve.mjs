// A working copy of the site and CRM on http://127.0.0.1:8788, filled with made-up people. Build first.
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync, statSync } from 'node:fs'
const DIST = process.env.DIST ?? fileURLToPath(new URL('../dist', import.meta.url))
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json', txt: 'text/plain', xml: 'application/xml', woff2: 'font/woff2' }
function page(url) { const path = decodeURIComponent(url.split('?')[0]); for (const f of [path, path + '.html', path.replace(/\/$/, '') + '/index.html', '/index.html']) { const full = DIST + f; if (!f.includes('..') && existsSync(full) && statSync(full).isFile()) return [full, TYPES[full.split('.').pop()] ?? 'application/octet-stream'] } }
import { load, handle, db, env } from './app.mjs'
const store = new Map(); globalThis.caches = { default: { match: async (k) => store.get(k.url ?? String(k))?.clone(), put: async (k, r) => void store.set(k.url ?? String(k), r), delete: async (k) => store.delete(k.url ?? String(k)) } }
const routes = await load(), { T } = db
const today = Date.now(), day = 86400000, iso = (d) => new Date(today - d * day).toISOString().replace('Z', '000+00:00'), ymd = (d) => new Date(today - d * day).toISOString().slice(0, 10)
function client() { const jar = {}; return async (method, path, body) => { const r = await handle(routes, new Request('https://journeycook.com' + path, { method, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: 'https://journeycook.com', 'CF-Connecting-IP': '10.9.9.' + Math.floor(Math.random() * 200), Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') } })); for (const c of r.headers.getSetCookie()) { const kv = c.split(';')[0], at = kv.indexOf('='); jar[kv.slice(0, at)] = kv.slice(at + 1) } const d = await r.json().catch(() => null); if (!r.ok) console.log('seed', path, body?.action, r.status, d?.error); return d } }
const owner = client(), agent = client()
await owner('POST', '/api/crm/session', { email: env.CRM_EMAIL, password: env.CRM_PASSWORD })
const m = await owner('POST', '/api/crm/staff', { firstName: 'Meera', lastName: 'Kaur', email: 'meera@example.test', designation: 'Planner', role: 'desk' })
db.users.find((u) => u.email === 'meera@example.test').password = 'Meera-pass-1'; db.users.find((u) => u.email === 'meera@example.test').app_metadata.must_change_password = false
await agent('POST', '/api/crm/session', { email: 'meera@example.test', password: 'Meera-pass-1' })
const put = (key, value) => owner('PUT', '/api/crm/settings', { key, value })
await put('business', { tradeName: 'JourneyCook', legalName: 'Sample Travels Pvt Ltd', address: '12 Sample Road, Sector 9\nChandigarh 160009', stateCode: '04', gstin: '04ABCDE1234F1Z5', phone: '+91 98142 40503', email: 'info@journeycook.com' })
await put('finance', { upiId: 'sample@upi', bankName: 'Sample Bank', accountName: 'Sample Travels Pvt Ltd', accountNumber: '000111222333', ifsc: 'SMPL0000001', taxRate: 5, taxMode: 'inclusive', invoicePrefix: 'JC/', dueDays: 7, sac: '998555', payOnline: true })
const people = [['Asha', 'Rao', 'Bali', 210000, 'instagram', 'winter-reels', 20], ['Kabir', 'Mehta', 'Singapore', 185000, 'google', 'honeymoon', 34], ['Nisha', 'Verma', 'Dubai', 320000, null, null, 52], ['Dev', 'Sharma', 'Vietnam', 142000, 'facebook', 'summer', 75], ['Ira', 'Bose', 'Japan', 0, null, null, 0.3], ['Omar', 'Khan', 'Kerala', 0, 'google', 'honeymoon', 0.2], ['Tara', 'Singh', 'Thailand', 0, null, null, 0.05]]
for (const [i, [f, l, place, , source, campaign, age]] of people.entries()) {
  await client()('POST', '/api/leads', { firstName: f, lastName: l, email: `${f.toLowerCase()}@example.test`, phone: '98000000' + (10 + i), message: `We are two adults looking at ${place} for a week, mid-range hotels.`, source: 'journeycook_travel_portal', service_need: 'Holiday', elapsed: 9000, additional_data: { destination: place, travelers: '2', preferred_month: 'March', origin: { source, medium: source ? 'cpc' : null, campaign, referrer: source ? null : 'google.com', landing: '/packages' } } })
  T.leads.at(-1).created_at = iso(age); T.leads.at(-1).updated_at = iso(age)
}
for (const [i, [f, l, place, total]] of people.slice(0, 4).entries()) {
  const id = T.leads[i].id, email = `${f.toLowerCase()}@example.test`
  await owner('POST', '/api/crm/journey', { id, contactEmail: email, title: `${place} for two`, destination: place })
  if (i < 2) await owner('PATCH', '/api/crm', { id, owner: 'Meera Kaur', status: 'Contacted' })
  const days = [['Arrive', 'Airport pick-up'], ['See the city', 'Guided walk'], ['Free day', 'Beach time']].map(([title, a]) => ({ title, activities: [{ time: '10:00', title: a, note: '' }] }))
  await owner('PATCH', '/api/crm/journey', { id, action: 'propose', days })
  db.addUser(email, 'Traveler-pass-1', { journeycook_traveler: true }, { full_name: `${f} ${l}` })
  const t = client(); await t('POST', '/api/traveler/session', { action: 'login', email, password: 'Traveler-pass-1' }); await t('POST', '/api/traveler/trips', { id, action: 'approve' })
  await owner('PATCH', '/api/crm/journey', { id, action: 'publish_quote', quote: { title: `${place} for two`, summary: 'Six nights in named hotels', includes: 'Hotels\nBreakfast\nTransfers', amount: total, validUntil: null, dmcName: 'Local partner', dmcAmount: Math.round(total * 0.78) } })
  await t('POST', '/api/traveler/trips', { id, action: 'accept_quote' }); await owner('PATCH', '/api/crm/journey', { id, action: 'set_start', start: ymd(-30 - i * 9) })
  await t('POST', '/api/traveler/trips', { id, action: 'send_message', text: 'Can we have a late check-out on the last day?' })
  const content = { customer: { name: `${f} ${l}`, email, phone: '9800000010', address: '4 Garden Lane, Chandigarh', stateCode: i === 1 ? '27' : '04', gstin: '' }, trip: { title: `${place} for two`, destination: place, dates: 'March 2027' }, items: [{ description: `${place} holiday package for two`, quantity: 1, rate: Math.round(total / 2), sac: '998555' }], discount: 0, taxMode: 'inclusive', taxRate: 5, tcsRate: 0 }
  const r = await owner('POST', '/api/crm/finance', { action: 'save_invoice', leadId: id, issueDate: ymd(i * 12), dueDate: ymd(i * 12 - 7), content })
  if (i < 3) await owner('POST', '/api/crm/finance', { action: 'issue_invoice', id: r.invoiceId, expected: T.invoices.at(-1).updated_at, send: true })
  if (i) { const l = await owner('POST', '/api/crm/finance', { action: 'create_link', leadId: id, invoiceId: '', amount: Math.round(total / (i + 1)), purpose: 'Advance', dueDate: '' }); await owner('POST', '/api/crm/finance', { action: 'receive_on_link', id: l.linkId, date: ymd(i * 11), amount: i === 2 ? 20000 : Math.round(total / (i + 1)), mode: 'upi', reference: 'UTR55510' + i }) }
  else { const k = env.RAZORPAY_KEY_ID; env.RAZORPAY_KEY_ID = ''; await t('POST', '/api/traveler/pay', { trip: id, action: 'report', amount: 50000, method: 'upi', reference: 'UTR4410092201', invoice: T.invoices[0].id }); env.RAZORPAY_KEY_ID = k }
}
await owner('POST', '/api/crm/finance', { action: 'save_template', name: 'Standard', isDefault: true, config: {} })
const send = (first, last, extra, more = {}) => client()('POST', '/api/leads', { firstName: first, lastName: last, email: `${first.toLowerCase()}@example.test`, phone: '9811100022', message: 'Please share a plan.', source: 'journeycook_travel_portal', service_need: 'Travel package enquiry', elapsed: 9000, additional_data: extra, ...more })
await send('Harpreet', 'Gill', { form_version: 'groups_v1', lead_type: 'group', group_type: 'Company offsite or conference', destination: 'Goa', group_size: '41 to 80', origin: { source: 'instagram', medium: 'paid', campaign: 'offsites' } }, { service_need: 'Group travel enquiry', company: 'Sample Mills', company_name: 'Sample Mills' })
await send('Kavya', 'Menon', { lead_type: 'tour', package_title: 'Vietnam in November', travelers: '2' })
await send('Old', 'Group', { group_type: 'Wedding or celebration', destination: 'Udaipur', group_size: '81 to 150' })
T.rate_limits.length = 0
http.createServer(async (q, s) => {
  if (q.url.startsWith('/__paid')) { const g = [...db.plinks.values()].at(-1); g.status = 'paid'; g.payments = [{ payment_id: 'pay_' + g.id.slice(6), amount: g.amount, status: 'captured', method: 'upi' }]; return s.end('paid') }
  if (q.url === '/__mails') return s.end(JSON.stringify(db.mails)); if (q.url === '/__db') return s.end(JSON.stringify(T))
  if (!q.url.startsWith('/api/')) { const [f, t] = page(q.url); s.writeHead(200, { 'Content-Type': t }); return s.end(readFileSync(f)) }
  const chunks = []; for await (const c of q) chunks.push(c)
  const headers = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (typeof v === 'string') headers.set(k, v); headers.set('CF-Connecting-IP', '127.0.0.1')
  const r = await handle(routes, new Request('http://' + q.headers.host + q.url, { method: q.method, headers, body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(chunks) })).catch((e) => { console.log(e); return new Response('{"error":"crash"}', { status: 500 }) })
  s.writeHead(r.status, { ...Object.fromEntries(r.headers), ...(r.headers.getSetCookie().length ? { 'set-cookie': r.headers.getSetCookie() } : {}) }); s.end(Buffer.from(await r.arrayBuffer()))
}).listen(8788, '127.0.0.1', () => console.log('ready', T.leads.length, 'leads', T.invoices.length, 'invoices', T.crm_events.length, 'events'))
