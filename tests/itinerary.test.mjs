// The itinerary page: right theme and photos, the desk's times and activities, and nothing the customer must not see.
import { rolldown } from 'rolldown'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), dir = join(root, 'node_modules/.cache/journeycook-tests')
mkdirSync(dir, { recursive: true })
const entry = join(dir, `itinerary-entry-${process.pid}.mjs`), out = join(dir, `itinerary-${process.pid}.mjs`)
writeFileSync(entry, ['src/lib/itineraryHtml.ts', 'src/lib/tripLook.ts', 'src/data/tripLooks.ts', 'src/data/catalog.ts', 'src/lib/tripTemplates.ts', 'shared/journey.ts', 'shared/itinerary.ts'].map((f) => `export * from ${JSON.stringify(join(root, f))}`).join('\n'))
const b = await rolldown({ input: entry, platform: 'node', logLevel: 'silent' }); await b.write({ file: out, format: 'esm', inlineDynamicImports: true }); await b.close()
globalThis.window = { location: { origin: 'https://journeycook.com' } }
const m = await import(pathToFileURL(out).href); rmSync(entry); rmSync(out)
let ok = 0, bad = 0
const is = (name, cond, extra) => { if (cond) ok++; else { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)) } }
const day = (title, activities = [], photo = null) => ({ title, photo, activities: activities.map((a) => ({ id: '', time: null, note: '', ...(typeof a === 'string' ? { title: a } : a) })) })
const text = (destination, title = '', days = []) => ({ destination, title, days, brochure: { cover: null } })
const names = (...a) => m.looksFor(text(...a)).map((l) => l.name).join()
// ---- themes
is('by country', names('Bali, Indonesia') === 'Bali'); is('by city', names('Cape Town') === 'South Africa'); is('region before country', names('Kerala, India') === 'Kerala,India' && names('India: Kerala') === 'Kerala,India')
is('two countries, in the order written', names('Singapore and Bali') === 'Singapore,Bali'); is('from the title', names(null, 'Kyoto in spring') === 'Japan'); is('from the days', names(null, 'Family trip', [day('Ubud')]) === 'Bali')
is('whole words only', names('Umbrella Hotel, Narara') === ''); is('unknown place', names('Iceland') === '' && m.coverFor(text('Iceland')).id === m.HOUSE_LOOK.cover)
is('every package has a theme', m.allTrips().every((p) => names(p.region) !== ''), m.allTrips().filter((p) => names(p.region) === '').map((p) => p.region))
is('photo ids are valid and used once', m.PHOTOS.every((p) => m.photoId(p.id) === p.id) && new Set(m.PHOTOS.map((p) => p.id)).size === m.PHOTOS.length)
is('every photo and cover belongs somewhere', m.PHOTOS.every((p) => p.look === m.HOUSE_LOOK.name || m.LOOKS.some((l) => l.name === p.look)) && m.LOOKS.every((l) => m.PHOTOS.some((p) => p.id === l.cover && p.look === l.name)), m.LOOKS.filter((l) => !m.PHOTOS.some((p) => p.id === l.cover && p.look === l.name)).map((l) => l.name))
// ---- photos per day
const bali = text('Bali', 'Bali week', [day('Arrive', ['Transfer to Ubud']), day('Ubud (Day 2)'), day('Tanah Lot at sunset'), day('Pool day'), day('Beach', [], 'none'), day('Free', [], 'photo-1507525428034-b723cf961d3e'), day('Departure')])
const views = m.dayPhotos(bali), got = views.map((p) => p?.photo.place ?? null)
is('photos follow the places', got[1]?.includes('Ubud') && got[2] === 'Tanah Lot temple' && got[6] === 'From the plane window', got)
is('never twice, none when chosen, own pick wins', new Set(got.filter(Boolean)).size === got.filter(Boolean).length && got[4] === null && views[5]?.photo.id === 'photo-1507525428034-b723cf961d3e', got)
is('other countries stay out', m.dayPhotos(text('Dubai', '', [day('Marina Bay style dinner, like Rome')])).every((p) => !p || p.photo.look === 'Dubai'))
is('a general view is not passed off as the place', views.every((v) => !v || v.named || v.photo.look === 'Bali') && m.dayPhotos(text('Dubai', '', [day('Zzz')]))[0]?.named === false)
// ---- the page
const now = '2026-12-29T00:00:00.000Z'
let journey = m.openJourney(m.emptyJourney(), { contactEmail: 'asha@example.test', title: 'Bali <week>', destination: 'Bali', name: 'Asha Rao', phone: null, days: [] }, now)
journey = { ...journey, quote: { title: 'Secret draft', summary: '', includes: '', amount: 210000, status: 'draft', validUntil: null, dmcName: 'Hidden DMC', dmcAmount: 150000, dmcNote: 'hidden note', responseNote: null } }
const drafts = [{ title: 'Ubud', photo: null, activities: [{ time: '09:30', title: 'Rice terraces', note: 'Wear shoes\n<script>x</script>' }] }]
const business = { tradeName: 'JourneyCook', legalName: 'Example Travel LLP', address: '1 Test Road,\nTestville', phone: '1', email: 'a@example.test' }
const trip = m.previewTrip('id', journey, drafts), html = m.itineraryHtml(trip, { business })
is('unsaved days show, saved trip untouched', trip.days.length === 1 && journey.days.length === 0 && journey.plan.status === 'draft')
is('logo, theme, time, activity, name', ['JC%20-%20No%20bg.png', '#2c6e49', '09:30', 'Rice terraces', 'Asha Rao', 'photo-1715755455989'].every((t) => html.includes(t)))
is('text cannot become code', !html.includes('<script>') && !html.includes('Bali <week>'))
is('no draft quote or supplier', !/Secret|210,?000|2,10,000|150000|1,50,000|Hidden|hidden note/.test(html))
is('no print bar unless asked', !html.includes('window.print') && m.itineraryHtml(trip, { business, toolbar: true }).includes('window.print'))
// ---- saving
const saved = m.saveDays(journey, [{ ...drafts[0], photo: 'photo-1553902000-e036b7d05af5' }, { title: 'B', photo: 'none', activities: [] }, { title: 'C', photo: 'https://evil.example/x.png', activities: [] }]).journey
is('day photo kept, none kept, address refused', saved.days.map((d) => d.photo).join() === 'photo-1553902000-e036b7d05af5,none,', saved.days.map((d) => d.photo))
const back = m.readJourney({ journey: JSON.parse(JSON.stringify(m.updateTripDetails(saved, { brochure: { cover: 'photo-1553902000-e036b7d05af5' } }).journey)) })
is('cover and day photos survive a reload', back.trip?.brochure.cover === 'photo-1553902000-e036b7d05af5' && back.days[0]?.photo === 'photo-1553902000-e036b7d05af5', back.trip)
is('changing the title keeps the design', m.updateTripDetails(back, { title: 'New' }).journey.trip.brochure.cover === 'photo-1553902000-e036b7d05af5')
const own = 'own-11111111-2222-4333-8444-555555555555'
const tidy = m.cleanBrochure({ cover: '"><img src=x>', clientLogo: 'photo-1553902000-e036b7d05af5', style: 'pink', joint: 'yes', hotels: [{ name: 'Test Inn', stars: 99, nights: 2.5 }, { room: 'x' }, 7] })
is('bad design values are refused', tidy.cover === null && tidy.clientLogo === null && tidy.style === 'light' && tidy.joint === false && tidy.hotels.length === 1 && tidy.hotels[0].stars === null && tidy.hotels[0].nights === null, tidy)
is('trips saved before this still open', m.readJourney({ journey: { ...JSON.parse(JSON.stringify(journey)), trip: { ...journey.trip, brochure: undefined } } }).trip.brochure.style === 'light')
// ---- times
for (const [typed, want] of [['7', '07:00'], ['7am', '07:00'], ['0700', '07:00'], ['7:30 PM', '19:30'], ['12 am', '00:00'], ['2-4 pm', '14:00–16:00'], ['11-1 pm', '11:00–13:00'], ['07:00 to 09:00', '07:00–09:00'], ['After lunch', 'After lunch'], ['25:00', '25:00'], ['', null], ['09:30', '09:30']]) is(`time "${typed}"`, m.cleanTime(typed) === want, m.cleanTime(typed))
// ---- pages
const offered = { ...journey, trip: { ...journey.trip, brochure: m.cleanBrochure({ startsOn: '2027-02-27' }) } }, od = m.itineraryHtml(m.previewTrip('id', offered, [{ title: 'A', activities: [] }, { title: 'B', activities: [] }, { title: 'C', activities: [] }]), { business })
is('offered dates show before booking', od.includes('27 February – 1 March 2027') && od.includes('Monday, 1 March 2027') && m.cleanBrochure({ startsOn: '2027-13-40' }).startsOn === null)
is('the photo goes to the day that suits it best', m.dayPhotos(text('Bali', '', [day('Arrive in Ubud'), day('Rice terraces')]))[1].photo.place.includes('rice terraces'))
const pages = (h) => h.split('<section class="page').slice(1), rich = { ...journey, trip: { ...journey.trip, brochure: m.cleanBrochure({ clientLogo: own, joint: true, style: 'dark', kicker: 'Specially curated for', hotels: [{ place: 'Ubud', name: 'Test Inn', stars: 5, nights: 3, room: 'Deluxe', meals: 'Breakfast' }], included: '- Visa\n- Hotels', excluded: 'Tips' }) } }
const two = [{ title: 'Ubud', intro: 'A slow start.', stay: 'Ubud', meals: 'Breakfast', tip: 'Carry cash.', activities: [{ time: '2-4 pm', title: 'Rice terraces', note: '' }] }, { title: 'Departure', activities: [] }]
const doc = m.itineraryHtml(m.previewTrip('id', rich, two), { business }), ps = pages(doc)
is('cover, overview, stay, a page a day, lists, thanks', ps.length === 7 && ps[0].includes('cover') && ps[3].includes('Day 01') && ps[4].includes('Day 02') && ps[5].includes('Not Included') && ps[6].includes('Thank You'), ps.length)
is('customer logo left, joint logo right, on every page', ps.every((p) => p.indexOf(own) > 0 && p.indexOf(own) < p.indexOf('realtycook-journeycook.png')))
is('day details', ['14:00–16:00', 'A slow start.', 'Overnight:</b> Ubud', 'Meals:</b> Breakfast', 'Carry cash.'].every((t) => ps[3].includes(t)))
is('company at the foot, address where it is needed', ps.slice(1).every((p) => p.includes('Example Travel LLP')) && ps.at(-1).includes('1 Test Road, Testville'))
const light = m.itineraryHtml(m.previewTrip('id', { ...rich, trip: { ...rich.trip, brochure: { ...rich.trip.brochure, style: 'light' } } }, two), { business })
is('the light design has the address on every page', pages(light).every((p) => p.includes('Example Travel LLP') && p.includes('1 Test Road, Testville')))
const hello = m.itineraryHtml(m.previewTrip('id', { ...rich, trip: { ...rich.trip, brochure: m.cleanBrochure({ style: 'dark', welcome: 'So glad you are <b>coming</b>.' }) } }, two), { business })
is('a welcome note is shown, and never as code', hello.includes('So glad you are &lt;b&gt;coming') && m.cleanBrochure({ welcome: 'x'.repeat(2000) }).welcome.length === 900)
is('made for a phone', /@media[^{]*max-width: ?820px/.test(doc) && doc.includes('href="#day-1"') && doc.includes('srcset='))
is('no customer logo for a family', !html.includes('class="theirs"') && html.includes('class="ours"'))
const long = [{ title: 'Busy', activities: Array.from({ length: 16 }, (_, i) => ({ time: '09:00', title: `Stop number ${i + 1}`, note: 'With a guide, a long walk and a stop for tea. '.repeat(5) })) }]
const spread = pages(m.itineraryHtml(m.previewTrip('id', journey, long), { business })).filter((p) => p.includes('Stop number'))
is('a long day runs on, with every stop once', spread.length > 1 && Array.from({ length: 16 }, (_, i) => spread.join('').split(`Stop number ${i + 1}<`).length === 2).every(Boolean), spread.length)
is('hotels wait until the days are sent', m.toTravelerTrip('id', rich).brochure.hotels.length === 0 && m.toTravelerTrip('id', rich).brochure.included === '')
console.log(`itinerary: ${ok} passed, ${bad} failed`); if (bad) process.exitCode = 1
