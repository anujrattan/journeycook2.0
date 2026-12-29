import { HOUSE_LOOK } from '../data/tripLooks'
import { saveDays, shiftDate, type DayDraft } from '../../shared/itinerary'
import { toTravelerTrip, type Journey, type TravelerTrip } from '../../shared/journey'
import { brand } from '../config/brand'
import type { PublicBusiness } from './business'
import { activityIcon, icon, type ItineraryIcon } from './itineraryIcons'
import { longDate, rupees } from './tripFormat'
import { closingPhoto, coverFor, dayPhotos, looksFor, moreViews, photoUrl } from './tripLook'

/**
 * The itinerary: cover, overview, hotels, one page per day, what is included, and a closing page.
 * The desk's preview, the desk's print and the customer's copy are all this document.
 *
 * On paper and wide screens these are A4 pages. On a phone, where most customers open it, the same
 * parts run on as one scroll with a bar of days at the top.
 *
 * Two designs share the content: "light" is ivory with the destination's colours, "dark" is brown and gold
 * with script headings. Sizes in millimetres below are used to decide what fits on a page, so keep them in
 * step with the styles.
 */

export type PartyRow = { name: string; role: string; contact: string; meal: string; room: string }

type Options = {
  business: PublicBusiness
  /** A print button at the top, for when it opens in its own window. */
  toolbar?: boolean
  /** Contact, meal and room of each traveler. The desk's copy only. */
  party?: PartyRow[]
}

type Day = TravelerTrip['days'][number]

