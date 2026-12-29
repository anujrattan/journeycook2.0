// Sign-in, leads, trips, invoices, settings, spam limits, archive and email.
import { load, handle, db, env } from './app.mjs'
const routes = await load(); const { T, users, mails, state } = db
let ok = 0, bad = 0
const is = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)) } }
let ip = 1
function client() {
  const jar = {}; const me = `10.0.0.${ip++}`
  return async (method, path, body, headers = {}) => {
    const r = await handle(routes, new Request('https://journeycook.com' + path, { method, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: 'https://journeycook.com', 'CF-Connecting-IP': me, Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers } }))
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const at = kv.indexOf('='); jar[kv.slice(0, at)] = kv.slice(at + 1) }
    const text = await r.text(); let data; try { data = JSON.parse(text) } catch { data = text } return { s: r.status, d: data, h: r.headers }
  }
}
const enquiry = (over = {}) => ({ firstName: 'Asha', lastName: 'Rao', email: 'asha@example.test', phone: '9800000001', message: 'Hi', source: 'journeycook_travel_portal', service_need: 'Trip', elapsed: 9000, website: '', additional_data: { destination: 'Bali', travelers: '2', origin: { source: 'instagram', medium: 'cpc', campaign: 'winter', landing: '/packages' }, journey: { trip: { title: 'fake' } }, desk: { owner: 'x' } }, ...over })
// ---- enquiries
let v = client(); let r = await v('POST', '/api/leads', enquiry())
is('enquiry saved', r.s === 200 && T.leads.length === 1, r); is('fake trip dropped', !T.leads[0].additional_data.journey && !T.leads[0].additional_data.desk)
is('source kept', T.leads[0].additional_data.origin?.campaign === 'winter'); is('desk mailed with source', mails.at(-1)?.text?.includes('instagram') || JSON.stringify(mails.at(-1)).includes('instagram'), mails.at(-1))
r = await v('POST', '/api/leads', enquiry({ website: 'x' })); is('trap answers but saves nothing', r.s === 200 && T.leads.length === 1)
r = await v('POST', '/api/leads', enquiry({ elapsed: 200 })); is('too fast', r.s === 400 && T.leads.length === 1)
r = await v('POST', '/api/leads', enquiry(), { Origin: 'https://evil.example' }); is('other site refused', r.s === 403)
r = await v('POST', '/api/leads', enquiry({ email: 'nope' })); is('bad email', r.s === 400)
{ const s = client(); let blocked = 0; for (let i = 0; i < 30; i++) if ((await s('POST', '/api/leads', enquiry({ email: `s${i}@example.test`, firstName: 'Spam' }))).s === 429) blocked++; is('flood stopped', blocked === 18, blocked); T.leads.splice(1) }
state.failRate = true; r = await client()('POST', '/api/leads', enquiry({ email: 'later@example.test', firstName: 'Later' })); is('limit outage lets people in', r.s === 200); state.failRate = false
r = await v('POST', '/api/interest', { place: 'Bali', message: 'hello', origin: { source: 'google' } }); is('whatsapp note', r.s === 200 && JSON.stringify(mails.at(-1)).includes('google'))
r = await v('GET', '/api/business'); is('business public', r.s === 200 && r.d.email === 'info@journeycook.com' && !('pan' in r.d), r.d)
// ---- staff
const owner = client(); r = await owner('GET', '/api/crm'); is('crm needs sign-in', r.s === 401)
r = await owner('POST', '/api/crm/session', { email: env.CRM_EMAIL, password: 'wrong' }); is('wrong pw', r.s === 401)
r = await owner('POST', '/api/crm/session', { email: env.CRM_EMAIL, password: env.CRM_PASSWORD }); is('owner in', r.s === 200, r)
const make = async (first, email, role) => (await owner('POST', '/api/crm/staff', { firstName: first, lastName: 'Kaur', email, designation: 'Planner', role }))
r = await make('Meera', 'meera@example.test', 'desk'); const pw1 = r.d.password ?? r.d.temporaryPassword; is('staff made with own password', r.s === 201 && typeof pw1 === 'string' && pw1.length >= 10, r)
const r2 = await make('Ravi', 'ravi@example.test', 'desk'); const pw2 = r2.d.password ?? r2.d.temporaryPassword; is('passwords differ', pw1 !== pw2)
r = await owner('GET', '/api/crm/staff'); is('passwords not listed', !JSON.stringify(r.d).includes(pw1))
const agent = client(); r = await agent('POST', '/api/crm/session', { email: 'meera@example.test', password: pw1 }); is('agent signs in', r.s === 200, r)
r = await agent('GET', '/api/crm'); is('must change first', r.s === 403 || r.s === 401 || r.d.mustChangePassword, r)
r = await agent('PATCH', '/api/crm/session', { password: 'Meera-new-pass-9', currentPassword: pw1, current: pw1, next: 'Meera-new-pass-9', newPassword: 'Meera-new-pass-9' }); if (r.s === 405) r = await agent('PUT', '/api/crm/session', { password: 'Meera-new-pass-9' }); is('agent changes password', r.s === 200, r)
r = await agent('GET', '/api/crm'); is('agent sees crm', r.s === 200 && r.d.leads.length === 2, r)
{ const x = client(); let n = 0; for (let i = 0; i < 12; i++) if ((await x('POST', '/api/crm/session', { email: 'ravi@example.test', password: 'bad' + i })).s === 429) n++; is('password guessing stopped', n >= 4, n) }
// ---- trips and activity
const lead = T.leads[0].id
{ // a lead with only a phone gets its email from the drawer, then can become a trip
  await client()('POST', '/api/leads', enquiry({ email: '', firstName: 'Phoneonly', additional_data: { form_version: 'portal_v1', package_title: null, destination: 'Vietnam' } }))
  const row = T.leads.find((item) => item.first_name === 'Phoneonly'); is('place kept without a ready-made trip', row?.additional_data.destination === 'Vietnam', row)
  r = await owner('PATCH', '/api/crm', { id: row.id, status: 'New', email: 'added@example.test', trip: { month: 'May 2027' } }); is('missing email added', r.s === 200 && r.d.lead.email === 'added@example.test' && r.d.lead.trip.month === 'May 2027' && r.d.lead.trip.destination === 'Vietnam', r)
  r = await owner('PATCH', '/api/crm', { id: row.id, status: 'New', email: '', phone: '' }); is('cannot remove every way to reach them', r.s === 400, r)
  r = await owner('POST', '/api/crm/journey', { id: row.id, contactEmail: 'added@example.test', title: 'Vietnam', destination: 'Vietnam' }); is('then a trip opens', r.s === 200, r)
  T.leads.splice(T.leads.indexOf(row), 1)
}
r = await agent('POST', '/api/crm/journey', { id: lead, contactEmail: 'asha@example.test', title: 'Bali week', destination: 'Bali' }); is('trip opened', r.s === 200, r)
r = await agent('PATCH', '/api/crm', { id: lead, owner: 'Meera Kaur', status: 'Contacted' }); is('trip assigned', r.s === 200, r)
r = await agent('PATCH', '/api/crm/journey', { id: lead, action: 'propose', days: [{ title: 'Arrive', activities: [{ time: '10:00', title: 'Airport pick-up', note: '' }] }] }); is('plan out', r.s === 200, r)
users.push({ ...db.addUser('asha@example.test', 'Asha-pass-1', { journeycook_traveler: true }, { full_name: 'Asha Rao' }) }); users.pop()
const asha = client(); r = await asha('POST', '/api/traveler/session', { action: 'login', email: 'asha@example.test', password: 'Asha-pass-1' }); is('traveler in', r.s === 200, r)
r = await asha('GET', '/api/traveler/trips'); is('traveler trip', r.d.trips?.length === 1, r)
is('traveler greeted by the name on the trip', r.d.trips[0].myProfile?.name === 'Asha Rao', r.d.trips[0].myProfile)
const act = async (action, more = {}) => { r = await asha('POST', '/api/traveler/trips', { id: lead, action, ...more }); is('traveler ' + action, r.s === 200, r) }
r = await agent('PATCH', '/api/crm/journey', { id: lead, action: 'save_days', days: [{ title: 'Arrive', photo: 'photo-1553902000-e036b7d05af5', activities: [{ time: '10:00', title: 'Airport pick-up', note: '' }] }] }); is('day photo saved', r.s === 200, r)
r = await agent('PATCH', '/api/crm/journey', { id: lead, action: 'update_trip', brochure: { cover: 'photo-1537996194471-e657df975ab4', hotels: [{ name: 'Test Inn' }] } }); is('cover saved, title kept', r.s === 200 && r.d.journey?.trip?.title === 'Bali week', r)
r = await asha('GET', '/api/traveler/trips'); is('traveler gets the chosen photos', r.d.trips[0].brochure.cover === 'photo-1537996194471-e657df975ab4' && r.d.trips[0].days[0].photo === 'photo-1553902000-e036b7d05af5' && r.d.trips[0].days[0].activities[0].time === '10:00', r)
await act('approve')
r = await agent('PATCH', '/api/crm/journey', { id: lead, action: 'publish_quote', quote: { title: 'Bali', summary: 'Seven nights', includes: 'Hotels', amount: 210000, validUntil: null, dmcName: 'D', dmcAmount: 150000 } }); is('quote out', r.s === 200, r)
r = await asha('GET', '/api/traveler/trips'); is('supplier cost hidden from traveler', !JSON.stringify(r.d).includes('150000') && JSON.stringify(r.d).includes('210000'))
await act('accept_quote'); await act('send_message', { text: 'Hello desk' })
r = await agent('GET', '/api/crm/activity'); is('agent sees own activity', r.s === 200 && r.d.events.length >= 3 && r.d.paymentsWaiting === 0, r.d.events?.map((e) => e.title))
const ravi = client(); { const row = users.find((u) => u.email === 'ravi@example.test'); row.app_metadata.must_change_password = false; T.rate_limits.length = 0; await ravi('POST', '/api/crm/session', { email: 'ravi@example.test', password: pw2 }) }
r = await ravi('GET', '/api/crm/activity'); is('other agent sees none', r.s === 200 && r.d.events.length === 0, r)
r = await ravi('GET', '/api/crm/activity?scope=all'); is('scope=all is admin only', r.d.events.length === 0)
r = await owner('GET', '/api/crm/activity'); is('owner: assigned trip not in own list', r.d.events.length === 0); r = await owner('GET', '/api/crm/activity?scope=all'); is('owner sees all on ask', r.d.events.length >= 3)
{ const list = (await agent('GET', '/api/crm/activity')).d.events; await agent('POST', '/api/crm/activity', { ids: [list[0].id] }); await agent('POST', '/api/crm/activity', { ids: [list[0].id] }); const l2 = (await agent('GET', '/api/crm/activity')).d.events; is('mark read', l2.filter((e) => e.read).length === 1); r = await ravi('POST', '/api/crm/activity', { ids: [list[1].id] }); is('cannot mark others', T.crm_event_reads.length === 1) }
// ---- money is admin only
for (const [m, p, b] of [['GET', '/api/crm/finance'], ['POST', '/api/crm/finance', { action: 'record_payment' }], ['GET', '/api/crm/settings'], ['PUT', '/api/crm/settings', { key: 'finance', value: {} }], ['GET', '/api/crm/record'], ['GET', '/api/crm/staff']]) { r = await agent(m, p, b); is(`agent refused ${m} ${p}`, r.s === 403, r) }
r = await agent('PATCH', '/api/crm/journey', { id: lead, action: 'save_payments', total: 1, paid: 1, payments: [] }); is('agent cannot change payments', r.s === 403, r)
r = await agent('POST', '/api/crm/record', { id: lead, action: 'delete' }); is('agent cannot delete', r.s === 403)
const put = (key, value) => owner('PUT', '/api/crm/settings', { key, value })
r = await put('business', { gstin: 'BAD' }); is('bad gstin', r.s === 400)
r = await put('business', { tradeName: 'JourneyCook', legalName: 'Test Travels', address: '1 Test Road\nTest City', stateCode: '03', gstin: '03ABCDE1234F1Z5', phone: '+91 98142 40503', email: 'info@journeycook.com' }); is('business saved', r.s === 200, r)
r = await put('finance', { upiId: 'test@bank', bankName: 'Test Bank', accountName: 'Test Travels', accountNumber: '000111222', ifsc: 'TEST0000001', taxRate: 5, taxMode: 'inclusive', invoicePrefix: 'JC/', dueDays: 7, sac: '998555', payOnline: true }); is('finance saved', r.s === 200, r)
r = await v('GET', '/api/business'); is('public never shows bank', r.d.legalName === 'Test Travels' && !JSON.stringify(r.d).includes('000111222'))
const fin = (body) => owner('POST', '/api/crm/finance', body); r = await owner('GET', '/api/crm/finance'); is('finance opens', r.s === 200 && r.d.trips.length === 1 && r.d.trips[0].total === 210000, r.d.trips)
const today = r.d.today
r = await fin({ action: 'save_template', name: 'Standard', isDefault: true, config: {} }); is('template saved', r.d.templates?.length === 1 && r.d.templates[0].isDefault, r)
r = await fin({ action: 'save_template', name: 'Second', isDefault: true, config: {} }); is('one default', r.d.templates.filter((t) => t.isDefault).length === 1)
const content = { items: [{ description: 'Bali package', quantity: 1, rate: 105000, sac: '998555' }], discount: 0, taxRate: 5, tcsRate: 0, buyer: { name: 'Asha Rao', email: 'asha@example.test', address: 'Home', stateCode: '03', gstin: '' }, customer: { name: 'Asha Rao', email: 'asha@example.test', phone: '', address: 'Home', stateCode: '03', gstin: '' }, lines: [{ description: 'Bali package', quantity: 1, rate: 105000, amount: 105000, taxRate: 5, sac: '998555' }], taxMode: 'inclusive', kind: 'tax' }
r = await fin({ action: 'save_invoice', leadId: lead, issueDate: today, dueDate: today, content }); let inv = r.d.invoices?.[0]; is('draft saved', r.s === 200 && inv?.status === 'draft' && inv.total === 105000, r.d.invoices ?? r)
is('draft hidden from traveler', !JSON.stringify((await asha('GET', '/api/traveler/trips')).d).includes(inv.id))
r = await fin({ action: 'issue_invoice', id: inv.id, expected: '2020-01-01T00:00:00Z' }); is('stale issue refused', r.s === 409, r)
r = await fin({ action: 'issue_invoice', id: inv.id, expected: inv.updatedAt, send: true }); inv = r.d.invoices?.[0]; is('issued + mailed', inv?.status === 'issued' && /^JC\/\d\d-\d\d\/0001$/.test(inv.number) && r.d.mailSent, r.d.error ?? inv)
r = await fin({ action: 'save_invoice', id: inv.id, leadId: lead, content, expected: inv.updatedAt }); is('issued cannot be edited', r.s === 409)
r = await fin({ action: 'delete_draft', id: inv.id }); is('issued cannot be removed', r.s === 409)
const liveKey = env.RAZORPAY_KEY_ID; env.RAZORPAY_KEY_ID = '' // direct transfers are only for when Razorpay is off
r = await asha('GET', '/api/traveler/trips'); let trip = r.d.trips[0]; is('traveler sees invoice + ways to pay', trip.billing?.invoices?.length === 1 && JSON.stringify(trip.billing).includes('test@bank'), trip.billing)
r = await asha('GET', `/api/traveler/invoice?trip=${lead}&id=${inv.id}`); is('traveler opens invoice', r.s === 200, r)
r = await client()('GET', `/api/traveler/invoice?trip=${lead}&id=${inv.id}`); is('stranger refused', r.s === 401)
db.addUser('eve@example.test', 'Eve-pass-1234', { journeycook_traveler: true }); const eve = client(); await eve('POST', '/api/traveler/session', { action: 'login', email: 'eve@example.test', password: 'Eve-pass-1234' })
r = await eve('GET', `/api/traveler/invoice?trip=${lead}&id=${inv.id}`); is('other traveler refused', r.s === 404 || r.s === 403, r.s); r = await eve('POST', '/api/traveler/pay', { action: 'report', trip: lead, amount: 5, method: 'upi', reference: 'ABC123456' }); is('other traveler cannot pay', r.s === 404)
const pay = (b) => asha('POST', '/api/traveler/pay', { trip: lead, ...b })
r = await pay({ action: 'report', amount: 5000, method: 'upi', reference: 'x' }); is('needs reference', r.s === 400)
r = await pay({ action: 'report', amount: 999999, method: 'upi', reference: 'UTR0000001' }); is('over balance', r.s === 400)
r = await pay({ action: 'report', amount: 50000, method: 'upi', reference: 'UTR0000001', invoice: inv.id }); is('reported', r.s === 200, r); r = await pay({ action: 'report', amount: 50000, method: 'upi', reference: 'utr0000001' }); is('same reference refused', r.s === 409)
is('not counted yet', !(T.leads[0].additional_data.journey.trip.paid > 0)); r = await agent('GET', '/api/crm/activity'); is('agent does not see money events', !r.d.events.some((e) => e.adminOnly)); r = await owner('GET', '/api/crm/activity'); is('owner sees payment', r.d.paymentsWaiting === 1 && r.d.events.some((e) => e.kind === 'payment_reported'))
r = await owner('POST', '/api/crm/record', { id: lead, action: 'delete' }); is('trip with invoice not deleted', r.s === 409)
const req = T.payment_requests[0]; r = await fin({ action: 'confirm_request', id: req.id }); is('confirmed', r.s === 200 && T.leads[0].additional_data.journey.trip.paid === 50000, r.d.error); r = await fin({ action: 'confirm_request', id: req.id }); is('confirm once', r.s === 409)
r = await pay({ action: 'report', amount: 1000, method: 'bank_transfer', reference: 'NEFT000222' }); r = await fin({ action: 'reject_request', id: T.payment_requests[1].id, note: 'Not in the bank' }); is('rejected + mailed', r.s === 200 && JSON.stringify(mails.at(-1)).includes('Not in the bank'), r)
// online
env.RAZORPAY_KEY_ID = liveKey
r = await pay({ action: 'order', amount: 55000, invoice: inv.id }); is('order', r.s === 200 && r.d.amount === 5500000, r); const order = r.d.order; db.pays.set('pay_1', { id: 'pay_1', order_id: order, amount: 5500000, currency: 'INR', status: 'authorized', method: 'card' })
r = await pay({ action: 'verify', order, payment: 'pay_1', signature: '0'.repeat(64) }); is('forged signature', r.s === 400); r = await pay({ action: 'verify', order, payment: 'pay_1', signature: db.sign(env.RAZORPAY_KEY_SECRET, `${order}|pay_1`) }); is('paid online', r.s === 200 && T.leads[0].additional_data.journey.trip.paid === 105000, r)
const hook = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: db.pays.get('pay_1') } } }); r = await client()('POST', '/api/payments/razorpay', hook, { 'X-Razorpay-Signature': db.sign('hooksecret', hook) }); is('webhook repeat adds nothing', r.s === 200 && T.leads[0].additional_data.journey.payments.length === 2); r = await client()('POST', '/api/payments/razorpay', hook, { 'X-Razorpay-Signature': 'bad' }); is('webhook unsigned', r.s === 401)
r = await pay({ action: 'report', amount: 100, method: 'upi', reference: 'UTR0000009', invoice: inv.id }); is('paid invoice refuses more', r.s === 400, r)
// admin records + refund
r = await fin({ action: 'record_payment', leadId: lead, date: today, amount: 105000, mode: 'upi' }); is('money without a link refused', r.s === 400 && /payment link/.test(r.d.error), r); r = await fin({ action: 'create_link', leadId: lead, invoiceId: '', amount: 105000, purpose: 'Balance', dueDate: '' }); is('link made', r.s === 200 && r.d.linkId, r); r = await fin({ action: 'receive_on_link', id: r.d.linkId, date: today, amount: 105000, mode: 'upi', reference: 'UTR777001' }); is('recorded', r.s === 200 && r.d.trips[0].paid === 210000, r.d.trips ?? r); r = await fin({ action: 'record_payment', leadId: lead, date: today, amount: 10000, mode: 'upi', refund: true }); is('refund', r.d.trips?.[0].paid === 200000, r); r = await fin({ action: 'record_payment', leadId: lead, date: today, amount: 9000000, mode: 'upi', refund: true }); is('refund too big', r.s === 400)
r = await fin({ action: 'cancel_invoice', id: inv.id }); is('cancel needs reason', r.s === 400); r = await fin({ action: 'cancel_invoice', id: inv.id, reason: 'Wrong name' }); is('cancelled', r.d.invoices?.[0].status === 'cancelled', r)
r = await agent('GET', `/api/crm/journey?id=${lead}`); is('agent trip has no money received', r.s === 200 && !JSON.stringify(r.d).includes('200000') && !JSON.stringify(r.d).includes('105000'), r); r = await agent('GET', '/api/crm'); is('agent list has no money received', !JSON.stringify(r.d).includes('200000') && !JSON.stringify(r.d).includes('105000'))
// ---- archive + delete
const other = T.leads.find((l) => l.first_name === 'Later').id
r = await agent('POST', '/api/crm/record', { id: other, action: 'archive' }); is('agent archives', r.s === 200, r); r = await agent('POST', '/api/crm/record', { id: other, action: 'unarchive' }); is('unarchive', r.s === 200)
r = await owner('POST', '/api/crm/record', { id: other, action: 'delete' }); is('soft delete', r.s === 200 && T.leads.some((l) => l.id === other)); r = await owner('GET', '/api/crm'); is('hidden', !r.d.leads.some((l) => l.id === other)); r = await owner('GET', '/api/crm/record'); is('listed as deleted', r.d.leads?.length === 1); r = await owner('POST', '/api/crm/record', { id: other, action: 'restore' }); is('restored', r.s === 200 && (await owner('GET', '/api/crm')).d.leads.some((l) => l.id === other))
// ---- passwords
T.rate_limits.length = 0; let before = mails.length; r = await client()('POST', '/api/traveler/session', { action: 'reset', email: 'nobody@example.test' }); is('reset says same for strangers', r.s === 200 && mails.length === before)
r = await client()('POST', '/api/traveler/session', { action: 'reset', email: 'ravi@example.test' }); is('staff not reset here', mails.length === before)
r = await client()('POST', '/api/traveler/session', { action: 'reset', email: 'asha@example.test' }); const link = JSON.stringify(mails.at(-1)).match(/reset-password\?token=([^"\\<\s]+)/)?.[1]; is('reset mailed', Boolean(link) && mails.length === before + 1, mails.at(-1))
const setpw = (t, p) => client()('POST', '/api/traveler/session', { action: 'set_password', resetToken: decodeURIComponent(t), password: p })
r = await setpw(link, 'short'); is('weak refused', r.s === 400); r = await setpw(link, 'Asha-second-2'); is('reset works', r.s === 200 && r.h.getSetCookie().length > 0, r); r = await setpw(link, 'Asha-third-33'); is('link works once', r.s === 400 && r.d.code === 'link_used', r); r = await setpw(link + 'x', 'Asha-third-33'); is('tampered link', r.s === 400)
r = await asha('POST', '/api/traveler/account', { current: 'wrong', password: 'Asha-third-33' }); is('current needed', r.s === 400); r = await asha('POST', '/api/traveler/account', { current: 'Asha-second-2', password: 'Asha-third-33' }); is('changed', r.s === 200, r); r = await client()('POST', '/api/traveler/session', { action: 'login', email: 'asha@example.test', password: 'Asha-third-33' }); is('new password works', r.s === 200)
is('nothing called outside', db.unknown.length === 0, db.unknown)
console.log(`${ok} passed, ${bad} failed`)
if (bad) process.exitCode = 1
