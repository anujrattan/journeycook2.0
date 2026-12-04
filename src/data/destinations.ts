export type DestinationGroupId = 'india' | 'short-haul' | 'long-haul'

export const destinationGroups: { id: DestinationGroupId; title: string; blurb: string }[] = [
  { id: 'india', title: 'India', blurb: 'No visa, short flights, and the season that suits each coast and hill.' },
  { id: 'short-haul', title: 'A short flight away', blurb: 'Islands, Southeast Asia, and the Gulf, mostly under five hours from India.' },
  { id: 'long-haul', title: 'Further out', blurb: 'Japan and Europe, with the rail and the visa sorted before you fly.' },
]

export type EntryType = 'domestic' | 'visa-free' | 'on-arrival' | 'e-visa' | 'visa'

export const entryLabels: Record<EntryType, string> = {
  domestic: 'No passport needed',
  'visa-free': 'Visa-free',
  'on-arrival': 'Visa on arrival',
  'e-visa': 'E-visa',
  visa: 'Visa needed',
}

/** Visa-free or on arrival for Indian passports */
export function isEasyEntry(entry: EntryType) {
  return entry === 'visa-free' || entry === 'on-arrival'
}

export type Destination = {
  slug: string
  /** Matches TravelPackage.region */
  name: string
  group: DestinationGroupId
  tagline: string
  intro: string
  idealNights: string
  /** Months (1–12) when the weather is at its best */
  bestMonths: number[]
  /** Months that work, with some trade-off */
  goodMonths: number[]
  visa: string
  /** How entry works on an Indian passport, for filtering */
  entry: EntryType
  landAt: { name: string; note: string }[]
  places: { name: string; note: string }[]
  thingsToDo: string[]
  image: string
  imageAlt: string
}