function esc(value: string | null | undefined): string {
  return (value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
}

const lines = (value: string | null | undefined) => esc(value).replaceAll('\n', '<br />')
const list = (value: string | null | undefined) => (value ?? '').split('\n').map((line) => line.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean)
const plural = (count: number, one: string) => `${count} ${one}${count === 1 ? '' : 's'}`
const site = (path: string) => new URL(path, window.location.origin).toString()
const picture = (id: string, width: number) => esc(id.startsWith('own-') ? site(photoUrl(id, width)) : photoUrl(id, width))

function format(iso: string | null, options: Intl.DateTimeFormatOptions): string {
  if (!iso) return ''
  const date = new Date(`${iso}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(date)
}

/** "17 – 22 December 2026", or both months when they differ. */
function dateSpan(start: string | null, end: string | null): string {
  if (!start) return ''
  if (!end || end === start) return longDate(start) ?? ''
  const [from, to] = [start, end].map((day) => format(day, { month: 'long', year: 'numeric' }))
  if (from === to) return `${format(start, { day: 'numeric' })} – ${format(end, { day: 'numeric', month: 'long', year: 'numeric' })}`
  return `${format(start, start.slice(0, 4) === end.slice(0, 4) ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' })} – ${format(end, { day: 'numeric', month: 'long', year: 'numeric' })}`
}

/**
 * What the customer gets if the desk sends it now. Built by the same code as their dashboard,
 * so supplier costs, internal notes, unsent quotes and kept-back files are never in it.
 */
export function previewTrip(id: string, journey: Journey, drafts: DayDraft[] | null): TravelerTrip {
  const saved = drafts ? saveDays(journey, drafts) : { journey }
  const next = 'error' in saved ? journey : saved.journey
  const unsent = next.plan.status === 'draft' || next.plan.status === 'changes_requested'
  return toTravelerTrip(id, unsent ? { ...next, plan: { ...next.plan, status: 'proposed' } } : next)
}

/** How tall some text is in millimetres, a little on the generous side so nothing runs off a page. */
const tall = (text: string, perLine: number, line: number) => text.split('\n').reduce((sum, part) => sum + Math.max(1, Math.ceil(part.length / perLine)) * line, 0)

/** Shares items out over pages. `room` is what the first page has left, `next` what every page after it has. */
function split<T>(items: T[], height: (item: T) => number, room: number, next: number): T[][] {
  const pages: T[][] = [[]]
  let left = room
  for (const item of items) {
    const need = height(item)
    if (need > left && pages.at(-1)!.length) {
      pages.push([])
      left = next
    }
    pages.at(-1)!.push(item)
    left -= need
  }
  return pages
}

/** Puts the offered dates on a trip that has none of its own yet. */
function withDates(trip: TravelerTrip): TravelerTrip {
  const start = trip.brochure.startsOn
  if (trip.start || !start || !trip.days.length) return trip
  const days = trip.days.map((day, index) => ({ ...day, date: shiftDate(start, index) }))
  return { ...trip, start, end: days.at(-1)!.date, days }
}

const DOTS = '<svg class="dots" viewBox="0 0 34 4" aria-hidden="true"><circle cx="2" cy="2" r="2" /><circle cx="12" cy="2" r="2" /><circle cx="22" cy="2" r="2" /><circle cx="32" cy="2" r="2" /></svg>'

/** Specks of gold light on the dark pages: across, down and size, on a page of 210 by 297. */
const GLOW = [[23, 4, 2.2], [34, 7, 2], [89, 21, 2.2], [138, 42, 2], [198, 77, 1.6], [12, 124, 1.8], [177, 143, 1.6], [14, 157, 2.3], [146, 153, 1.7], [107, 167, 2], [202, 171, 1.2], [206, 197, 1.3], [15, 206, 2.4], [38, 227, 1.8], [56, 234, 2.2], [30, 259, 1.9], [207, 253, 2], [20, 269, 1.7], [37, 295, 1.6], [175, 48, 1.2]]
const SPECKS = `<svg class="specks" viewBox="0 0 210 297" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${GLOW.map(([x, y, r], index) => `<circle cx="${x}" cy="${y}" r="${r}" opacity="${[0.34, 0.2, 0.27, 0.16][index % 4]}" />`).join('')}</svg>`

const joined = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? ''))

export function itineraryHtml(source: TravelerTrip, { business, toolbar = false, party }: Options): string {
  const trip = withDates(source)
  const look = looksFor(trip)[0] ?? HOUSE_LOOK
  const { brochure } = trip
  const dark = brochure.style === 'dark'
  const cover = coverFor(trip)
  const photos = dayPhotos(trip)
  const nights = trip.days.length - 1
  const lead = trip.party.find((person) => person.role === 'organizer') ?? trip.party[0]
  const dates = dateSpan(trip.start, trip.end)
  const length = trip.days.length ? `${nights > 0 ? `${plural(nights, 'Night')} / ` : ''}${plural(trip.days.length, 'Day')}` : ''
  const contact = { name: brochure.contactName, phone: brochure.contactPhone || business.phone }
  const firm = business.legalName || business.tradeName || brand.name
  const address = list(business.address).map((line) => line.replace(/,$/, '')).join(', ')
  const logo = brochure.joint && brand.jointLogo ? { src: brand.jointLogo.src, alt: brand.jointLogo.label, joint: true } : { src: brand.logo.src, alt: brand.name, joint: false }
  const stays = [...new Set(trip.days.map((day) => day.stay).filter(Boolean))]
  const nightsAt = (stay: string) => trip.days.filter((day) => day.stay === stay).length

  /** Room for content on one page, and how much text fits a line. */
  const room = dark ? 249 : 238
  const chars = dark ? { title: 38, wide: 72, row: 62, note: 70 } : { title: 42, wide: 80, row: 55, note: 62 }
  const line = dark ? 6.5 : 6.1

  const img = (id: string, alt: string, kind: 'full' | 'half' = 'full') => {
    const sizes = id.startsWith('own-') ? '' : ` srcset="${[600, 1000, 1600].map((width) => `${picture(id, width)} ${width}w`).join(', ')}" sizes="(max-width: 820px) ${kind === 'full' ? '100vw' : '50vw'}, ${kind === 'full' ? '175mm' : '90mm'}"`
    return `<img src="${picture(id, 1600)}"${sizes} alt="${esc(alt)}" />`
  }
  const photo = (id: string, caption: string, kind = '') => `<figure class="${kind}">${img(id, caption)}${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`

  const logos = `<div class="logos">
      ${brochure.clientLogo ? `<img class="theirs" src="${picture(brochure.clientLogo, 600)}" alt="${esc(lead?.name ?? 'Customer')} logo" />` : '<span></span>'}
      <img class="${logo.joint ? 'joint' : 'ours'}" src="${esc(site(logo.src))}" alt="${esc(logo.alt)}" />
    </div>`
  const mark = `<img class="mark" src="${esc(site(brand.mark))}" alt="" />`
  const foot = (number: number | null) =>
    dark
      ? `<div class="foot"><span class="firm">${esc(firm)}</span>${number ? `<span class="number">${String(number).padStart(2, '0')}</span>` : ''}${mark}</div>`
      : `<div class="foot">${mark}<span class="firm">${esc(firm)}</span><span class="where">${esc(address)}${address ? '<br />' : ''}${esc(business.phone)}</span></div>`

  const shown = [cover.id, ...photos.flatMap((view) => (view ? [view.photo.id] : []))]
  const last = closingPhoto(trip, shown).id
  shown.push(last)
  let before: string[] = []
  /** A row of photos for the foot of a page that would end half empty. */
  const gallery = (left: number, count: number, day: Day | null = null, beside: string[] = []) => {
    if (left < 52) return ''
    const views = moreViews(trip, day, shown, count, [cover.id, last, ...beside, ...before])
    if (!views.length) return ''
    before = views.map((view) => view.id)
    shown.push(...before)
    return `<div class="gallery n${views.length}" style="--tall: ${Math.round(Math.min(day ? 46 : 92, left - 8))}mm">${views.map((view) => `<figure>${img(view.id, '', views.length > 1 ? 'half' : 'full')}</figure>`).join('')}</div>`
  }

  let count = 1
  const stops: { id: string; label: string }[] = []
  /** `stop` puts the page in the bar of links on a phone. */
  const page = (body: string, kind = '', stop?: { id: string; label: string }) => {
    count += 1
    if (stop) stops.push(stop)
    return `<section class="page ${kind}"${stop ? ` id="${stop.id}"` : ''}>
    ${dark ? SPECKS : ''}
    ${logos}
    <div class="body">${body}</div>
    ${foot(count)}
  </section>`
  }
  const heading = (text: string) => `<h2>${esc(text)}</h2><i class="rule"></i>`
  const headingHeight = 21

  // ---- cover
  const subtitle = brochure.subtitle || (trip.destination && !trip.title.toLowerCase().includes(trip.destination.toLowerCase()) ? trip.destination : '')
  const highlights = (brochure.highlights || stays.join(', ')).split(/\s*[,•\n]\s*/).filter(Boolean)
  const front = `<section class="page cover">
    <img class="back" src="${picture(cover.id, 2000)}"${cover.id.startsWith('own-') ? '' : ` srcset="${[900, 1400, 2000].map((width) => `${picture(cover.id, width)} ${width}w`).join(', ')}" sizes="(max-width: 820px) 150vw, 320mm"`} alt="${esc(cover.place)}" />
    ${logos}
    <div class="title">
      ${dark ? '' : DOTS}
      ${brochure.kicker ? `<p class="kicker">${esc(brochure.kicker)}</p>` : ''}
      <h1${trip.title.length > 34 ? ' class="long"' : trip.title.length > 20 ? ' class="mid"' : ''}>${esc(trip.title)}</h1>
      ${subtitle ? `<p class="sub">${esc(subtitle)}</p>` : ''}
      ${dark ? DOTS : ''}
      ${length ? `<p class="length">${esc(length)}</p>` : ''}
      <p class="dates">${esc(dates || 'Dates to be confirmed')}</p>
      ${highlights.length ? `<p class="places">${highlights.map((item) => `<span>${esc(item)}</span>`).join(' <b>•</b> ')}</p>` : ''}
      <i class="rule"></i>
      <p class="contact">${esc([contact.name, contact.phone].filter(Boolean).join(', '))}</p>
    </div>
    ${foot(null)}
  </section>`

  // ---- welcome, overview and the days at a glance
  const facts = (
    [
      ['users', 'Prepared for', lead?.name ?? ''],
      ['calendar', 'Travel dates', dates || 'To be confirmed'],
      ['clock', 'Duration', length],
      ['map-pin', stays.length > 1 ? 'Destinations' : 'Destination', stays.length > 1 ? stays.map((stay) => `${stay} (${plural(nightsAt(stay), 'night')})`).join(', ') : (trip.destination ?? stays[0] ?? '')],
      ['users', 'Travelers', trip.party.length > 1 ? String(trip.party.length) : ''],
      ['bed-double', 'Stay', joined([...new Set(brochure.hotels.map((hotel) => (hotel.stars ? `${hotel.stars}-star` : '')).filter(Boolean))]) + (brochure.hotels.some((hotel) => hotel.stars) ? (brochure.hotels.length > 1 ? ' hotels' : ' hotel') : '')],
    ] satisfies [ItineraryIcon, string, string][]
  ).filter((fact) => fact[2])
  const factHeight = Math.ceil(facts.length / 2) * (dark ? 20 : 15.4)
  const overview = `${heading('Trip Overview')}<dl class="facts">${facts.map(([name, label, value]) => `<div>${dark ? icon(name) : ''}<dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`

  const places = joined(stays.length ? stays : trip.destination ? [trip.destination] : [])
  const sights = brochure.highlights ? highlights.filter((item) => !stays.includes(item) && item !== trip.destination) : []
  const welcomeText =
    brochure.welcome ||
    `Get ready for ${trip.days.length === 1 ? 'a day' : `${trip.days.length} days`}${places ? ` in ${places}` : ''}${sights.length > 1 ? `, with ${joined(sights.slice(0, 5))} along the way` : ''}.\n\nThe pages that follow set out each day, with its timings, activities and stay.`
  const welcomeTitle = trip.destination ? `Welcome to ${trip.destination}` : 'Welcome'
  const opening: string[] = []
  // The dark design always opens with a welcome. The light one does when the desk has written it.
  if (trip.days.length && (dark || brochure.welcome)) {
    const beside = moreViews(trip, null, shown, 1, [cover.id, last])[0]?.id ?? last
    shown.push(beside)
    const words = `<div class="words"><p>${esc(welcomeText).replace(/\n\s*\n/g, '</p><p>').replaceAll('\n', '<br />')}</p></div>`
    opening.push(page(`${heading(welcomeTitle)}<div class="welcome">${photo(beside, '')}${words}</div>${dark ? DOTS : ''}${overview}`, '', { id: 'overview', label: 'Overview' }))
  }
  const listed = opening.length === 0

  // ---- hotels
  const townPhotos = new Set<string>()
  const hotelPhotos = brochure.hotels.map((hotel) => {
    if (hotel.photo) return { id: hotel.photo, caption: '' }
    const town = { title: hotel.place, activities: [] }
    const found = dayPhotos({ destination: trip.destination, title: '', days: [town], brochure: { cover: cover.id } })[0]
    // Without one, any view of the destination that does not belong to another town on this trip.
    const elsewhere = stays.filter((stay) => stay !== hotel.place).map((stay) => stay.toLowerCase())
    const view = found?.named ? found.photo : moreViews(trip, null, shown, 12, [cover.id, last]).find((item) => !elsewhere.some((stay) => [item.place, ...item.words].join('|').toLowerCase().includes(stay)))
    if (!view || townPhotos.has(view.id)) return null
    townPhotos.add(view.id)
    shown.push(view.id)
    return { id: view.id, caption: view.place }
  })
  const borrowed = brochure.hotels.some((hotel, index) => !hotel.photo && hotelPhotos[index])
  const hotelHeight = dark ? 78 : 72
  const hotelGroups = split(brochure.hotels.map((hotel, index) => ({ hotel, view: hotelPhotos[index] })), ({ view }) => (view ? hotelHeight : 50), room - headingHeight, room - headingHeight).filter((group) => group.length)
  const hotelRoom = (group: (typeof hotelGroups)[number]) => group.reduce((sum, item) => sum + (item.view ? hotelHeight : 50), 0) + (borrowed ? 10 : 0)
  const hotelBody = (group: (typeof hotelGroups)[number], part: number) => `${heading(part === 0 ? 'Your Stay' : 'Your Stay, continued')}
      <div class="hotels">${group
        .map(({ hotel, view }) => {
          const stars = hotel.stars ? `<p class="stars"><span aria-hidden="true">${'★'.repeat(hotel.stars)}</span> ${hotel.stars}-star property</p>` : ''
          const town = hotel.place && hotel.name ? `<p class="town">${esc(hotel.place)}</p>` : ''
          const items = ([['bed-double', hotel.room], ['moon', hotel.nights ? plural(hotel.nights, 'night') : ''], ['coffee', hotel.meals]] satisfies [ItineraryIcon, string][]).filter((item) => item[1])
          return `<article${view ? '' : ' class="plain"'}>${view ? photo(view.id, view.caption) : ''}<div>${dark ? stars + town : town}<h3>${esc(hotel.name || hotel.place)}</h3>${dark ? '' : stars}<ul>${items.map(([name, text]) => `<li>${icon(name)}${esc(text)}</li>`).join('')}</ul></div></article>`
        })
        .join('')}</div>${part === hotelGroups.length - 1 && borrowed ? '<p class="small">Photos with a caption show the destination, not the hotel.</p>' : ''}`

  const glanceHeight = ({ day }: { day: Day }) => (dark ? 6.4 : 7) + Math.max(tall(day.title, dark ? 38 : 52, 6.2) + (!dark && day.stay ? 5 : 0), day.date && !dark ? 10.4 : 6.2)
  // Two or three towns make a route worth drawing.
  const legs = trip.days.reduce<{ stay: string; nights: number }[]>((all, day) => {
    if (!day.stay) return all
    if (all.at(-1)?.stay === day.stay) all.at(-1)!.nights += 1
    else all.push({ stay: day.stay, nights: 1 })
    return all
  }, [])
  const route = dark && legs.length > 1 && legs.length < 4 ? `<ol class="route">${legs.map((leg) => `<li><span>${esc(plural(leg.nights, 'night'))}</span><strong>${esc(leg.stay)}</strong></li>`).join('')}</ol>` : ''
  const glanceRoom = [room - headingHeight - (listed ? headingHeight + factHeight + 9 : 0) - (route ? 26 : 0) - (dark ? 10 : 0), room - headingHeight - (dark ? 10 : 0)]
  const glance = split(trip.days.map((day, index) => ({ day, index })), glanceHeight, glanceRoom[0]!, glanceRoom[1]!)
  let hotelsPlaced = false
  if (trip.days.length) {
    glance.forEach((rows, part) => {
      const end = part === glance.length - 1
      const left = glanceRoom[Math.min(part, 1)]! - rows.reduce((sum, row) => sum + glanceHeight(row), 0)
      // A short list of hotels goes under the days. A longer one gets its own page.
      const under = end && hotelGroups.length === 1 && left > headingHeight + hotelRoom(hotelGroups[0]!) + 10
      if (under) hotelsPlaced = true
      opening.push(
        page(
          `${part === 0 && listed ? overview : ''}${heading(part === 0 ? 'Your Journey at a Glance' : 'Your Journey, continued')}${part === 0 ? route : ''}
        ${dark ? '<div class="glance-head"><span>Day</span><span>Stay</span><span>Highlights</span></div>' : ''}<ol class="glance">${rows
          .map(({ day, index }) => {
            const when = day.date ? (dark ? format(day.date, { weekday: 'short', day: 'numeric', month: 'short' }) : `${format(day.date, { day: 'numeric', month: 'short' })} (${format(day.date, { weekday: 'short' })})`) : ''
            const title = `<strong>${esc(day.title || `Day ${index + 1}`)}</strong>`
            const label = `<div><b>Day ${dark ? String(index + 1).padStart(2, '0') : index + 1}</b>${when ? `<span>${esc(when)}</span>` : ''}</div>`
            return `<li>${label}${dark ? `<span class="stay">${esc(day.stay)}</span>${title}` : `<div>${title}${day.stay ? `<span>Overnight: ${esc(day.stay)}</span>` : ''}</div>`}</li>`
          })
          .join('')}</ol>${under ? `<div id="stay" class="under">${hotelBody(hotelGroups[0]!, 0)}</div>` : end ? gallery(left, 2) : ''}`,
          '',
          part === 0 ? (listed ? { id: 'overview', label: 'Overview' } : { id: 'glance', label: 'At a glance' }) : undefined,
        ),
      )
      if (under) stops.push({ id: 'stay', label: 'Stay' })
    })
  }

  const hotels = hotelsPlaced
    ? []
    : hotelGroups.map((group, part) =>
        page(`${hotelBody(group, part)}${part === hotelGroups.length - 1 ? gallery(room - headingHeight - hotelRoom(group) - 8, 2) : ''}`, '', part === 0 ? { id: 'stay', label: 'Stay' } : undefined),
      )

  // ---- days
  const days = trip.days.flatMap((day, index) => {
    const view = photos[index]
    const title = day.title || `Day ${index + 1}`
    const number = `Day ${String(index + 1).padStart(2, '0')}`
    const when = format(day.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    const timed = day.activities.some((item) => item.time)
    const head = (more: boolean) => {
      const name = `<h2 class="day-title${title.length > (dark ? 34 : 60) ? ' long' : ''}">${esc(title)}${more ? ', continued' : ''}</h2>`
      return dark ? `<p class="badge">${number}</p>${name}${when ? `<p class="date">${esc(when)}</p>` : ''}` : `<p class="when"><b>${number}</b>${when ? `<span>${esc(when)}</span>` : ''}</p>${name}<i class="rule"></i>`
    }
    const strip = [
      day.stay ? `<span>${dark ? icon('moon') : ''}<b>Overnight:</b> ${esc(day.stay)}</span>` : '',
      day.meals ? `<span>${dark ? icon('utensils') : ''}<b>Meals:</b> ${esc(day.meals)}</span>` : '',
    ].join('')
    const tip = day.tip ? `<div class="tip"><b>Please note</b><p>${lines(day.tip)}</p></div>` : ''

    const rowHeight = (tight: boolean) => (item: Day['activities'][number]) => (dark ? (tight ? 3 : 5) : tight ? 3.8 : 6) + tall(dark ? `${item.time ?? ''}  ${item.title}` : item.title, chars.row, 5.8) + (item.note ? tall(item.note, chars.note, 5.2) : 0)
    const headHeight = (dark ? 25 : 15) + tall(title, chars.title, dark ? 12 : 9.8)
    const extras = (strip ? (dark ? 14 : 10.5) : 0) + (tip ? (dark ? 21 : 18) + tall(day.tip, chars.wide, 5.4) : 0)
    const tableHead = dark ? 0 : 14
    const introHeight = day.intro ? tall(day.intro, chars.wide, line) + 6 : 0
    const total = (tight: boolean) => day.activities.reduce((sum, item) => sum + rowHeight(tight)(item), 0)
    // The photo is never shorter than 64 mm. Rows close up before a day runs on to a second page.
    const most = room - headHeight - (view ? 68 : 0) - introHeight - tableHead - extras - (dark ? 11 : 0)
    const tight = total(false) > most
    const pages = split(day.activities, rowHeight(tight), most, room - headHeight - tableHead - extras)

    // Photo and intro side by side when that still leaves a page worth filling, as a wide photo otherwise.
    const beside = dark && Boolean(view && day.intro)
    const besideHeight = Math.max(66, tall(day.intro, 32, line))
    const left = pages.length > 1 ? 0 : room - headHeight - (beside ? besideHeight : (view ? 68 : 0) + introHeight) - tableHead - extras - total(tight) - (dark ? 14 : 4)
    const row = left > (dark ? 52 : 122) ? gallery(left, 2, day, view ? [view.photo.id] : []) : ''
    const wide = !beside || (!row && left > 50)
    const hero = view ? photo(view.photo.id, view.named ? view.photo.place : '') : ''
    const intro = day.intro ? `<p class="intro">${lines(day.intro)}</p>` : ''
    const top = wide ? hero + intro : `<div class="beside">${hero}${intro}</div>`

    const plan = (rows: Day['activities'], end: boolean) =>
      `<div class="plan${tight ? ' tight' : ''}">${rows.length && !dark ? `<div class="plan-head">${timed ? '<span class="time">Time</span><span>Programme</span>' : '<span>Activities</span>'}</div>` : ''}${
        rows.length
          ? `<ol>${rows
              .map((item) => {
                const note = item.note ? `<em>${lines(item.note)}</em>` : ''
                const time = item.time ? `<b class="time">${esc(item.time)}</b>` : ''
                return dark ? `<li><i class="disc">${icon(activityIcon(item.title))}</i><div>${time}<strong>${esc(item.title)}</strong>${note}</div></li>` : `<li>${timed ? time || '<b class="time"></b>' : '<i class="dot"></i>'}<div><strong>${esc(item.title)}</strong>${note}</div></li>`
              })
              .join('')}</ol>`
          : ''
      }${end && strip ? `<p class="strip">${strip}</p>` : ''}</div>`
    return pages.map((rows, part) => {
      const end = part === pages.length - 1
      return page(
        `${head(part > 0)}${part === 0 ? top : ''}${part === 0 && dark && (rows.length || strip) ? DOTS : ''}${rows.length || day.intro ? '' : '<p class="intro">This day is still open.</p>'}${rows.length || (end && strip) ? plan(rows, end) : ''}${end ? tip + row : ''}`,
        part > 0 ? 'day more' : 'day',
        part === 0 ? { id: `day-${index + 1}`, label: `Day ${index + 1}` } : undefined,
      )
    })
  })

  // ---- price and payments
  const money = [
    trip.quote
      ? `${heading('Package Price')}<div class="price"><p>${esc(rupees(trip.quote.amount) ?? 'To be confirmed')}</p><span>${esc([trip.quote.title, trip.quote.validUntil ? `valid until ${longDate(trip.quote.validUntil)}` : ''].filter(Boolean).join(', '))}</span>${trip.quote.summary ? `<span>${lines(trip.quote.summary)}</span>` : ''}</div>`
      : '',
    trip.total !== null || trip.payments.length
      ? `${heading('Payments')}<dl class="facts three">${[
          ['Total', rupees(trip.total) ?? '—'],
          ['Paid', rupees(trip.paid) ?? '₹0'],
          ['Balance', trip.balance === null ? '—' : trip.balance <= 0 ? 'Settled' : (rupees(trip.balance) ?? '—')],
        ].map(([label, value]) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`
      : '',
  ].join('')
  const moneyHeight = (trip.quote ? headingHeight + 40 + tall(trip.quote.summary, chars.wide, line) : 0) + (trip.total !== null || trip.payments.length ? headingHeight + 26 : 0)

  // ---- what is included
  const lists = [
    { title: 'What’s Included', kind: 'yes', items: list(brochure.included || trip.quote?.includes) },
    { title: 'Not Included', kind: 'no', items: list(brochure.excluded) },
  ].filter((group) => group.items.length)
  const terms: string[] = []
  let priced = false
  const addTerms = (body: string, left: number, end: boolean) => {
    const fits = end && moneyHeight > 0 && left > moneyHeight + 6
    if (fits) priced = true
    terms.push(page(body + (fits ? money : '') + gallery(left - (fits ? moneyHeight : 0), dark ? 3 : 2), '', terms.length ? undefined : { id: 'included', label: 'Included' }))
  }
  if (dark && lists.length) {
    // Two boxes side by side, or one across the page.
    const perLine = lists.length > 1 ? 30 : 68
    const height = (item: string) => 2.8 + tall(item, perLine, 5.7)
    const boxes = lists.map((entry) => split(entry.items, height, room - headingHeight - 34, room - headingHeight - 34))
    const pages = Math.max(...boxes.map((box) => box.length))
    for (let part = 0; part < pages; part += 1) {
      const used = Math.max(...boxes.map((box) => (box[part] ?? []).reduce((sum, item) => sum + height(item), 0)))
      const body = lists.map((entry, at) => (boxes[at]![part]?.length ? `<div class="box ${entry.kind}"><h3>${esc(entry.title)}</h3><ul>${boxes[at]![part]!.map((item) => `<li>${icon(entry.kind === 'yes' ? 'check' : 'x')}<span>${esc(item)}</span></li>`).join('')}</ul></div>` : '')).join('')
      addTerms(`${heading(part === 0 ? 'Inclusions & Exclusions' : 'Inclusions & Exclusions, continued')}<div class="boxes">${body}</div>`, room - headingHeight - 34 - used, part === pages - 1)
    }
  } else if (lists.length) {
    const rows = lists.flatMap((group) => group.items.map((item, index) => ({ group, item, first: index === 0 })))
    const height = ({ item, first }: (typeof rows)[number]) => 4.2 + tall(item, 68, 5.6) + (first ? headingHeight + 16 : 0)
    let pages = split(rows, height, room, room)
    // A price that has no room left takes "Not Included" along to its own page, so neither page is left thin.
    const used = pages.at(-1)!.reduce((sum, row) => sum + height(row), 0)
    if (moneyHeight && room - used <= moneyHeight + 6 && pages.length === 1 && lists.length > 1) pages = lists.map((entry) => rows.filter((row) => row.group === entry))
    pages.forEach((group, part) =>
      addTerms(
        lists
          .map((entry) => {
            const items = group.filter((row) => row.group === entry)
            return items.length ? `${heading(items[0]!.first ? entry.title : `${entry.title}, continued`)}<ul class="card ${entry.kind}">${items.map((row) => `<li><i class="dot"></i>${esc(row.item)}</li>`).join('')}</ul>` : ''
          })
          .join(''),
        room - group.reduce((sum, row) => sum + height(row), 0),
        part === pages.length - 1,
      ),
    )
  }

  // ---- payments page and the desk's list of travelers
  const costs = money && !priced ? [page(money + gallery(room - moneyHeight, 1), '', { id: 'price', label: 'Price' })] : []
  const people = party?.length
    ? split(party, (row) => 6 + Math.max(tall(row.contact, 26, 5), tall(row.name, 18, 5), tall(row.room, 12, 5), tall(row.meal, 11, 5)), room - 40, room - 40).map((group) =>
        page(`${heading('Travelers')}<table class="people"><thead><tr><th>Name</th><th>Role</th><th>Contact</th><th>Meal</th><th>Room</th></tr></thead><tbody>${group.map((row) => `<tr>${[row.name, row.role, row.contact, row.meal, row.room].map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`),
      )
    : []

  // ---- closing page
  const plate = `<div class="plate"><img src="${esc(site(logo.src))}" alt="" /></div>`
  const ask = `<div class="ask"><h3>For any queries</h3>${contact.name ? `<p><strong>${esc(contact.name)}</strong></p>` : ''}<p class="call">${dark ? icon('phone') : ''}<a href="tel:${esc(contact.phone.replace(/[^\d+]/g, ''))}">${esc(contact.phone)}</a></p>${business.email ? `<p><a href="mailto:${esc(business.email)}">${esc(business.email)}</a></p>` : ''}${dark ? `<p class="small">${esc([firm, address].filter(Boolean).join(', '))}</p>` : ''}</div>`
  const thanks = page(
    `${heading('Thank You')}${photo(last, '')}
      <p class="intro">Thank you for choosing ${esc(brand.name)} for your journey${trip.destination ? ` to ${esc(trip.destination)}` : ''}. We look forward to welcoming you.</p>
      <p class="intro">For any queries or changes, please reach out to us.</p>
      ${dark ? DOTS + plate + ask : ask + plate}`,
    'thanks',
    { id: 'contact', label: 'Contact' },
  )

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="${dark ? '#1a120d' : look.deep}" />
  <title>${esc([brand.name, lead?.name, trip.title, dates].filter(Boolean).join(' - '))}</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${dark ? 'Poppins:wght@300;400;500;600&family=Marcellus&family=Alex+Brush' : 'Inter:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,500'}&display=swap" />
  <style>${dark ? DARK : LIGHT.replaceAll('%deep%', look.deep).replaceAll('%accent%', look.accent).replaceAll('%tint%', look.tint)}${SHARED}${dark ? DARK_PARTS : LIGHT_PARTS}${PHONE}${dark ? DARK_PHONE : LIGHT_PHONE}${PRINT}</style>
</head>
<body class="${toolbar ? 'barred' : ''}">
  ${toolbar ? '<div class="printbar"><button class="quiet" onclick="window.close()">Close</button><button onclick="window.print()">Print or save as PDF</button></div>' : ''}
  ${front}
  <nav class="jump" aria-label="Parts of this itinerary">${stops.map((stop) => `<a href="#${stop.id}">${esc(stop.label)}</a>`).join('')}</nav>
  ${[...opening, ...hotels, ...days, ...terms, ...costs, ...people, thanks].join('\n')}
</body>
</html>`
}

// ---------------------------------------------------------------- styles

const LIGHT = `
    :root { --deep: %deep%; --bar: color-mix(in srgb, %deep% 93%, #fff); --label: %accent%; --tint: %tint%; --gold: #c2963f; --paper: #fbf8f2; --card: #fff; --ink: #1c2430; --soft: #4d5866; --line: #dcd9d1; --edge: 18mm; --text: Inter, system-ui, sans-serif; --display: 'Playfair Display', Georgia, serif; }`
const DARK = `
    :root { --deep: #1a120d; --label: #ecca86; --gold: #d9b061; --paper: #241812; --card: rgb(255 233 190 / 0.05); --ink: #f7f1e8; --soft: #e3d9cb; --line: rgb(217 176 97 / 0.45); --edge: 20mm; --text: Poppins, system-ui, sans-serif; --display: Marcellus, Georgia, serif; --script: 'Alex Brush', 'Snell Roundhand', cursive; }`

const SHARED = `
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html { scroll-behavior: smooth; -webkit-text-size-adjust: 100%; }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }
    body { margin: 0; background: #d9dade; color: var(--ink); font: 400 11.5pt/1.5 var(--text); overflow-wrap: anywhere; }
    h1, h2, h3, p, ul, ol, dl, dd, figure { margin: 0; padding: 0; font-weight: inherit; }
    ul, ol { list-style: none; }
    em { font-style: normal; } a { color: inherit; text-decoration: none; } img { display: block; }
    .icon { display: block; flex: none; width: 5mm; height: 5mm; }
    .printbar { position: sticky; top: 0; z-index: 9; display: flex; justify-content: center; gap: 8px; padding: 10px; background: #14181f; }
    .printbar button { min-height: 44px; padding: 0 22px; border: 0; border-radius: 999px; background: #fff; color: #14181f; font: 600 14px var(--text); cursor: pointer; }
    .printbar .quiet { background: transparent; color: #fff; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.45); }
    .printbar button:focus-visible, .jump a:focus-visible { outline: 3px solid #e6c27d; outline-offset: 2px; }
    .jump { display: none; }

    .page { position: relative; isolation: isolate; width: 210mm; height: 297mm; margin: 8mm auto; overflow: hidden; background: var(--paper); box-shadow: 0 2mm 8mm rgb(20 24 31 / 0.18); }
    .logos { position: absolute; z-index: 2; left: 12mm; right: 12mm; display: flex; align-items: flex-start; justify-content: space-between; gap: 10mm; }
    .logos img { width: auto; object-fit: contain; background: #fff; }
    .body { position: absolute; display: flex; flex-direction: column; left: var(--edge); }
    .foot { position: absolute; display: flex; align-items: center; }
    figure { position: relative; overflow: hidden; background: var(--line); }
    figure img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .body > figure { flex: 1 1 0; min-height: 64mm; }
    figcaption { position: absolute; left: 3mm; bottom: 3mm; padding: 1mm 3.2mm; border-radius: 5mm; background: rgb(12 16 24 / 0.62); color: #fff; font-size: 8pt; font-weight: 500; line-height: 1.4; }
    .under { margin-top: 9mm; }
    .dots { display: block; flex: none; overflow: visible; width: 15mm; height: 1.8mm; margin: 0 auto; fill: var(--gold); }
    .rule { display: block; flex: none; }
    .gallery { display: grid; flex: 0 1 auto; gap: 4.2mm; height: var(--tall); margin-top: auto; padding-top: 6mm; }
    .gallery.n2 { grid-template-columns: 1fr 1fr; } .gallery.n3 { grid-template-columns: repeat(3, 1fr); }
    .gallery figure { min-height: 0; }

    .cover { color: #fff; background: var(--deep); }
    .cover .back { position: absolute; z-index: -2; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .cover::before { content: ''; position: absolute; z-index: -1; inset: 0; }
    .cover .logos { top: 10mm; }
    .cover .logos img { border-radius: 3.6mm; box-shadow: 0 1mm 5mm rgb(0 0 0 / 0.22); }
    .cover .logos .joint { width: 104mm; height: 28.4mm; padding: 2.4mm 8mm; } .cover .logos .ours { width: 61mm; height: 26mm; padding: 3mm 5mm; } .cover .logos .theirs { height: 26mm; max-width: 66mm; padding: 3mm 5mm; }
    .title { position: absolute; left: 14mm; right: 14mm; display: grid; justify-items: center; text-align: center; }
    .title .places { max-width: 176mm; } .places span { white-space: nowrap; }
    h1 { text-wrap: balance; }

    .people { width: 100%; border-collapse: collapse; font-size: 9.6pt; }
    .people th, .people td { padding: 2.6mm 3mm; text-align: left; vertical-align: top; border-bottom: 0.3mm solid var(--line); }`

const LIGHT_PARTS = `
    .page:not(.cover)::before { content: ''; position: absolute; inset: 0 0 auto; height: 5.1mm; background: linear-gradient(var(--bar), var(--bar)) 0 0 / 100% 4.1mm no-repeat, linear-gradient(var(--gold), var(--gold)) 0 100% / 59.4mm 1.1mm no-repeat; }
    .logos { top: 6.6mm; }
    .logos img { border-radius: 1.8mm; } .logos .joint { width: 62.5mm; height: 17.4mm; padding: 1.2mm 4mm; } .logos .ours { width: 46mm; height: 17.4mm; padding: 1.4mm 3mm; } .logos .theirs { height: 17.4mm; max-width: 56mm; padding: 1.6mm 3mm; }
    .body { top: 29mm; bottom: 30mm; width: 174mm; }
    .foot { left: 12mm; right: 12mm; top: 276.4mm; gap: 3mm; padding-top: 2.6mm; border-top: 0.3mm solid var(--bar); color: var(--deep); font-size: 9.2pt; line-height: 1.55; }
    .mark { width: 13.6mm; height: 13.6mm; } .firm { font-weight: 600; } .where { margin-left: auto; text-align: right; }

    h2, h3, h1, .glance strong { font-family: var(--display); font-weight: 700; }
    h2 { color: var(--deep); font-size: 26pt; line-height: 1.24; text-wrap: balance; }
    .rule { width: 22mm; height: 1.1mm; margin: 3.4mm 0 6mm; background: var(--gold); }
    figure { border-radius: 1.8mm; box-shadow: 0 0.6mm 2.4mm rgb(20 24 31 / 0.24); }
    .body > figure { max-height: 134mm; }
    .intro { margin-top: 5mm; color: var(--ink); line-height: 1.55; } .intro + .intro { margin-top: 2.6mm; }

    .cover::before { background: linear-gradient(180deg, transparent 44%, color-mix(in srgb, var(--deep) 62%, transparent) 60%, color-mix(in srgb, var(--deep) 94%, #000) 80%); }
    .cover .title { bottom: 44mm; } .cover .dots { width: 19mm; fill: #e2b45c; }
    .kicker { margin-top: 5mm; font-size: 11pt; letter-spacing: 0.2em; text-transform: uppercase; }
    h1 { margin-top: 2.4mm; font-size: 46pt; line-height: 1.12; } h1.mid { font-size: 42pt; } h1.long { font-size: 33pt; }
    .sub { color: #e2b45c; font: italic 500 33pt/1.25 var(--display); }
    .length { margin-top: 4mm; font-size: 12.5pt; font-weight: 600; }
    .dates { margin-top: 2.6mm; font-size: 12.5pt; letter-spacing: 0.28em; text-transform: uppercase; }
    .places { margin-top: 4.4mm; font-size: 11.5pt; } .places b { font-weight: 400; }
    .cover .rule { width: 24mm; height: 0.4mm; margin: 5.6mm 0 4.6mm; }
    .contact { font-size: 12.5pt; font-weight: 600; }
    .cover .foot { color: #fff; border-color: rgb(255 255 255 / 0.55); }

    .welcome { margin-bottom: 9mm; } .welcome figure { height: 84mm; } .words { margin-top: 5mm; } .words p + p { margin-top: 2.6mm; }
    .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 0 9mm; margin-bottom: 9mm; } .facts.three { grid-template-columns: repeat(3, 1fr); }
    .facts div { padding: 2.5mm 0; border-bottom: 0.3mm solid var(--line); }
    dt { color: var(--label); font-size: 10pt; font-weight: 600; line-height: 1.5; letter-spacing: 0.12em; text-transform: uppercase; } dd { font-size: 12.3pt; font-weight: 600; line-height: 1.4; }
    .glance li { display: grid; grid-template-columns: 32mm 1fr; gap: 5mm; padding: 3mm 0 3.4mm; border-bottom: 0.3mm solid var(--line); }
    .glance b { display: block; color: var(--label); font-size: 12.5pt; font-weight: 700; line-height: 1.4; } .glance strong { display: block; color: var(--deep); font-size: 14pt; font-weight: 600; line-height: 1.32; } .glance span { display: block; color: var(--soft); font-size: 10.4pt; }

    .hotels { display: grid; gap: 7mm; }
    .hotels article { display: grid; grid-template-columns: 82mm 1fr; min-height: 65mm; border: 0.3mm solid var(--line); border-radius: 1.8mm; background: var(--card); overflow: hidden; } .hotels .plain { grid-template-columns: 1fr; min-height: 0; }
    .hotels figure { border-radius: 0; box-shadow: none; } .hotels article > div { align-self: center; padding: 7mm 8mm; }
    h3 { color: var(--deep); font-size: 18pt; line-height: 1.25; }
    .town { color: var(--label); font-size: 10pt; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; }
    .stars { margin-top: 1.6mm; color: var(--soft); font-size: 10.4pt; } .stars span { color: var(--gold); font-size: 12pt; letter-spacing: 0.06em; }
    .hotels ul { display: grid; gap: 1.8mm; margin-top: 4mm; } .hotels li { display: flex; align-items: center; gap: 3mm; } .hotels .icon { color: var(--gold); }
    .small { margin-top: 5mm; color: var(--soft); font-size: 9.4pt; }

    .when { display: flex; flex-wrap: wrap; color: var(--label); font-size: 11.8pt; font-weight: 600; line-height: 1.4; letter-spacing: 0.12em; text-transform: uppercase; } .when b { font-weight: 700; } .when span { margin-left: 3mm; padding-left: 3mm; border-left: 0.4mm solid var(--gold); }
    .day-title { margin-top: 1.4mm; font-size: 21.5pt; } .day-title.long { font-size: 18pt; } .day-title + .rule { margin: 3mm 0 4.2mm; }
    .plan { flex: none; margin-top: 4.6mm; border: 0.3mm solid var(--line); border-radius: 1.8mm; background: var(--card); overflow: hidden; }
    .plan-head { display: flex; padding: 2.3mm 4mm; background: var(--bar); color: #fff; font-size: 10.2pt; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; } .time { flex: none; width: 34mm; }
    .plan li { display: flex; padding: 2.9mm 4mm; border-bottom: 0.3mm solid var(--line); line-height: 1.42; } .plan.tight li { padding-block: 1.8mm; } .plan li:nth-child(odd) { background: color-mix(in srgb, var(--tint) 55%, #fff); } .plan li:last-child { border-bottom: 0; }
    .plan b.time { color: var(--label); font-weight: 700; font-variant-numeric: tabular-nums; } .plan strong { font-weight: 500; } .plan em { display: block; color: var(--soft); font-size: 10.2pt; }
    .dot { flex: none; width: 2.2mm; height: 2.2mm; margin: 1.8mm 4.6mm 0 0.6mm; border-radius: 50%; background: var(--gold); }
    .strip { display: flex; flex-wrap: wrap; gap: 0 9mm; padding: 2.5mm 4mm; background: var(--tint); border-top: 0.3mm solid var(--line); color: var(--ink); } .strip b { color: var(--label); font-weight: 700; } .strip:first-child { border-top: 0; }
    .tip { margin-top: 4mm; padding: 3.4mm 4mm; border-radius: 1.8mm; background: #f8edd2; font-size: 10.4pt; } .tip b { color: #7a5410; }

    .card { margin-bottom: 9mm; padding: 2.4mm 6mm; border: 0.3mm solid var(--line); border-radius: 1.8mm; background: var(--card); } .card li { display: flex; padding: 2.1mm 0; border-bottom: 0.3mm solid var(--line); line-height: 1.42; } .card li:last-child { border-bottom: 0; } .card.no .dot { background: var(--deep); }
    .price { display: grid; gap: 1mm; margin-bottom: 9mm; padding: 6mm 7mm; border-radius: 1.8mm; background: var(--bar); color: #fff; } .price p { font: 700 30pt/1.2 var(--display); }
    .ask { margin-top: 7mm; padding: 5mm 8mm; border-radius: 1.8mm; background: var(--tint); line-height: 1.65; } .ask h3 { font-size: 16pt; } .ask strong { font-weight: 500; }
    .plate { align-self: center; margin-top: 6mm; padding: 3mm 8mm; border-radius: 3.6mm; background: #fff; } .plate img { height: 28mm; width: auto; }
    .thanks .body > figure { max-height: 84mm; }
    .people th { background: var(--bar); color: #fff; }`

const DARK_PARTS = `
    .page:not(.cover) { background: radial-gradient(120% 70% at 62% 26%, #48331f 0, #33231a 46%, #1a120e 100%); }
    .page:not(.cover)::before { content: ''; position: absolute; z-index: 1; inset: 0 auto 0 0; width: 7.1mm; background: linear-gradient(90deg, rgb(60 38 10 / 0.5), transparent 45%, rgb(60 38 10 / 0.35)), linear-gradient(180deg, #8f6d38, #e9c87d 34%, #a5803f 66%, #ecd08c 85%, #7a5c2d); }
    .page:not(.cover)::after { content: ''; position: absolute; z-index: 1; inset: 0 auto 0 8.2mm; width: 0.4mm; background: linear-gradient(180deg, #8f6d38, #e9c87d 34%, #a5803f 66%, #ecd08c 85%, #7a5c2d); }
    .specks { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; fill: #b98d4a; }
    .logos { top: 6mm; left: 24mm; } .logos img { height: 12mm; padding: 1mm 2.6mm; border-radius: 1.8mm; }
    .cover .logos { left: 12mm; }
    .body { top: 21.5mm; bottom: 26.5mm; left: 24mm; width: 170mm; font-weight: 300; }
    .foot { left: 24mm; right: 12mm; top: 276.6mm; gap: 6mm; height: 12mm; color: var(--label); font-size: 8pt; } .foot::before { content: ''; position: absolute; left: 0; right: 20mm; top: 5.4mm; height: 0.4mm; background: linear-gradient(90deg, var(--gold), rgb(217 176 97 / 0.15)); }
    .foot .firm { align-self: flex-end; letter-spacing: 0.16em; text-transform: uppercase; } .foot .number { align-self: flex-end; margin-left: auto; letter-spacing: 0.1em; } .mark { width: 12mm; height: 12mm; border: 0.5mm solid var(--gold); border-radius: 50%; }
    .foot .firm, .foot .number { transform: translateY(1.6mm); }
    .cover .foot { display: none; }

    h2 { flex: none; width: max-content; max-width: 100%; padding-right: 3mm; color: #f1d48e; font: 400 38pt/1.12 var(--script); }
    .body > .rule { height: 5mm; }
    figure { border: 0.5mm solid var(--gold); border-radius: 2.6mm; }
    .body > figure { max-height: 146mm; }
    .intro { margin-top: 5mm; line-height: 1.6; }
    .icon { color: var(--label); }

    .cover::before { background: linear-gradient(180deg, rgb(20 14 10 / 0.12) 0, transparent 26%, rgb(20 14 10 / 0.66) 58%, rgb(20 14 10 / 0.93) 82%); }
    .cover .title { bottom: 17mm; font-weight: 300; text-shadow: 0 0 3mm rgb(20 14 10 / 0.6); }
    .kicker { color: var(--label); font-size: 11.4pt; letter-spacing: 0.28em; text-transform: uppercase; }
    h1 { margin-top: 2.6mm; font: 400 44pt/1.14 var(--display); letter-spacing: 0.03em; text-transform: uppercase; } h1.mid { font-size: 37pt; } h1.long { font-size: 28pt; }
    .sub { margin-top: 1.6mm; font-size: 14.5pt; letter-spacing: 0.05em; } .cover .dots { margin: 7mm auto 0; fill: #f1d48e; }
    .length { margin-top: 4mm; color: #f1d48e; font: 400 44pt/1.16 var(--script); }
    .dates { margin-top: 3mm; font-size: 14pt; letter-spacing: 0.34em; text-transform: uppercase; }
    .places { margin-top: 6mm; font-size: 10.8pt; } .places b { margin: 0 1.4mm; font-weight: 400; } .cover .rule { display: none; } .contact { margin-top: 3mm; color: var(--label); font-size: 10.8pt; font-weight: 400; }

    .welcome { display: grid; grid-template-columns: 62mm 1fr; align-items: center; gap: 8mm; min-height: 84mm; margin-bottom: 11mm; } .welcome figure { align-self: stretch; } .words { line-height: 1.62; } .words p + p { margin-top: 3mm; }
    .body > .dots + h2 { margin-top: 9mm; font-size: 32pt; }
    .facts { display: grid; grid-template-columns: 1fr 1fr; gap: 3.8mm; } .facts.three { grid-template-columns: repeat(3, 1fr); }
    .facts div { display: grid; grid-template-columns: auto 1fr; align-content: center; gap: 0 4mm; min-height: 16.2mm; padding: 2.4mm 4mm; border: 0.3mm solid var(--line); border-radius: 2.2mm; background: var(--card); } .facts .icon { grid-row: 1 / 3; align-self: center; width: 7mm; height: 7mm; } .facts.three div { grid-template-columns: 1fr; }
    dt { color: var(--label); font-size: 8.8pt; letter-spacing: 0.15em; text-transform: uppercase; } dd { font-size: 11.2pt; font-weight: 500; line-height: 1.4; }
    .route { display: flex; gap: 22mm; margin-bottom: 5mm; } .route li { position: relative; flex: 1; padding: 3mm 3mm 3.4mm; border: 0.5mm solid var(--gold); border-radius: 2.6mm; background: var(--card); text-align: center; } .route li + li::before { content: ''; position: absolute; right: calc(100% + 3mm); top: 50%; width: 16mm; border-top: 0.4mm dashed var(--gold); }
    .route span { display: block; color: var(--label); font-size: 9.4pt; letter-spacing: 0.16em; text-transform: uppercase; } .route strong { display: block; font: 400 17pt/1.3 var(--display); }
    .glance-head, .glance li { display: grid; grid-template-columns: 44mm 40mm 1fr; gap: 2mm; padding: 2.6mm; } .glance-head { background: linear-gradient(90deg, #ecca86, #c99c49); color: #1d140a; font-size: 9pt; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; }
    .glance li { align-items: baseline; padding-block: 2.9mm; border-bottom: 0.3mm solid var(--line); font-size: 10.8pt; } .glance li:nth-child(even) { background: var(--card); } .glance b { margin-right: 2mm; color: var(--label); font-weight: 500; } .glance span { font-size: 9.4pt; } .glance .stay { font-size: 10.8pt; font-weight: 500; } .glance strong { font-weight: 300; }

    .hotels { display: grid; gap: 9mm; }
    .hotels article { display: grid; grid-template-columns: 78mm 1fr; min-height: 68mm; gap: 7mm; padding: 5mm; border: 0.3mm solid var(--line); border-radius: 3mm; background: var(--card); } .hotels .plain { grid-template-columns: 1fr; min-height: 0; padding: 7mm 8mm; } .hotels figure { border: 0; border-radius: 2.2mm; } .hotels article > div { align-self: center; }
    h3 { font: 400 17pt/1.28 var(--display); } .town { color: #f1d48e; font: 400 29pt/1.2 var(--script); } .stars { color: var(--label); font-size: 10pt; letter-spacing: 0.05em; } .stars span { margin-right: 1.5mm; letter-spacing: 0.1em; }
    .hotels ul { display: grid; gap: 1.6mm; margin-top: 4mm; font-size: 10.8pt; } .hotels li { display: flex; align-items: center; gap: 2.6mm; } .hotels li .icon { width: 4.4mm; height: 4.4mm; } .small { margin-top: 5mm; color: var(--label); font-size: 9.4pt; }

    .badge { flex: none; width: max-content; padding: 1mm 3.2mm; border-radius: 0.8mm; background: linear-gradient(90deg, #ecca86, #c99c49); color: #1d140a; font-size: 9.6pt; font-weight: 600; letter-spacing: 0.26em; text-transform: uppercase; }
    .day-title { margin-top: 1.4mm; font-size: 34pt; } .day-title.long { font-size: 27pt; } .date { margin: 1mm 0 5mm; color: var(--label); font-size: 10.6pt; letter-spacing: 0.22em; text-transform: uppercase; }
    .beside { display: grid; grid-template-columns: 92mm 1fr; align-items: center; gap: 7.4mm; } .beside figure { align-self: stretch; min-height: 62mm; } .beside .intro { margin: 0; }
    .body > .dots { margin-block: 5mm; } .day .plan { margin-top: 0; }
    .plan li { display: flex; gap: 4mm; padding: 1.5mm 0; line-height: 1.45; } .plan.tight li { padding-block: 0.6mm; } .disc { display: grid; flex: none; place-items: center; width: 8.6mm; height: 8.6mm; margin-left: 0.8mm; border: 0.4mm solid var(--gold); border-radius: 50%; background: rgb(217 176 97 / 0.1); } .disc .icon { width: 4.2mm; height: 4.2mm; } .plan.tight .disc { width: 7.4mm; height: 7.4mm; } .plan li > div { padding-top: 1.3mm; }
    .plan b.time { margin-right: 2.6mm; color: var(--label); font-weight: 600; font-variant-numeric: tabular-nums; } .plan strong { font-weight: 500; } .plan em { display: block; color: var(--soft); font-size: 10.4pt; }
    .strip { display: flex; flex-wrap: wrap; gap: 2mm 3mm; margin-top: 3.4mm; } .strip span { display: inline-flex; align-items: center; gap: 1.6mm; padding: 1.3mm 4mm; border: 0.3mm solid var(--line); border-radius: 5mm; font-size: 10pt; } .strip .icon { width: 4mm; height: 4mm; } .strip b { color: var(--label); font-weight: 500; }
    .tip { margin-top: 5mm; padding: 2.6mm 5mm 3.6mm; border: 0.4mm solid var(--gold); border-radius: 2.6mm; background: rgb(217 176 97 / 0.09); font-size: 10.6pt; } .tip b { display: block; color: #f1d48e; font: 400 21pt/1.3 var(--script); }

    .boxes { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 5mm; } .box { padding: 5mm 4.6mm 6mm; border: 0.3mm solid var(--line); border-radius: 2.6mm; background: var(--card); } .box h3 { padding-bottom: 2.4mm; margin-bottom: 3mm; border-bottom: 0.3mm solid var(--gold); } .box ul { display: grid; gap: 2.6mm; } .box li { display: flex; gap: 2.6mm; font-size: 10.8pt; line-height: 1.45; } .box .icon { width: 4.2mm; height: 4.2mm; margin-top: 0.7mm; } .box.no .icon { color: #e88f6c; }
    .boxes + h2 { margin-top: 10mm; } .price { display: grid; gap: 1mm; padding: 5mm 7mm; border: 0.5mm solid var(--gold); border-radius: 2.6mm; background: rgb(217 176 97 / 0.09); } .price p { color: #f1d48e; font: 400 28pt/1.25 var(--display); } .price + h2 { margin-top: 9mm; }
    .thanks .body { align-items: center; text-align: center; } .thanks .body > figure { width: 150mm; max-height: 88mm; } .thanks .intro { max-width: 156mm; } .thanks .intro + .intro { margin-top: 3mm; } .thanks .body > .dots { margin-block: 7mm; }
    .plate { padding: 4.4mm 7mm; border-radius: 3.6mm; background: #fff; } .plate img { height: 23mm; width: auto; } .ask { min-width: 72mm; margin-top: 6mm; padding: 4.4mm 8mm; border: 0.4mm solid var(--gold); border-radius: 2.6mm; background: rgb(217 176 97 / 0.09); } .ask h3 { color: var(--label); font: 300 10pt/1.6 var(--text); letter-spacing: 0.2em; text-transform: uppercase; } .ask strong { font: 400 18pt/1.4 var(--display); } .call { display: flex; align-items: center; justify-content: center; gap: 2mm; font-weight: 500; } .ask .small { margin-top: 2mm; }
    .people th { color: var(--label); font-weight: 500; }`

/** A phone gets one long scroll: no page edges, no repeated logos, and sizes meant for reading in the hand. */
const PHONE = `
    @media screen and (max-width: 820px) {
      body { background: var(--paper); font-size: 16px; } body.barred { padding-bottom: calc(68px + env(safe-area-inset-bottom)); }
      .printbar { position: fixed; inset: auto 0 0; padding: 10px 16px calc(10px + env(safe-area-inset-bottom)); } .printbar button { flex: 1; min-height: 48px; padding: 0 14px; font-size: 15px; } .printbar .quiet { flex: 0 1 104px; }
      .jump { position: sticky; top: 0; z-index: 8; display: flex; gap: 8px; padding: 10px 20px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; background: var(--paper); box-shadow: 0 1px 0 var(--line); } .jump::-webkit-scrollbar { display: none; }
      .jump a { display: grid; flex: none; place-items: center; min-height: 44px; padding: 0 16px; border-radius: 999px; box-shadow: inset 0 0 0 1px var(--line); color: var(--label); font-size: 14px; font-weight: 600; white-space: nowrap; }
      .page { width: 100%; height: auto; margin: 0; box-shadow: none; overflow: visible; scroll-margin-top: 64px; }
      .page:not(.cover) .logos, .page:not(.cover)::before, .page:not(.cover)::after, .page:not(.thanks) .foot { display: none; }
      .page:not(.cover) { padding: 36px 20px 8px; } .page.thanks { padding-bottom: 28px; }
      .body, .foot { position: static; width: auto; } .foot { margin-top: 28px; }
      .icon { width: 20px; height: 20px; }
      .body > figure, .beside figure, .welcome figure, .hotels figure { flex: none; height: auto; min-height: 0; max-height: none; aspect-ratio: 4 / 3; border-radius: 14px; }
      .body > figure, .beside figure, .welcome figure { margin-inline: -8px; }
      figcaption { left: 12px; bottom: 12px; padding: 4px 12px; border-radius: 999px; font-size: 12.5px; }
      .dots { width: 52px; height: 6px; }
      .gallery { height: auto; margin: 24px -8px 0; padding: 0; gap: 8px; } .gallery figure { aspect-ratio: 1; border-radius: 12px; } .gallery.n1 figure { aspect-ratio: 16 / 9; } .gallery.n3 figure { aspect-ratio: 3 / 4; }
      h2 { font-size: 30px; } .day-title { font-size: 28px; } .day-title.long { font-size: 25px; }

      .page.cover { height: 100vh; height: 100svh; min-height: 620px; max-height: 960px; overflow: hidden; }
      /* A day that needed a second sheet of paper is one list here. */
      .under { margin-top: 36px; scroll-margin-top: 72px; }
      .page.more { padding-top: 0 !important; } .more .when, .more .badge, .more .date, .more h2, .more .rule { display: none; } .more .plan { margin-top: 10px; }
      .barred .page.cover { height: calc(100svh - 68px); }
      .cover .logos { top: calc(16px + env(safe-area-inset-top)); left: 16px; right: 16px; gap: 12px; } .cover .logos img { min-width: 0; border-radius: 12px; }
      .cover .logos .ours { width: auto; height: 58px; padding: 8px 12px; } .cover .logos .joint { width: auto; height: 54px; max-width: 60%; padding: 6px 10px; } .cover .logos .theirs { height: 54px; max-width: 38%; padding: 6px 10px; }
      .cover .title { left: 20px; right: 20px; bottom: 32px; } .cover .foot { display: none; } .title .places { max-width: 340px; font-size: 14px; line-height: 1.7; }
      .cover .dots { width: 52px; } .kicker { margin-top: 14px; font-size: 12.5px; letter-spacing: 0.14em; } .contact { font-size: 15px; } .dates { font-size: 14px; letter-spacing: 0.14em; }

      .facts, .facts.three { grid-template-columns: 1fr; } dt { font-size: 12.5px; } dd { font-size: 16.5px; }
      .hotels article { grid-template-columns: 1fr; gap: 0; min-height: 0; } .hotels article figure { aspect-ratio: 16 / 10; } .hotels ul { font-size: 16px; gap: 10px; margin-top: 14px; } .hotels li { gap: 12px; } .hotels li .icon { width: 20px; height: 20px; } h3 { font-size: 22px; } .stars { font-size: 14px; } .stars span { font-size: 16px; } .small { margin-top: 14px; font-size: 13.5px; }
      .intro { margin-top: 18px; line-height: 1.6; } .people { display: block; overflow-x: auto; font-size: 14px; }
      .printbar + .cover { margin-top: 0; }
    }`

const LIGHT_PHONE = `
    @media screen and (max-width: 820px) {
      .cover::before { background: linear-gradient(180deg, transparent 24%, color-mix(in srgb, var(--deep) 60%, transparent) 46%, color-mix(in srgb, var(--deep) 94%, #000) 78%); }
      h1, h1.mid { font-size: clamp(34px, 10.6vw, 44px); } h1.long { font-size: 30px; } .sub { font-size: 26px; } .length { margin-top: 12px; font-size: 16px; } .cover .rule { width: 64px; height: 1px; margin: 16px 0 12px; }
      .rule { width: 56px; height: 3px; margin: 12px 0 20px; } .day-title + .rule { margin: 12px 0 18px; }
      figure { box-shadow: none; } .when { font-size: 13.5px; } .when span { margin-left: 10px; padding-left: 10px; } .day-title { margin-top: 6px; }
      .facts { margin-bottom: 36px; } .facts div { padding: 12px 0; } .welcome { margin-bottom: 36px; } .words { margin-top: 18px; }
      .glance li { grid-template-columns: 96px 1fr; gap: 10px; padding: 14px 0; } .glance b { font-size: 15px; } .glance strong { font-size: 18px; } .glance span { font-size: 14px; }
      .hotels { gap: 16px; } .hotels article { border-radius: 14px; } .hotels figure { border-radius: 0; margin: 0; } .hotels article > div { padding: 20px; } .town { font-size: 12.5px; }
      .plan { margin-top: 20px; border-radius: 14px; } .plan-head { padding: 12px 16px; font-size: 13px; } .plan-head .time { display: none; } .time { width: auto; }
      .plan li, .plan.tight li { display: grid; grid-template-columns: 1fr; gap: 2px; padding: 14px 16px; } .plan li:has(.dot) { grid-template-columns: auto 1fr; } .plan b.time { font-size: 14px; } .plan b.time:empty { display: none; } .plan strong { font-size: 16.5px; } .plan em { margin-top: 2px; font-size: 15px; line-height: 1.5; }
      .dot { width: 8px; height: 8px; margin: 8px 12px 0 0; } .strip { display: grid; gap: 4px; padding: 14px 16px; } .tip { margin-top: 16px; padding: 14px 16px; border-radius: 14px; font-size: 15px; }
      .card { margin-bottom: 32px; padding: 4px 16px; border-radius: 14px; } .card li { padding: 12px 0; } .price { margin-bottom: 32px; padding: 20px; border-radius: 14px; } .price p { font-size: 34px; }
      .ask { margin-top: 24px; padding: 20px; border-radius: 14px; } .ask h3 { font-size: 20px; } .ask a { display: inline-block; padding: 9px 0; } .plate { width: 100%; margin-top: 16px; padding: 16px; border-radius: 14px; } .plate img { width: 100%; max-width: 280px; height: auto; margin: 0 auto; }
      .foot { gap: 12px; padding-top: 16px; font-size: 13px; } .foot .firm { display: none; } .mark { width: 44px; height: 44px; }
    }`

const DARK_PHONE = `
    @media screen and (max-width: 820px) {
      body { background: #241812; } .page:not(.cover) { background: none; } .specks { display: none; } .body { font-weight: 400; }
      .cover::before { background: linear-gradient(180deg, rgb(20 14 10 / 0.1) 0, transparent 20%, rgb(26 18 13 / 0.62) 48%, #241812 92%); }
      .cover .title { bottom: 24px; font-weight: 400; } h1, h1.mid { font-size: clamp(30px, 9.4vw, 42px); } h1.long { font-size: 27px; } .sub { font-size: 16px; } .cover .dots { margin-top: 18px; } .length { margin-top: 8px; font-size: 42px; } .dates { margin-top: 6px; } .places { margin-top: 14px; } .contact { margin-top: 10px; }
      h2 { font-size: 40px; } .day-title { margin-top: 8px; font-size: 38px; } .day-title.long { font-size: 32px; } .body > .rule { height: 14px; } .body > .dots + h2 { margin-top: 28px; font-size: 38px; } .thanks h2 { font-size: 48px; }
      .badge { padding: 4px 12px; font-size: 13px; letter-spacing: 0.18em; } .date { margin: 4px 0 18px; font-size: 13px; letter-spacing: 0.12em; }
      .welcome, .beside { grid-template-columns: 1fr; gap: 18px; min-height: 0; margin-bottom: 28px; } .beside { margin-bottom: 0; } .body > .dots { margin-block: 24px; }
      .facts { gap: 10px; } .facts div { gap: 0 14px; min-height: 68px; padding: 12px 16px; border-radius: 14px; } .facts .icon { width: 26px; height: 26px; }
      .route { flex-direction: column; gap: 22px; margin-bottom: 24px; } .route li { padding: 12px; border-width: 1px; border-radius: 14px; } .route li + li::before { right: auto; left: 50%; top: -22px; width: 0; height: 22px; border-top: 0; border-left: 1px dashed var(--gold); } .route span { font-size: 12.5px; } .route strong { font-size: 22px; }
      .glance-head { display: none; } .glance { border-top: 1px solid var(--line); } .glance li { grid-template-columns: 1fr auto; gap: 2px 12px; padding: 14px 0; } .glance li:nth-child(even) { background: none; } .glance strong { grid-column: 1 / -1; font-size: 17px; font-weight: 400; } .glance b { font-size: 14px; } .glance span, .glance .stay { font-size: 14px; font-weight: 400; }
      .hotels { gap: 16px; } .hotels article, .hotels .plain { padding: 12px 12px 20px; border-radius: 16px; } .hotels article > div { padding: 16px 8px 0; } .hotels figure { border-radius: 10px; } .town { font-size: 34px; }
      .plan li, .plan.tight li { gap: 14px; padding: 10px 0; } .disc, .plan.tight .disc { width: 40px; height: 40px; margin-left: 0; border-width: 1px; } .disc .icon { width: 19px; height: 19px; } .plan li > div { padding-top: 1px; } .plan b.time { display: block; margin: 0; font-size: 14px; } .plan li > div:not(:has(.time)) { align-self: center; } .plan strong { font-size: 16.5px; } .plan em { margin-top: 2px; font-size: 15px; line-height: 1.5; }
      .strip { gap: 8px; margin-top: 14px; } .strip span { gap: 8px; padding: 8px 16px; border-radius: 22px; font-size: 14.5px; line-height: 1.4; } .strip .icon { width: 17px; height: 17px; } .tip { margin-top: 20px; padding: 14px 18px 18px; border-width: 1px; border-radius: 14px; font-size: 15px; } .tip b { font-size: 30px; }
      .boxes { grid-auto-flow: row; gap: 14px; } .box { padding: 20px 18px; border-radius: 14px; } .box h3 { padding-bottom: 12px; margin-bottom: 14px; } .box ul { gap: 12px; } .box li { gap: 12px; font-size: 16px; } .box .icon { width: 18px; height: 18px; margin-top: 3px; } .boxes + h2, .price + h2 { margin-top: 36px; } .price { padding: 20px; border-width: 1px; border-radius: 14px; } .price p { font-size: 32px; }
      .thanks .body > figure { width: auto; align-self: stretch; } .plate { padding: 16px 24px; border-radius: 14px; } .plate img { width: auto; max-width: 100%; height: 76px; object-fit: contain; } .ask { align-self: stretch; margin-top: 16px; padding: 20px; border-width: 1px; border-radius: 14px; } .ask h3 { font-size: 13px; } .ask strong { font-size: 24px; } .ask a { padding: 9px 0; }
      .foot { display: none !important; }
    }`

const PRINT = `
    @media print {
      @page { size: A4; margin: 0; }
      .printbar, .jump { display: none; }
      body { background: none; padding: 0; }
      .page { margin: 0; box-shadow: none; break-after: page; break-inside: avoid; }
      .page:last-child { break-after: auto; }
    }
  `

/** Opens it in its own window. False when the browser blocks pop-ups. */
export function openItinerary(trip: TravelerTrip, options: Options): boolean {
  const win = window.open('', '_blank', 'width=1000,height=1000')
  if (!win) return false
  win.document.open()
  win.document.write(itineraryHtml(trip, { ...options, toolbar: true }))
  win.document.close()
  return true
}
