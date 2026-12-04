import { destinationGroups, destinations } from './destinations'

export const travelStyles = ['Beach', 'Mountains', 'City', 'Heritage', 'Water'] as const

export type TravelStyle = (typeof travelStyles)[number]

export type TravelPackage = {
  slug: string
  title: string
  place: string
  region: string
  nights: number
  style: TravelStyle
  summary: string
  fromPrice: number
  image: string
  imageAlt: string
  stay: string
  stayLevel: string
  bestTime: string
  includes: string[]
  route: RouteStop[]
  featured?: boolean
}

export type RouteStop = {
  title: string
  /** Nights spent at this stop. 0 means a transfer or a day out. */
  nights: number
  /** Shown instead of a night count when nights is 0. */
  tag?: string
  detail: string
}

export type TravelOffer = {
  id: string
  packageSlug: string
  season: string
  title: string
  note: string
}

const photo = (id: string, alt: string) => ({
  image: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`,
  imageAlt: alt,
})

export const packages: TravelPackage[] = [
  {
    slug: 'kerala-backwaters',
    title: 'Houseboat on the backwaters',
    place: 'Alleppey and Kochi',
    region: 'Kerala',
    nights: 6,
    style: 'Water',
    summary:
      'Two nights in Fort Kochi, then three on a private houseboat with a cook on board. The last night is back in the fort, unhurried.',
    fromPrice: 96000,
    ...photo('photo-1602216056096-3b40cc0c9944', 'Houseboat on a palm-lined Kerala backwater'),
    stay: 'Courtyard hotel in Fort Kochi, then a private houseboat',
    stayLevel: 'Private houseboat',
    bestTime: 'November to February',
    includes: [
      'Six nights as described',
      'Breakfast, and all meals on the boat',
      'Car between Kochi and Alleppey',
      'A host for the fort walk',
    ],
    route: [
      { title: 'Fort Kochi', nights: 2, detail: 'Arrival, a walk through the fort, and the fishing nets at dusk.' },
      { title: 'Alleppey', nights: 3, detail: 'Board the houseboat and two full days on the canals.' },
      { title: 'Back to Kochi', nights: 1, detail: 'A last night in the fort before the flight.' },
    ],
    featured: true,
  },
  {
    slug: 'mewar-marwar',
    title: 'Palaces of Mewar and Marwar',
    place: 'Jaipur, Jodhpur, Udaipur',
    region: 'Rajasthan',
    nights: 8,
    style: 'Heritage',
    summary:
      'A private car through three cities, staying in palace hotels rather than a circuit of lobbies. Evenings are kept open.',
    fromPrice: 138000,
    ...photo('photo-1477587458883-47145ed94245', 'Sandstone courtyard of a Rajasthan palace'),
    stay: 'Palace hotels in Jaipur, Jodhpur, and Udaipur',
    stayLevel: 'Palace hotels',
    bestTime: 'October to March',
    includes: [
      'Eight nights in palace hotels',
      'Breakfast each morning',
      'Private car and driver for the route',
      'Guides at the forts you choose',
    ],
    route: [
      { title: 'Jaipur', nights: 2, detail: 'Two nights, the old city, and Amber if you want the climb.' },
      { title: 'Jodhpur', nights: 3, detail: 'Mehrangarh above the blue town, and a quieter second day.' },
      { title: 'Udaipur', nights: 3, detail: 'The lake, a boat if the water allows, and a long last morning.' },
    ],
    featured: true,
  },
  {
    slug: 'paro-punakha',
    title: 'Paro and the Punakha valley',
    place: 'Paro and Punakha',
    region: 'Bhutan',
    nights: 7,
    style: 'Mountains',
    summary:
      'A week in the west of Bhutan with a licensed guide and driver. Tiger’s Nest is on the plan, not packed into the day you land.',
    fromPrice: 168000,
    ...photo('photo-1544735716-392fe2489ffa', 'Prayer flags above a Himalayan valley in Bhutan'),
    stay: 'Small hotels in Paro and Punakha',
    stayLevel: 'Small hotels',
    bestTime: 'March, April, October, and November',
    includes: [
      'Seven nights',
      'Breakfast and dinner',
      'Guide, driver, and permits',
      'The hike to Tiger’s Nest',
    ],
    route: [
      { title: 'Paro', nights: 3, detail: 'Land, rest, and the town before any climb.' },
      { title: 'Tiger’s Nest', nights: 2, detail: 'The hike on its own day, with time to turn back if the weather turns.' },
      { title: 'Punakha', nights: 2, detail: 'The valley, the dzong, and two nights at a lower altitude.' },
    ],
    featured: true,
  },
  {
    slug: 'galle-south',
    title: 'Galle fort and the south coast',
    place: 'Galle and Tangalle',
    region: 'Sri Lanka',
    nights: 7,
    style: 'Beach',
    summary:
      'Three nights inside Galle fort, then four on a quiet southern beach. The train from Colombo is the arrival, when seats are available.',
    fromPrice: 112000,
    ...photo('photo-1588598198321-9735fd52455b', 'Ramparts of Galle fort above the sea'),
    stay: 'A fort house in Galle, then a beach hotel in Tangalle',
    stayLevel: 'Fort house, then beach',
    bestTime: 'December to April',
    includes: [
      'Seven nights',
      'Breakfast',
      'Private car along the south coast',
      'Train seats Colombo to Galle when the timetable allows',
    ],
    route: [
      { title: 'Colombo to Galle', nights: 3, detail: 'The coast train, then three nights in the fort.' },
      { title: 'Tangalle', nights: 4, detail: 'Four nights on the beach, with one day left empty.' },
    ],
    featured: true,
  },
  {
    slug: 'kyoto-tokyo',
    title: 'Kyoto, then Tokyo',
    place: 'Kyoto and Tokyo',
    region: 'Japan',
    nights: 9,
    style: 'City',
    summary:
      'Five nights in a machiya-side hotel in Kyoto, then four in Tokyo. Rail tickets are reserved before you fly. The days are not filled for you.',
    fromPrice: 312000,
    ...photo('photo-1493976040374-85c8e12f0c0e', 'A wooden temple corridor in Kyoto'),
    stay: 'A small hotel in Kyoto, then a central hotel in Tokyo',
    stayLevel: 'Small hotels, rail reserved',
    bestTime: 'Late March, April, and November',
    includes: [
      'Nine nights',
      'Breakfast',
      'A rail pass or reserved Shinkansen seats',
      'Airport transfers at both ends',
    ],
    route: [
      { title: 'Kyoto', nights: 5, detail: 'Neighbourhoods on foot, one day in Arashiyama, one day with nothing booked.' },
      { title: 'Tokyo', nights: 4, detail: 'The train east, and four nights so you are not changing hotels again.' },
    ],
    featured: true,
  },
  {
    slug: 'lucerne-interlaken',
    title: 'Lucerne and Interlaken',
    place: 'Lucerne and Interlaken',
    region: 'Switzerland',
    nights: 7,
    style: 'Mountains',
    summary:
      'A lake city, then the Jungfrau region, travelling by train. One scenic railway is included. The rest of the views are from the villages.',
    fromPrice: 286000,
    ...photo('photo-1530122037265-a5f1f91d3b99', 'Alpine lake and peaks above Interlaken'),
    stay: 'Hotels in Lucerne and Interlaken',
    stayLevel: 'Lake and alpine hotels',
    bestTime: 'June to September, and December for snow',
    includes: [
      'Seven nights',
      'Breakfast',
      'Swiss Travel Pass for the trains on the route',
      'One reserved scenic railway',
    ],
    route: [
      { title: 'Lucerne', nights: 3, detail: 'Three nights by the lake, and the boat if you want it.' },
      { title: 'Interlaken', nights: 4, detail: 'Four nights between the lakes, with a day up to the peaks.' },
    ],
    featured: true,
  },
  {
    slug: 'north-male',
    title: 'Water villa in North Malé',
    place: 'North Malé Atoll',
    region: 'Maldives',
    nights: 5,
    style: 'Beach',
    summary:
      'Five nights in a water villa a short speedboat from Malé. Half board, housekeeping, and nothing else on the plan unless you add it.',
    fromPrice: 214000,
    ...photo('photo-1514282401047-d79a71a590e8', 'Overwater villa on a Maldivian lagoon'),
    stay: 'Water villa with direct lagoon access',
    stayLevel: 'Water villa, half board',
    bestTime: 'January to April',
    includes: [
      'Five nights in a water villa',
      'Half board',
      'Speedboat transfers',
      'Taxes and service charge at the resort',
    ],
    route: [
      { title: 'Malé', nights: 0, tag: 'Arrival', detail: 'Meet and the boat across, timed to your flight.' },
      { title: 'North Malé', nights: 5, detail: 'The rest of the stay is on the villa. Excursions are quoted only if you ask.' },
    ],
  },
  {
    slug: 'rome-amalfi',
    title: 'Rome, then the Amalfi coast',
    place: 'Rome and Positano',
    region: 'Italy',
    nights: 8,
    style: 'City',
    summary:
      'Four nights in Rome, then a private car south to a hotel above Positano. The coast days stay in one place.',
    fromPrice: 268000,
    ...photo('photo-1534445867742-43195f401b6c', 'Positano stacked above the Tyrrhenian sea'),
    stay: 'A central hotel in Rome, then a cliff hotel in Positano',
    stayLevel: 'City hotel, then a cliff hotel',
    bestTime: 'April to June, and September',
    includes: [
      'Eight nights',
      'Breakfast',
      'Private car from Rome to Positano',
      'One reserved table in each city, if you want dinner arranged',
    ],
    route: [
      { title: 'Rome', nights: 4, detail: 'Four nights on foot. Tickets for one site are booked ahead.' },
      { title: 'Positano', nights: 4, detail: 'Four nights. A boat to Capri only if the sea is calm.' },
    ],
  },
  {
    slug: 'manali-solang',
    title: 'Manali and the Solang valley',
    place: 'Manali',
    region: 'Himachal',
    nights: 6,
    style: 'Mountains',
    summary:
      'A cedar-forest hotel above the town, with the Solang valley on one day and the rest left for walking. No camp is added to fill the itinerary.',
    fromPrice: 84000,
    ...photo('photo-1626621341517-bbf3d9990a23', 'Pine forest and snow peaks above Manali'),
    stay: 'A hotel in the forest above Manali town',
    stayLevel: 'Forest hotel',
    bestTime: 'March to June, and October',
    includes: [
      'Six nights',
      'Breakfast and dinner',
      'Private car from Chandigarh or the local airport',
      'A day in Solang with a driver who waits',
    ],
    route: [
      { title: 'Manali', nights: 6, detail: 'Chandigarh or Bhuntar, then the valley road into a hotel above the town.' },
      { title: 'Solang', nights: 0, tag: 'Day out', detail: 'One day toward Solang or Naggar. The other days stay at the hotel.' },
    ],
  },
  {
    slug: 'havelock-neil',
    title: 'Havelock and Neil Island',
    place: 'Havelock and Neil',
    region: 'Andaman',
    nights: 5,
    style: 'Beach',
    summary:
      'Two beaches, two ferries, and hotels close enough to walk to the water. Snorkelling is arranged on one morning.',
    fromPrice: 92000,
    ...photo('photo-1544551763-46a013bb70d5', 'Clear shallow water over a coral beach'),
    stay: 'Beach hotels on Havelock and Neil',
    stayLevel: 'Beach hotels',
    bestTime: 'November to April',
    includes: [
      'Five nights',
      'Breakfast',
      'Ferry tickets between the islands',
      'One guided snorkel morning',
    ],
    route: [
      { title: 'Port Blair to Havelock', nights: 3, detail: 'The morning ferry and three nights on the beach.' },
      { title: 'Neil Island', nights: 2, detail: 'Two nights, then the ferry back for the flight.' },
    ],
  },
  {
    slug: 'bangkok-krabi-phuket',
    title: 'Bangkok, Krabi and Phuket',
    place: 'Bangkok and the Andaman coast',
    region: 'Thailand',
    nights: 7,
    style: 'Beach',
    summary:
      'Two nights in Bangkok, then the limestone coast at Krabi and a quieter end in Phuket. One island day by longtail boat, the rest on the sand.',
    fromPrice: 78000,
    ...photo('photo-1552465011-b4e21bf6e79a', 'Longtail boats below a limestone cliff near Krabi'),
    stay: 'A river hotel in Bangkok, then beach hotels in Krabi and Phuket',
    stayLevel: 'River and beach hotels',
    bestTime: 'November to February',
    includes: [
      'Seven nights',
      'Breakfast',
      'Domestic flight Bangkok to Krabi',
      'Private transfers, and one island day by longtail',
    ],
    route: [
      { title: 'Bangkok', nights: 2, detail: 'The river, the Grand Palace in the morning, and the night markets.' },
      { title: 'Krabi', nights: 3, detail: 'Railay and the islands by longtail, on the calmest day of the three.' },
      { title: 'Phuket', nights: 2, detail: 'A south-coast beach away from Patong, before the flight home.' },
    ],
    featured: true,
  },
  {
    slug: 'ubud-seminyak',
    title: 'Ubud, then the Seminyak coast',
    place: 'Ubud and Seminyak',
    region: 'Bali',
    nights: 6,
    style: 'Beach',
    summary:
      'Three nights among the rice terraces above Ubud, then three by the sea in Seminyak. Temples are planned around the light, not the coach parties.',
    fromPrice: 72000,
    ...photo('photo-1537996194471-e657df975ab4', 'Lake temple at Ulun Danu Beratan in Bali'),
    stay: 'A valley hotel in Ubud, then a beach hotel in Seminyak',
    stayLevel: 'Valley, then beach',
    bestTime: 'May to September',
    includes: [
      'Six nights',
      'Breakfast',
      'Private car and driver for the transfers and one temple day',
      'Airport transfers',
    ],
    route: [
      { title: 'Ubud', nights: 3, detail: 'Rice terraces at dawn, a temple day with a driver, and the town on foot.' },
      { title: 'Seminyak', nights: 3, detail: 'The west coast, sunsets at Tanah Lot, and nothing else booked.' },
    ],
    featured: true,
  },
  {
    slug: 'hanoi-halong-hoian',
    title: 'Hanoi, Ha Long Bay and Hoi An',
    place: 'North and central Vietnam',
    region: 'Vietnam',
    nights: 8,
    style: 'Water',
    summary:
      'The old quarter in Hanoi, one night on a small ship in Ha Long Bay, then the lantern town of Hoi An. Saigon closes the trip.',
    fromPrice: 118000,
    ...photo('photo-1528127269322-539801943592', 'Limestone islands rising from Ha Long Bay'),
    stay: 'Old-quarter hotels, an overnight cruise, then a river hotel in Hoi An',
    stayLevel: 'Boutique hotels and a cruise',
    bestTime: 'February to April',
    includes: [
      'Eight nights, one of them on the bay',
      'Breakfast, and all meals on the cruise',
      'Two domestic flights',
      'Private transfers throughout',
    ],
    route: [
      { title: 'Hanoi', nights: 2, detail: 'The old quarter, the lake, and street food with a local host.' },
      { title: 'Ha Long Bay', nights: 1, detail: 'A small ship among the karsts, with kayaks in the morning.' },
      { title: 'Hoi An', nights: 3, detail: 'Lanterns, tailors, and the beach at An Bang on the quiet day.' },
      { title: 'Ho Chi Minh City', nights: 2, detail: 'Saigon, and the Mekong delta if you want the day.' },
    ],
  },
  {
    slug: 'dubai-desert',
    title: 'Dubai, and a night in the desert',
    place: 'Dubai',
    region: 'Dubai',
    nights: 4,
    style: 'City',
    summary:
      'Three nights downtown with the old creek and the souks on foot, then a night at a desert camp instead of the usual dune-bashing evening.',
    fromPrice: 64000,
    ...photo('photo-1512453979798-5ea266f8880c', 'Dubai skyline at sunset with the Burj Khalifa'),
    stay: 'A downtown hotel, then a desert camp',
    stayLevel: 'City hotel, then the desert',
    bestTime: 'November to March',
    includes: [
      'Four nights',
      'Breakfast, and dinner at the camp',
      'Burj Khalifa tickets at a booked time',
      'Airport and desert transfers',
    ],
    route: [
      { title: 'Downtown Dubai', nights: 3, detail: 'The creek by abra, the souks, and the tower at sunset.' },
      { title: 'The desert', nights: 1, detail: 'A camp in the dunes, dinner under the sky, and back after breakfast.' },
    ],
  },
]

export const offers: TravelOffer[] = [
  {
    id: 'feb-north-male',
    packageSlug: 'north-male',
    season: 'February',
    title: 'A water villa in North Malé',
    note: 'Five nights, half board, for February arrivals into Malé.',
  },
  {
    id: 'dec-kerala',
    packageSlug: 'kerala-backwaters',
    season: 'December',
    title: 'A private houseboat in December',
    note: 'The second week of December, with the boat held before the holiday rush.',
  },
  {
    id: 'mar-bhutan',
    packageSlug: 'paro-punakha',
    season: 'March',
    title: 'Paro while the valleys are clear',
    note: 'March departures, before the spring crowds on the Tiger’s Nest trail.',
  },
  {
    id: 'mar-japan',
    packageSlug: 'kyoto-tokyo',
    season: 'Late March',
    title: 'Kyoto and Tokyo at the end of March',
    note: 'Nine nights timed for late March. Blossom is never promised.',
  },
]

export function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function findPackage(slug: string | null | undefined) {
  if (!slug) return undefined
  return packages.find((item) => item.slug === slug)
}

export function findOffer(id: string | null | undefined) {
  if (!id) return undefined
  return offers.find((item) => item.id === id)
}

export function packageRegions(): string[] {
  return destinationGroups.flatMap((group) =>
    destinations.filter((place) => place.group === group.id).map((place) => place.name),
  )
}

export function packagesFor(region: string) {
  return packages.filter((item) => item.region === region)
}

export function nightsLabel(stop: RouteStop) {
  if (stop.nights === 0) return stop.tag ?? 'Day out'
  return `${stop.nights} ${stop.nights === 1 ? 'night' : 'nights'}`
}

export function routeLine(item: TravelPackage) {
  return item.route.map((stop) => stop.title).join(' > ')
}

export function filterPackages(query: string, region: string) {
  const q = query.trim().toLowerCase()
  const known = packageRegions().includes(region)
  return packages.filter((item) => {
    if (known && item.region !== region) return false
    if (!q) return true
    const haystack = [
      item.title,
      item.place,
      item.region,
      item.style,
      item.stayLevel,
      item.summary,
      routeLine(item),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(q)
  })
}