const photo = (id: string, alt: string) => ({
  image: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`,
  imageAlt: alt,
})

export const destinations: Destination[] = [
  {
    slug: 'kerala',
    name: 'Kerala',
    group: 'india',
    tagline: 'Backwaters, spice hills, and the old port at Kochi.',
    intro:
      'Kerala is slow by design. A houseboat on the Alleppey canals, the fishing nets at Fort Kochi, tea estates in Munnar, and a coast that empties out after the holidays.',
    idealNights: '5–8 nights',
    bestMonths: [11, 12, 1, 2],
    goodMonths: [10, 3],
    visa: 'A domestic trip. Carry a government photo ID for flights and hotels.',
    entry: 'domestic',
    landAt: [
      { name: 'Kochi (COK)', note: 'The closest airport for Fort Kochi, Alleppey, and Munnar.' },
      { name: 'Thiruvananthapuram (TRV)', note: 'For Varkala, Kovalam, and the far south.' },
    ],
    places: [
      { name: 'Fort Kochi', note: 'The old port, with colonial streets and the Chinese fishing nets.' },
      { name: 'Alleppey', note: 'The backwaters, best seen from a private houseboat.' },
      { name: 'Munnar', note: 'Tea estates in the Western Ghats, cool even in summer.' },
      { name: 'Thekkady', note: 'Spice gardens and the Periyar reserve.' },
      { name: 'Varkala', note: 'Cliffs above a long west-coast beach.' },
    ],
    thingsToDo: [
      'A night or two on a private houseboat',
      'Sunset at the Fort Kochi fishing nets',
      'A Kathakali performance, make-up included',
      'Walking a tea estate above Munnar',
      'An Ayurveda treatment that is more than a spa menu',
    ],
    ...photo('photo-1602216056096-3b40cc0c9944', 'Houseboat on a palm-lined Kerala backwater'),
  },
  {
    slug: 'rajasthan',
    name: 'Rajasthan',
    group: 'india',
    tagline: 'Forts, palace hotels, and the desert light.',
    intro:
      'Rajasthan is best done by car, a few cities at a time. Jaipur for the bazaars, Jodhpur under Mehrangarh, Udaipur on its lakes, and Jaisalmer if you want the dunes.',
    idealNights: '7–10 nights',
    bestMonths: [11, 12, 1, 2],
    goodMonths: [10, 3],
    visa: 'A domestic trip. Carry a government photo ID for flights and hotels.',
    entry: 'domestic',
    landAt: [
      { name: 'Jaipur (JAI)', note: 'The usual start, with the most flights.' },
      { name: 'Udaipur (UDR)', note: 'Fly out from here to avoid doubling back.' },
    ],
    places: [
      { name: 'Jaipur', note: 'The pink city, Amber fort, and the bazaars.' },
      { name: 'Jodhpur', note: 'The blue town below Mehrangarh.' },
      { name: 'Udaipur', note: 'Lake palaces and long evenings on the water.' },
      { name: 'Jaisalmer', note: 'A sandstone fort at the edge of the Thar.' },
    ],
    thingsToDo: [
      'Morning at Amber before the crowds',
      'Mehrangarh fort and a walk through the blue lanes',
      'A boat on Lake Pichola at sunset',
      'A night in a palace hotel',
      'A camp in the Thar near Jaisalmer',
    ],
    ...photo('photo-1477587458883-47145ed94245', 'Sandstone courtyard of a Rajasthan palace'),
  },
  {
    slug: 'himachal',
    name: 'Himachal',
    group: 'india',
    tagline: 'Cedar forests, apple valleys, and snow when you want it.',
    intro:
      'Himachal works best when you stay longer in fewer places. Manali for the forest and the Solang valley, with Kasol, Naggar, and Spiti further in for those with more days.',
    idealNights: '5–7 nights',
    bestMonths: [4, 5, 6, 10],
    goodMonths: [3, 9, 12, 1],
    visa: 'A domestic trip. Some high passes need a permit, which the desk arranges.',
    entry: 'domestic',
    landAt: [
      { name: 'Chandigarh (IXC)', note: 'The most reliable flights, then the valley road by car.' },
      { name: 'Bhuntar (KUU)', note: 'Close to Manali, with fewer flights that are weather-dependent.' },
    ],
    places: [
      { name: 'Manali', note: 'Old Manali and the forest above the town.' },
      { name: 'Solang', note: 'Snow in winter, meadows in summer.' },
      { name: 'Naggar', note: 'A castle and a quieter side of the valley.' },
      { name: 'Kasol', note: 'The Parvati valley and its riverside villages.' },
    ],
    thingsToDo: [
      'A forest walk to Jogini falls',
      'Solang valley, by car with a driver who waits',
      'Naggar castle and the Roerich gallery',
      'Atal tunnel to Sissu when the road is open',
    ],
    ...photo('photo-1626621341517-bbf3d9990a23', 'Pine forest and snow peaks above Manali'),
  },
  {
    slug: 'andaman',
    name: 'Andaman',
    group: 'india',
    tagline: 'Clear water and white sand, without a passport.',
    intro:
      'The Andaman islands give you a proper beach holiday inside India. Havelock for Radhanagar beach and diving, Neil for a slower day or two.',
    idealNights: '5–7 nights',
    bestMonths: [11, 12, 1, 2, 3, 4],
    goodMonths: [10, 5],
    visa: 'A domestic trip. Ferry tickets need ID, and the desk books them ahead.',
    entry: 'domestic',
    landAt: [
      { name: 'Port Blair (IXZ)', note: 'Now Sri Vijaya Puram. The only airport, with ferries onward.' },
    ],
    places: [
      { name: 'Havelock (Swaraj Dweep)', note: 'Radhanagar beach and the best diving.' },
      { name: 'Neil (Shaheed Dweep)', note: 'Small, flat, and quiet, with a natural rock bridge.' },
      { name: 'Port Blair', note: 'Cellular Jail and the ferry jetty.' },
    ],
    thingsToDo: [
      'Sunset at Radhanagar beach',
      'A first dive or a guided snorkel at Havelock',
      'Cycling around Neil island',
      'The light and sound show at Cellular Jail',
    ],
    ...photo('photo-1544551763-46a013bb70d5', 'Clear shallow water over a coral beach'),
  },
  {
    slug: 'maldives',
    name: 'Maldives',
    group: 'short-haul',
    tagline: 'A water villa, and nothing else on the plan.',
    intro:
      'The Maldives is about choosing the right island. Distance from Malé decides how you arrive, by speedboat or seaplane, and the meal plan matters more than the brochure.',
    idealNights: '4–6 nights',
    bestMonths: [1, 2, 3, 4],
    goodMonths: [11, 12],
    visa: 'Free 30-day visa on arrival for Indian passports.',
    entry: 'on-arrival',
    landAt: [
      { name: 'Malé (MLE)', note: 'Every resort transfer starts here, by speedboat or seaplane.' },
    ],
    places: [
      { name: 'North Malé Atoll', note: 'Short speedboat transfers, good for shorter trips.' },
      { name: 'South Malé Atoll', note: 'Quieter islands, still reachable by boat.' },
      { name: 'Baa Atoll', note: 'A UNESCO biosphere, with manta season in the middle of the year.' },
    ],
    thingsToDo: [
      'Snorkelling the house reef from your villa',
      'A sandbank picnic',
      'A sunset dolphin cruise',
      'A night dive, if you are certified',
    ],
    ...photo('photo-1514282401047-d79a71a590e8', 'Overwater villa on a Maldivian lagoon'),
  },
  {
    slug: 'sri-lanka',
    name: 'Sri Lanka',
    group: 'short-haul',
    tagline: 'Forts, tea country, and the south coast, in one short flight.',
    intro:
      'Sri Lanka packs a lot into a week. Galle fort and the south coast, the hill country around Ella and Nuwara Eliya, and the rock at Sigiriya in the middle.',
    idealNights: '6–9 nights',
    bestMonths: [12, 1, 2, 3, 4],
    goodMonths: [11, 8],
    visa: 'An electronic travel authorisation (ETA) is needed before you fly.',
    entry: 'e-visa',
    landAt: [
      { name: 'Colombo (CMB)', note: 'The only practical international arrival.' },
    ],
    places: [
      { name: 'Galle', note: 'A walled fort town above the sea.' },
      { name: 'Sigiriya', note: 'The rock fortress, best climbed early.' },
      { name: 'Ella', note: 'Hill country, tea, and the Nine Arches bridge.' },
      { name: 'Tangalle', note: 'Long, quiet beaches on the south coast.' },
    ],
    thingsToDo: [
      'Walking the ramparts of Galle fort at dusk',
      'The hill-country train through the tea estates',
      'Sigiriya rock before the heat',
      'A safari at Yala or Udawalawe',
    ],
    ...photo('photo-1588598198321-9735fd52455b', 'Ramparts of Galle fort above the sea'),
  },
  {
    slug: 'bhutan',
    name: 'Bhutan',
    group: 'short-haul',
    tagline: 'Monasteries, valleys, and a slower kind of trip.',
    intro:
      'Bhutan is planned with a licensed guide and driver from the day you land. Paro for Tiger’s Nest, Punakha for the dzong and the valley, Thimphu if you have the time.',
    idealNights: '5–8 nights',
    bestMonths: [3, 4, 10, 11],
    goodMonths: [5, 9, 12],
    visa: 'No visa for Indian passports. An entry permit is issued, and a daily development fee applies.',
    entry: 'visa-free',
    landAt: [
      { name: 'Paro (PBH)', note: 'Bhutan’s only international airport, with flights from Delhi and Kolkata.' },
      { name: 'Phuentsholing (by road)', note: 'Overland from Bagdogra, if you prefer to drive in.' },
    ],
    places: [
      { name: 'Paro', note: 'Tiger’s Nest and the quietest town of the three.' },
      { name: 'Punakha', note: 'The dzong at the meeting of two rivers.' },
      { name: 'Thimphu', note: 'The capital, with the weekend market.' },
    ],
    thingsToDo: [
      'The hike to Tiger’s Nest',
      'Punakha dzong and the suspension bridge',
      'Dochula pass on a clear morning',
      'A farmhouse dinner with a local family',
    ],
    ...photo('photo-1544735716-392fe2489ffa', 'Prayer flags above a Himalayan valley in Bhutan'),
  },
  {
    slug: 'thailand',
    name: 'Thailand',
    group: 'short-haul',
    tagline: 'Bangkok, then the islands and limestone coast.',
    intro:
      'Thailand is easy to do well and easy to do badly. Bangkok for two nights, then the Andaman coast at Krabi and Phuket, or the Gulf islands if you travel mid-year.',
    idealNights: '6–9 nights',
    bestMonths: [11, 12, 1, 2],
    goodMonths: [3, 4, 10],
    visa: 'Visa-free for short stays on an Indian passport, with an arrival card filed online.',
    entry: 'visa-free',
    landAt: [
      { name: 'Bangkok (BKK)', note: 'Most direct flights from India land here.' },
      { name: 'Phuket (HKT)', note: 'Direct from several Indian cities, for a beach-first trip.' },
      { name: 'Krabi (KBV)', note: 'A short hop from Bangkok, closest to Railay.' },
    ],
    places: [
      { name: 'Bangkok', note: 'The river, the temples, and the markets at night.' },
      { name: 'Krabi', note: 'Railay, limestone cliffs, and island days.' },
      { name: 'Phuket', note: 'Beaches on the south coast, away from Patong.' },
      { name: 'Chiang Mai', note: 'The old city and the hills in the north.' },
      { name: 'Koh Samui', note: 'The Gulf island for the middle of the year.' },
    ],
    thingsToDo: [
      'The Grand Palace and Wat Pho in the morning',
      'An island day by longtail from Krabi',
      'Phi Phi before the day boats arrive',
      'A cooking class in Chiang Mai',
      'A night market for dinner',
    ],
    ...photo('photo-1552465011-b4e21bf6e79a', 'Longtail boats below a limestone cliff near Krabi'),
  },
  {
    slug: 'bali',
    name: 'Bali',
    group: 'short-haul',
    tagline: 'Rice terraces, temples, and a coast for every mood.',
    intro:
      'Bali rewards splitting the stay. Ubud in the hills for the temples and terraces, then the coast, whether that is Seminyak, Uluwatu, or a night across on Nusa Penida.',
    idealNights: '6–9 nights',
    bestMonths: [5, 6, 7, 8, 9],
    goodMonths: [4, 10],
    visa: 'A paid visa on arrival, or an e-VOA applied for before you fly.',
    entry: 'on-arrival',
    landAt: [
      { name: 'Denpasar (DPS)', note: 'The island’s airport, about an hour from Ubud.' },
    ],
    places: [
      { name: 'Ubud', note: 'Rice terraces, temples, and the forest.' },
      { name: 'Seminyak', note: 'Beach clubs and sunsets on the west coast.' },
      { name: 'Uluwatu', note: 'Cliff-top temples and surf beaches.' },
      { name: 'Nusa Penida', note: 'Dramatic cliffs and manta snorkelling.' },
    ],
    thingsToDo: [
      'Tegallalang terraces at dawn',
      'Ulun Danu and Tanah Lot temples',
      'The Kecak dance at Uluwatu',
      'A day on Nusa Penida',
      'Sunrise on Mount Batur',
    ],
    ...photo('photo-1537996194471-e657df975ab4', 'Lake temple at Ulun Danu Beratan in Bali'),
  },
  {
    slug: 'vietnam',
    name: 'Vietnam',
    group: 'short-haul',
    tagline: 'Old quarters, karst bays, and the lantern town.',
    intro:
      'Vietnam is long, so the plan picks a direction. Hanoi and Ha Long in the north, Hoi An in the middle, and Saigon or the Mekong at the end.',
    idealNights: '8–12 nights',
    bestMonths: [2, 3, 4],
    goodMonths: [1, 5, 12],
    visa: 'An e-visa, applied for online before you fly.',
    entry: 'e-visa',
    landAt: [
      { name: 'Hanoi (HAN)', note: 'For the north and Ha Long Bay.' },
      { name: 'Da Nang (DAD)', note: 'Thirty minutes from Hoi An.' },
      { name: 'Ho Chi Minh City (SGN)', note: 'For the south and the Mekong delta.' },
    ],
    places: [
      { name: 'Hanoi', note: 'The old quarter and the lakes.' },
      { name: 'Ha Long Bay', note: 'A night on the water among the karsts.' },
      { name: 'Hoi An', note: 'The lantern town and its tailors.' },
      { name: 'Ho Chi Minh City', note: 'Saigon’s markets and the delta beyond.' },
    ],
    thingsToDo: [
      'An overnight cruise in Ha Long Bay',
      'Hoi An by lantern light',
      'Street food in Hanoi with a local host',
      'The Cu Chi tunnels or the Mekong delta',
    ],
    ...photo('photo-1528127269322-539801943592', 'Limestone islands rising from Ha Long Bay'),
  },
  {
    slug: 'dubai',
    name: 'Dubai',
    group: 'short-haul',
    tagline: 'The skyline, the old creek, and a night in the dunes.',
    intro:
      'Dubai is a short flight and an easy long weekend. Downtown for the tower and the malls, the creek and souks for the older city, and the desert for a night under the sky.',
    idealNights: '4–5 nights',
    bestMonths: [11, 12, 1, 2, 3],
    goodMonths: [10, 4],
    visa: 'A tourist visa, issued online before you fly.',
    entry: 'e-visa',
    landAt: [
      { name: 'Dubai (DXB)', note: 'Direct from most Indian cities.' },
    ],
    places: [
      { name: 'Downtown', note: 'Burj Khalifa and the fountains.' },
      { name: 'Deira and the creek', note: 'Abras, the gold souk, and the spice souk.' },
      { name: 'The desert', note: 'Dunes and camps an hour out of the city.' },
      { name: 'Abu Dhabi', note: 'The Grand Mosque and the Louvre, as a day trip.' },
    ],
    thingsToDo: [
      'Burj Khalifa at a booked sunset slot',
      'An abra across the creek to the souks',
      'A night at a desert camp',
      'A day in Abu Dhabi',
    ],
    ...photo('photo-1512453979798-5ea266f8880c', 'Dubai skyline at sunset with the Burj Khalifa'),
  },
  {
    slug: 'japan',
    name: 'Japan',
    group: 'long-haul',
    tagline: 'Kyoto’s temples, Tokyo’s neighbourhoods, and the trains between.',
    intro:
      'Japan works on rails. Kyoto for the temples and old streets, Tokyo for its neighbourhoods, and the Shinkansen between them, reserved before you fly.',
    idealNights: '8–12 nights',
    bestMonths: [3, 4, 10, 11],
    goodMonths: [5, 12],
    visa: 'A visa is required. Japan’s e-visa is open to Indian passport holders.',
    entry: 'e-visa',
    landAt: [
      { name: 'Tokyo (NRT or HND)', note: 'Haneda is closer to the city.' },
      { name: 'Osaka Kansai (KIX)', note: 'The easiest arrival for Kyoto.' },
    ],
    places: [
      { name: 'Kyoto', note: 'Temples, gardens, and the old wooden streets.' },
      { name: 'Tokyo', note: 'A dozen neighbourhoods, each its own city.' },
      { name: 'Osaka', note: 'Food, and a short hop to Nara.' },
      { name: 'Hakone', note: 'Hot springs, with Fuji on a clear day.' },
    ],
    thingsToDo: [
      'Fushimi Inari at first light',
      'A night in a ryokan with an onsen',
      'The Shinkansen with a reserved seat',
      'Nara’s deer park as a day trip',
    ],
    ...photo('photo-1493976040374-85c8e12f0c0e', 'A wooden temple corridor in Kyoto'),
  },
  {
    slug: 'italy',
    name: 'Italy',
    group: 'long-haul',
    tagline: 'Rome, the coast, and the hill towns in between.',
    intro:
      'Italy is best in two or three bases rather than a city a day. Rome, then Florence or the Amalfi coast, with Venice if the dates allow.',
    idealNights: '8–12 nights',
    bestMonths: [4, 5, 6, 9],
    goodMonths: [7, 8, 10],
    visa: 'A Schengen visa is required. Apply well ahead of your dates.',
    entry: 'visa',
    landAt: [
      { name: 'Rome (FCO)', note: 'The usual start, with connections from India.' },
      { name: 'Naples (NAP)', note: 'For the Amalfi coast and Capri.' },
      { name: 'Milan (MXP)', note: 'For the lakes and Venice.' },
    ],
    places: [
      { name: 'Rome', note: 'Four nights is not too many.' },
      { name: 'Florence', note: 'The Renaissance, and Tuscany beyond.' },
      { name: 'Amalfi coast', note: 'Positano and Ravello above the sea.' },
      { name: 'Venice', note: 'Best with a night, not a day trip.' },
    ],
    thingsToDo: [
      'The Vatican with a timed ticket',
      'A boat to Capri on a calm day',
      'A Tuscan winery lunch',
      'Venice early, before the day visitors',
    ],
    ...photo('photo-1534445867742-43195f401b6c', 'Positano stacked above the Tyrrhenian sea'),
  },
  {
    slug: 'switzerland',
    name: 'Switzerland',
    group: 'long-haul',
    tagline: 'Lakes, peaks, and trains that run to the minute.',
    intro:
      'Switzerland is planned around the rail pass. A lake city, then the mountains at Interlaken or Zermatt, with one scenic railway rather than three.',
    idealNights: '6–9 nights',
    bestMonths: [6, 7, 8, 9],
    goodMonths: [5, 12, 1, 2],
    visa: 'A Schengen visa is required. Apply well ahead of your dates.',
    entry: 'visa',
    landAt: [
      { name: 'Zurich (ZRH)', note: 'Trains from the airport to Lucerne in about an hour.' },
      { name: 'Geneva (GVA)', note: 'For Montreux and the French-speaking west.' },
    ],
    places: [
      { name: 'Lucerne', note: 'The lake, the old town, and Mount Pilatus.' },
      { name: 'Interlaken', note: 'Between two lakes, below the Jungfrau.' },
      { name: 'Zermatt', note: 'Car-free, under the Matterhorn.' },
      { name: 'Montreux', note: 'Lake Geneva and Chillon castle.' },
    ],
    thingsToDo: [
      'Jungfraujoch on a clear day',
      'A lake steamer on Lucerne',
      'One scenic train, the Glacier or GoldenPass',
      'A walk between villages above Lauterbrunnen',
    ],
    ...photo('photo-1530122037265-a5f1f91d3b99', 'Alpine lake and peaks above Interlaken'),
  },
]

export function findDestination(slug: string | null | undefined) {
  if (!slug) return undefined
  return destinations.find((place) => place.slug === slug)
}

export function destinationFor(region: string) {
  return destinations.find((place) => place.name === region)
}

export const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

export function inSeason(month: number) {
  const best = destinations.filter((place) => place.bestMonths.includes(month))
  const good = destinations.filter((place) => place.goodMonths.includes(month))
  return { best, good }
}

/** Find a destination the visitor probably means, from free text. */
export function matchDestination(query: string) {
  const q = query.trim().toLowerCase()
  if (!q) return undefined
  return (
    destinations.find((place) => place.name.toLowerCase() === q) ??
    destinations.find(
      (place) =>
        place.name.toLowerCase().includes(q) ||
        place.places.some((stop) => stop.name.toLowerCase().includes(q)),
    )
  )
}

/** Turn [11, 12, 1, 2] into "November to February". Falls back to a list for gaps. */
export function monthRange(months: number[]) {
  if (months.length === 0) return '—'
  const set = new Set(months)
  // find a start month whose previous month is not in the set
  const start = months.find((month) => !set.has(month === 1 ? 12 : month - 1))
  if (start === undefined) return 'All year'
  const run: number[] = []
  let cursor = start
  while (set.has(cursor)) {
    run.push(cursor)
    cursor = cursor === 12 ? 1 : cursor + 1
  }
  if (run.length !== months.length) {
    return months.map((month) => monthNames[month - 1].slice(0, 3)).join(', ')
  }
  if (run.length === 1) return monthNames[run[0] - 1]
  return `${monthNames[run[0] - 1]} to ${monthNames[run[run.length - 1] - 1]}`
}
