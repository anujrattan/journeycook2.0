import type { TravelPackage } from './catalog'

/**
 * Group plans the desk has already run. Titles stay on the destination.
 * Client names, phone numbers, and pickup addresses stay in the source files.
 */
const photo = (id: string, alt: string) => ({
  image: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`,
  imageAlt: alt,
})

const groupExcludes = [
  'Visa fees and travel insurance',
  'Tips, porterage, and personal spending',
  'Anything not listed above',
]

export const groupItineraries: TravelPackage[] = [
  {
    slug: 'danang-hochiminh',
    title: 'Da Nang, then Ho Chi Minh City',
    place: 'Da Nang and Ho Chi Minh City',
    region: 'Vietnam',
    nights: 6,
    style: 'City',
    summary:
      'Three nights in Da Nang for the city, Hoi An, and the Golden Bridge, then three in Ho Chi Minh City for the river, the Mekong, and a last morning in the shops. Indian meals throughout.',
    fromPrice: 0,
    groupDeparture: 'October departure',
    ...photo('photo-1559592413-7cec4d0cae2b', 'The Golden Bridge at Ba Na Hills, held up by stone hands, with sky behind it'),
    stay: 'A hotel in Da Nang, then one in Ho Chi Minh City',
    stayLevel: 'City hotels',
    bestTime: 'October',
    includes: [
      'Six nights, three in each city',
      'Flights from India, and the flight from Da Nang to Ho Chi Minh City',
      'Indian meals, as set for the group',
      'Hoi An, Ba Na Hills and the Golden Bridge, a dinner cruise, and the Mekong delta',
      'A gala dinner in Da Nang',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'Da Nang',
        nights: 3,
        detail:
          'A half day in the city on arrival, then Hoi An: the coconut village and basket boats, the ancient town, and lanterns on the river. The next day is Ba Na Hills, the cable car, and the Golden Bridge, with a gala dinner back in Da Nang.',
      },
      {
        title: 'Ho Chi Minh City',
        nights: 3,
        detail:
          'Fly south. The first evening is a dinner cruise. Then a day on the Mekong at My Tho, a city day, and a last morning for shopping before the airport.',
      },
    ],
  },
  {
    slug: 'phuket-group',
    title: 'Phuket, with a day on Phi Phi',
    place: 'Phuket',
    region: 'Thailand',
    nights: 4,
    style: 'Beach',
    summary:
      'Four nights on Phuket for a group: Phi Phi, a free afternoon, a sunset yacht, and a gala. Indian meals, and the flights are part of the plan.',
    fromPrice: 0,
    groupDeparture: 'Late November departure',
    ...photo('photo-1552465011-b4e21bf6e79a', 'A long-tail boat on clear water, with open sky above the cliffs'),
    stay: 'A beach hotel in Phuket',
    stayLevel: 'Beach hotel',
    bestTime: 'Late November',
    includes: [
      'Four nights in Phuket',
      'Flights from India',
      'Indian meals, as set for the group',
      'A day on Phi Phi, and a sunset yacht',
      'A gala dinner',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'Phuket',
        nights: 4,
        detail:
          'Land, lunch, and a pool evening. The next day is Phi Phi. Then a free afternoon and a sunset yacht, a day for shopping and the gala, and a late lunch before the flight home.',
      },
    ],
  },
  {
    slug: 'phu-quoc',
    title: 'Five nights on Phu Quoc',
    place: 'Phu Quoc',
    region: 'Vietnam',
    nights: 5,
    style: 'Beach',
    summary:
      'A slower island week: the cable car and a four-island boat, the safari and Grand World, VinWonders, and Sunset Town for the Kiss Bridge and the evening show.',
    fromPrice: 0,
    groupDeparture: 'November departure',
    ...photo('photo-1507525428034-b723cf961d3e', 'A quiet beach at sunset, with open sky above the water'),
    stay: 'Paralia Phu Quoc, or a Melia Vinpearl pool villa',
    stayLevel: 'Beach hotel or a pool villa',
    bestTime: 'November',
    includes: [
      'Five nights',
      'Private airport transfers',
      'Hon Thom cable car and the four-island speedboat, with lunch',
      'VinWonders, with lunch',
      'Sunset Town, the Kiss Bridge, and the Kiss of the Sea show',
    ],
    excludes: [
      'Flights, visa fees, and travel insurance',
      'The safari tram, and meals inside the safari',
      'The VinWonders buggy',
      'Tips and personal spending',
    ],
    route: [
      {
        title: 'The island',
        nights: 2,
        detail: 'A private transfer in, then a free evening. The next day is the Hon Thom cable car and a four-island speedboat, with a buffet lunch.',
      },
      {
        title: 'Safari and Grand World',
        nights: 1,
        detail: 'Vinpearl Safari and Grand World. The tram and meals inside the safari are extra. Grand World itself is free to enter.',
      },
      {
        title: 'VinWonders',
        nights: 1,
        detail: 'A day in the park with a buffet lunch. The buggy is extra.',
      },
      {
        title: 'Sunset Town',
        nights: 1,
        detail: 'The Kiss Bridge and the Kiss of the Sea show, then breakfast and a private transfer to the airport.',
      },
    ],
  },
  {
    slug: 'dubai-four',
    title: 'Four nights in Dubai',
    place: 'Dubai',
    region: 'Dubai',
    nights: 4,
    style: 'City',
    summary:
      'Land in Abu Dhabi, stay in Dubai, leave from Dubai. Burj Khalifa, a desert dinner, a yacht, and a last day at the beach and Global Village or Miracle Garden.',
    fromPrice: 0,
    groupDeparture: '19–23 December 2026',
    ...photo('photo-1512453979798-5ea266f8880c', 'The Burj Khalifa above the fountains, with open sky'),
    stay: 'A hotel in Dubai',
    stayLevel: 'City hotel',
    bestTime: 'December',
    includes: [
      'Four nights with breakfast',
      'Flights from India, into Abu Dhabi and out of Dubai',
      'Burj Khalifa At The Top, and the fountains',
      'Dubai Frame, a desert safari with an ATV, and a private desert dinner',
      'A city tour, the Gold Souk, and a yacht',
      'A beach day, Global Village or Miracle Garden, and Dubai Mall',
      'Indian meals, including the desert dinner and the last-night dinner',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'Burj Khalifa',
        nights: 1,
        detail: 'Transfer from Abu Dhabi. At The Top, the fountains, and an Indian dinner.',
      },
      {
        title: 'The desert',
        nights: 1,
        detail: 'Dubai Frame, then a desert safari with an ATV and a private dinner in the dunes.',
      },
      {
        title: 'The Palm',
        nights: 1,
        detail: 'Palm Jumeirah and the Gold Souk by day, a yacht in the evening.',
      },
      {
        title: 'The beach',
        nights: 1,
        detail: 'A beach morning, Global Village or Miracle Garden, Dubai Mall, and dinner. Checkout is the next day, to Dubai airport.',
      },
    ],
  },
  {
    slug: 'dubai-five',
    title: 'Five nights in Dubai',
    place: 'Dubai',
    region: 'Dubai',
    nights: 5,
    style: 'City',
    summary:
      'The four-night Dubai group plan, plus a day for a water park and the Sky Views Edge Walk. Same routing: in through Abu Dhabi, out through Dubai.',
    fromPrice: 0,
    groupDeparture: '17–22 December 2026',
    ...photo('photo-1512453979798-5ea266f8880c', 'The Burj Khalifa above the fountains, with open sky'),
    stay: 'A hotel in Dubai',
    stayLevel: 'City hotel',
    bestTime: 'December',
    includes: [
      'Five nights with breakfast',
      'Flights from India, into Abu Dhabi and out of Dubai',
      'Burj Khalifa At The Top, and the fountains',
      'Dubai Frame, a desert safari with an ATV, and a private desert dinner',
      'A city tour, the Gold Souk, and a yacht',
      'A water park, and Sky Views with the Edge Walk',
      'A beach day, Global Village or Miracle Garden, and Dubai Mall',
      'Indian meals, including the desert dinner and the last-night dinner',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'Burj Khalifa',
        nights: 1,
        detail: 'Transfer from Abu Dhabi. At The Top, the fountains, and an Indian dinner.',
      },
      {
        title: 'The desert',
        nights: 1,
        detail: 'Dubai Frame, then a desert safari with an ATV and a private dinner in the dunes.',
      },
      {
        title: 'The Palm',
        nights: 1,
        detail: 'Palm Jumeirah and the Gold Souk by day, a yacht in the evening.',
      },
      {
        title: 'The water park',
        nights: 1,
        detail: 'A water park, then Sky Views Observatory and the Edge Walk.',
      },
      {
        title: 'The beach',
        nights: 1,
        detail: 'A beach morning, Global Village or Miracle Garden, Dubai Mall, and dinner. Checkout is the next day, to Dubai airport.',
      },
    ],
  },
  {
    slug: 'almaty',
    title: 'Almaty, city and the cable car',
    place: 'Almaty',
    region: 'Kazakhstan',
    nights: 4,
    style: 'Mountains',
    summary:
      'Four nights: the city and Koktobe, a day at Shymbulak, and an easy last afternoon before the flight. Indian meals. The year is set when the group confirms.',
    fromPrice: 0,
    groupDeparture: 'A May departure',
    ...photo('photo-1464822759023-fed622ff2c3b', 'Snow peaks under a wide sky, above a green valley'),
    stay: 'A city hotel in Almaty',
    stayLevel: 'City hotel',
    bestTime: 'May',
    includes: [
      'Four nights',
      'Flights from India',
      'Indian meals',
      'A city tour, Koktobe, and Shymbulak with the cable car',
      'Green Bazaar and the Rakhat chocolate shop',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'The city',
        nights: 2,
        detail:
          'Land in the afternoon and dinner at the hotel. The next day is President Park, Arbat Street, and Koktobe, with the evening at a villa.',
      },
      {
        title: 'Shymbulak',
        nights: 1,
        detail: 'The cable car at Shymbulak, then Green Bazaar and Rakhat.',
      },
      {
        title: 'A last day',
        nights: 1,
        detail: 'Breakfast, go-karting, and the evening out. The next afternoon is the mall and the airport.',
      },
    ],
  },
  {
    slug: 'cape-town-aquila',
    title: 'Cape Town, then a night in the reserve',
    place: 'Cape Town and Aquila',
    region: 'South Africa',
    nights: 5,
    style: 'Heritage',
    summary:
      'Four nights at the Pepperclub in Cape Town, then one at Aquila. Table Mountain if the weather holds, the peninsula, the dunes, and a game drive before the flight.',
    fromPrice: 0,
    groupDeparture: 'A July departure',
    ...photo('photo-1580060839134-75a5edca2e99', 'Table Mountain above Cape Town, with open sky and the ocean in front'),
    stay: 'Pepperclub Hotel, then Aquila Lodge',
    stayLevel: 'A city hotel, then a lodge',
    bestTime: 'July',
    includes: [
      'Four nights at Pepperclub and one at Aquila',
      'Transfers, including the drive to the reserve and back to the airport',
      'Table Mountain when it is open, the peninsula, and the dunes',
      'A game drive at Aquila',
    ],
    excludes: ['Flights, visa fees, and travel insurance', ...groupExcludes.slice(0, 2), 'Anything not listed above'],
    route: [
      {
        title: 'Cape Town',
        nights: 4,
        detail:
          'The V&A, Table Mountain if the cloud lifts, the Castle, and a gala. Then the peninsula: a seal-island boat, Chapman’s Peak, Cape Point, the Boulders penguins, and the Flying Dutchman. A later day is quad bikes on the Atlantis dunes and a sunset cruise.',
      },
      {
        title: 'Aquila',
        nights: 1,
        detail: 'Checkout, the drive to Aquila, and a game drive. Breakfast the next morning and back to the airport.',
      },
    ],
  },
  {
    slug: 'baku',
    title: 'Four nights in Baku',
    place: 'Baku',
    region: 'Azerbaijan',
    nights: 4,
    style: 'City',
    summary:
      'The old city, the boulevard, and a day in the mountains at Shahdag, staying at the Hyatt Regency. A night flight home.',
    fromPrice: 0,
    groupDeparture: 'An April departure',
    image: 'https://images.pexels.com/photos/33676567/pexels-photo-33676567.jpeg?auto=compress&cs=tinysrgb&w=1800',
    imageAlt: 'The Flame Towers in Baku, with open sky above them',
    stay: 'Hyatt Regency Baku',
    stayLevel: 'A city hotel',
    bestTime: 'April',
    includes: [
      'Four nights at the Hyatt Regency Baku',
      'Flights from India, returning on a night flight',
      'The old city, the boulevard, and the funicular to Highland Park',
      'A day at Shahdag, with the cable car',
      'A hammam visit',
    ],
    excludes: groupExcludes,
    route: [
      {
        title: 'The old city',
        nights: 1,
        detail:
          'Icheri Sheher, the Maiden Tower, and the Shirvanshahs’ palace, then the Heydar Aliyev Center, the boulevard, and the funicular up to Highland Park. Dinner is a gala.',
      },
      {
        title: 'Shahdag',
        nights: 1,
        detail: 'The cable car, Candy Cane Mountain, and the afternoon back in the city.',
      },
      {
        title: 'The hammam',
        nights: 1,
        detail: 'A hammam, lunch, and time in the shops.',
      },
      {
        title: 'The last day',
        nights: 1,
        detail: 'Go-karting, Nizami Street, and dinner before the night flight.',
      },
    ],
  },
  {
    slug: 'barcelona-lisbon',
    title: 'Barcelona to Lisbon by sea',
    place: 'Barcelona to Lisbon',
    region: 'Spain',
    nights: 6,
    style: 'Water',
    summary:
      'A week on a ship from Barcelona, with days in Cartagena, Malaga, Cadiz, and Tangier, and Lisbon on the last morning. The shore days are still open. The desk fills them when the group is set.',
    fromPrice: 0,
    groupDeparture: 'A November cruise',
    ...photo('photo-1562883676-8c7feb83f09b', 'Barcelona from above, the Sagrada Familia in the middle, with open sky'),
    stay: 'A cabin, for the week',
    stayLevel: 'A cruise ship',
    bestTime: 'November',
    includes: ['The port days below, as a skeleton', 'Shore plans written once the group is confirmed'],
    excludes: ['Flights, the cruise fare, and visa fees', 'Shore tours, until they are written in', 'Tips and personal spending'],
    route: [
      { title: 'Barcelona', nights: 1, detail: 'Depart in the evening.' },
      { title: 'Cartagena', nights: 1, tag: 'Day ashore', detail: 'In port from mid-morning to early evening.' },
      { title: 'Malaga', nights: 1, detail: 'A day for Malaga, or Granada if the group wants the drive.' },
      { title: 'Cadiz', nights: 1, detail: 'A long day, with Seville in reach.' },
      { title: 'Tangier', nights: 1, detail: 'A day across the strait.' },
      { title: 'Lisbon', nights: 1, detail: 'A day at sea, then Lisbon on the last morning. The sheet stops here.' },
    ],
  },
]

export function itinerariesFor(region: string) {
  return groupItineraries.filter((item) => item.region === region)
}
