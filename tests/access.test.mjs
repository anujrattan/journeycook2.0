// Who can open which record, and which documents a customer can see.
import { load, handle, db, env } from './app.mjs'
const routes = await load(); const { T, mails } = db
let ok = 0, bad = 0, ip = 1
const is = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)) } }
function client() { const jar = {}, me = `10.3.0.${ip++}`; const call = async (method, path, body, extra = '') => { const form = body instanceof FormData; const headers = { Origin: 'https://journeycook.com', 'CF-Connecting-IP': me, Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') + extra }; if (!form) headers['Content-Type'] = 'application/json'; const r = await handle(routes, new Request('https://journeycook.com' + path, { method, body: form ? body : body && JSON.stringify(body), headers })); for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'), at = kv.indexOf('='); jar[kv.slice(0, at)] = kv.slice(at + 1) } const t = await r.text(); let d = t; try { d = JSON.parse(t) } catch {} return { s: r.status, d } }; return call }
let r; const owner = client(), v = client()
await owner('POST', '/api/crm/session', { email: env.CRM_EMAIL, password: env.CRM_PASSWORD })
const hire = async (first, last) => { const email = `${first.toLowerCase()}@example.test`; r = await owner('POST', '/api/crm/staff', { firstName: first, lastName: last, email, designation: 'Advisor', role: 'desk' }); const u = db.users.find((x) => x.email === email); u.app_metadata.desk_must_change = false; u.app_metadata.must_change_password = false; u.password = 'Local-pass-1'; const c = client(); const q = await c('POST', '/api/crm/session', { email, password: 'Local-pass-1' }); is('in ' + first, q.s === 200, q); return c }
const tara = await hire('Tara', 'Desk'), meera = await hire('Meera', 'Kaur')
r = await owner('POST', '/api/crm/staff', { firstName: 'Tara', lastName: 'Desk', email: 'tara2@example.test', designation: 'x', role: 'desk' }); is('same name refused', r.s === 409, r)
for (const f of ['Asha', 'Bina', 'Chand']) await v('POST', '/api/leads', { firstName: f, lastName: 'Rao', email: `${f.toLowerCase()}@example.test`, phone: '9800000001', source: 'journeycook_travel_portal', service_need: 'Travel package enquiry', elapsed: 9000, website: '', additional_data: { lead_type: 'individual', destination: 'Bali' } })
const list = async (c, view) => (await c('GET', '/api/crm', undefined, view ? `; crm_view=${encodeURIComponent(view)}` : '')).d; const names = (d) => d.leads.map((l) => l.firstName).sort().join()
const all = (await list(owner)).leads, by = (f) => all.find((l) => l.firstName === f)
const set = (c, l, o, view) => c('PATCH', '/api/crm', { id: l.id, status: l.status, notes: l.notes, followUpOn: null, priority: 'routine', owner: o, trip: {} }, view)
r = await set(owner, by('Asha'), 'Tara Desk'); is('assign', r.s === 200 && r.d.lead.desk.ownerEmail === 'tara@example.test', r); await set(owner, by('Bina'), 'Meera Kaur')
r = await set(owner, by('Chand'), 'Nobody Here'); is('unknown assignee refused', r.s === 400, r)
is('admin sees all', names(await list(owner)) === 'Asha,Bina,Chand'); is('tara sees own + unassigned', names(await list(tara)) === 'Asha,Chand', names(await list(tara))); is('meera sees own + unassigned', names(await list(meera)) === 'Bina,Chand')
is('view as tara', names(await list(owner, 'tara@example.test')) === 'Asha,Chand'); is('view as meera', names(await list(owner, 'meera@example.test')) === 'Bina,Chand'); is('cookie gives tara nothing', names(await list(tara, 'meera@example.test')) === 'Asha,Chand')
const A = by('Asha').id, B = by('Bina').id
r = await owner('POST', '/api/crm/journey', { id: A, contactEmail: 'asha@example.test', title: 'Bali week', destination: 'Bali' }); is('trip', r.s === 200 || r.s === 201, r)
const form = (o) => { const f = new FormData(); for (const [k, val] of Object.entries({ lead: A, kind: 'flight', shared: 'true', quiet: 'false', also: '0', ...o })) f.set(k, val); if (!f.get('file')) f.set('file', new File(['%PDF secret'], o.name ?? 'flight.pdf', { type: 'application/pdf' })); f.delete('name'); return f }
// ---- a colleague's record is closed every way in
for (const [m, p, b] of [['PATCH', '/api/crm', { id: A, status: 'New', notes: '', followUpOn: null, priority: 'routine', owner: null, trip: {} }], ['POST', '/api/crm/open', { id: A }], ['POST', '/api/crm/inbox', { id: A }], ['POST', '/api/crm/record', { id: A, action: 'archive' }], ['GET', `/api/crm/journey?id=${A}`], ['PATCH', '/api/crm/journey', { id: A, action: 'send_message', text: 'hi' }], ['PATCH', '/api/crm/journey', { id: A, action: 'update_trip', title: 'x' }], ['POST', '/api/crm/journey', { id: A, contactEmail: 'asha@example.test', title: 'x' }], ['POST', '/api/crm/journey/link', { id: A }], ['POST', '/api/crm/journey/file', form({})], ['POST', '/api/crm/journey/image', form({ file: new File(['x'], 'a.png', { type: 'image/png' }) })], ['GET', '/api/crm/contact-file?email=asha@example.test']]) { r = await meera(m, p, b); is(`colleague refused ${m} ${p} ${b?.action ?? ''}`, r.s === 403, r) }
r = await tara('GET', `/api/crm/journey?id=${A}`); is('owner opens it', r.s === 200, r)
// ---- itinerary pictures
const pic = (type = 'image/png', body = 'png') => form({ file: new File([body], 'logo', { type }) })
r = await v('POST', '/api/crm/journey/image', pic()); is('stranger cannot add a picture', r.s === 401, r)
r = await tara('POST', '/api/crm/journey/image', pic('image/svg+xml')); is('drawing files refused', r.s === 400, r); r = await tara('POST', '/api/crm/journey/image', pic('text/html')); is('pages refused', r.s === 400, r)
r = await tara('POST', '/api/crm/journey/image', pic('image/png', 'x'.repeat(4 * 1024 * 1024 + 1))); is('huge picture refused', r.s === 400, r)
r = await tara('POST', '/api/crm/journey/image', pic()); is('picture saved', r.s === 200 && /^own-[0-9a-f-]{36}$/.test(r.d.id), r)
const picture = await v('GET', `/api/trip-image?id=${r.d.id}`); is('picture opens in the itinerary', picture.s === 200 && picture.d === 'png', picture)
// ---- documents
const j = () => T.leads.find((l) => l.id === A).additional_data.journey, doc = (n) => j().documents.find((d) => d.name === n)
let before = mails.length; r = await tara('POST', '/api/crm/journey/file', form({ name: 'guide.pdf', kind: 'guide' })); is('early document allowed', r.s === 200 && mails.length === before + 1, r)
is('a guide does not make it booked', T.leads.find((l) => l.id === A).status !== 'Booked', T.leads.find((l) => l.id === A).status)
for (const id of [doc('guide.pdf').id, `own-${doc('guide.pdf').id}`, `../trips/${A}/${doc('guide.pdf').id}`, `own-${doc('guide.pdf').id}/../../trips/${A}/${doc('guide.pdf').id}`]) { r = await v('GET', `/api/trip-image?id=${encodeURIComponent(id)}`); is('documents stay out of the picture address', r.s === 404, r) }
before = mails.length; r = await tara('POST', '/api/crm/journey/file', form({ name: 'visa.pdf', kind: 'visa', shared: 'false' })); is('kept back, no email', r.s === 200 && mails.length === before && doc('visa.pdf').shared === false, r)
for (const k of ['rail', 'transfer', 'receipt', 'forex', 'terms']) { r = await tara('POST', '/api/crm/journey/file', form({ name: k + '.pdf', kind: k, quiet: 'true' })); is('kind ' + k, r.s === 200, r) } is('quiet batch', mails.length === before)
r = await tara('POST', '/api/crm/journey/file', form({ name: 'last.pdf', kind: 'hotel', also: '5' })); is('one email for the batch', mails.length === before + 1 && JSON.stringify(mails.at(-1)).includes('6 documents'), mails.at(-1))
is('bad kind refused', (await tara('POST', '/api/crm/journey/file', form({ kind: 'nope' }))).s === 400)
const patch = (c, b) => c('PATCH', '/api/crm/journey/file', { lead: A, doc: doc('visa.pdf').id, ...b })
r = await patch(tara, { note: 'Waiting for the balance' }); is('reason saved', r.s === 200 && doc('visa.pdf').note === 'Waiting for the balance' && doc('visa.pdf').shared === false, r); is('colleague cannot share', (await patch(meera, { shared: true })).s === 403)
db.addUser('asha@example.test', 'Asha-pass-1', { journeycook_traveler: true }); const asha = client(); r = await asha('POST', '/api/traveler/session', { action: 'login', email: 'asha@example.test', password: 'Asha-pass-1' }); is('customer in', r.s === 200, r)
const get = (n) => asha('GET', `/api/traveler/file?lead=${A}&doc=${doc(n).id}`)
r = await asha('GET', '/api/traveler/trips'); let seen = JSON.stringify(r.d); is('held file and reason invisible', seen.includes('guide.pdf') && !seen.includes('visa.pdf') && !seen.includes('Waiting for the balance'), seen); is('held file refused by link', (await get('visa.pdf')).s === 404); is('shared file opens', (await get('guide.pdf')).s === 200)
before = mails.length; r = await patch(tara, { shared: true }); is('shared later, one email, reason cleared', r.s === 200 && mails.length === before + 1 && doc('visa.pdf').note === null && doc('visa.pdf').sharedAt, r); is('now opens', (await get('visa.pdf')).s === 200)
await patch(tara, { shared: true }); is('sharing twice sends no second email', mails.length === before + 1); await patch(tara, { shared: false }); is('kept back again closes it', (await get('visa.pdf')).s === 404 && doc('visa.pdf').sharedAt === null)
// ---- who did it, money, handing over
r = await list(tara); const hist = r.leads.find((l) => l.id === A).desk.touches; is('history names the person', JSON.stringify(hist).includes('Tara Desk'), hist)
r = await owner('PATCH', '/api/crm/journey', { id: A, action: 'save_payments', total: 90000, paid: null, payments: [] }); is('price', r.s === 200, r); is('team member cannot set price', (await tara('PATCH', '/api/crm/journey', { id: A, action: 'save_payments', total: 1, payments: [] })).s === 403)
const now = (await list(tara)).leads.find((l) => l.id === A); r = await set(tara, now, 'Meera Kaur'); is('hand over', r.s === 200, r); is('gone from tara', names(await list(tara)) === 'Chand'); is('now with meera', names(await list(meera)) === 'Asha,Bina,Chand')
r = await set(tara, by('Chand'), 'Tara Desk'); is('take an unassigned one', r.s === 200, r); is('others lose it', names(await list(meera)) === 'Asha,Bina')
before = mails.length; r = await owner('PATCH', '/api/crm/journey', { id: A, action: 'send_message', text: 'Hello from us' }); is('reply sent', r.s === 200 && mails.length === before + 1, r); r = await asha('GET', '/api/traveler/trips'); is('customer never sees a staff email', JSON.stringify(r.d).includes('Hello from us') && !JSON.stringify(r.d).includes(env.CRM_EMAIL) && !JSON.stringify(mails.at(-1)).includes(env.CRM_EMAIL), mails.at(-1))
is('nothing called outside', db.unknown.length === 0, db.unknown); console.log(`own: ${ok} passed, ${bad} failed`)
if (bad) process.exitCode = 1
