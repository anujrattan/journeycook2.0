import type { TravelPackage } from './catalog'

/**
 * Sailings where the cruise fare is part of the price.
 * Cabin class is named on each plan. Two people share the cabin.
 * A balcony costs more than an inside cabin, and a room to yourself is quoted separately.
 */
const photo = (id: string, alt: string) => ({
  image: `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`,
  imageAlt: alt,
})

const ashore = [
  'Flights, unless the sailing starts in your city',
  'Visa fees and travel insurance',
  'Shore tours, drinks packages, and specialty restaurants',
  'A balcony or a suite, where this figure is an inside cabin',
  'A cabin to yourself. This figure is two sharing',
]

export const cruises: TravelPackage[] = [
  {
    slug: 'mumbai-weekend',
    title: 'A weekend at sea from Mumbai',
    place: 'Mumbai',
    region: 'India',
    nights: 2,
    style: 'Water',
    summary:
      'Sail from Mumbai on a Saturday evening and come back Monday morning. Meals are on the ship. There is no port in between.',
    fromPrice: 40000,
    ...photo('photo-1548574505-5e239809ee19', 'A cruise ship on open water, with sky above the decks'),
    stay: 'An inside cabin on a Mumbai sailing',
    stayLevel: 'Inside cabin, twin share',
    bestTime: 'October to February',
    includes: [
      'The cruise fare, in an inside cabin for two, with meals on the ship',
      'You board in Mumbai',
      'A day at sea, then back to the same port',
    ],
    excludes: [
      'Travel to Mumbai, if you are not already there',
      'Drinks packages, specialty restaurants, and the spa',
      'A balcony or a suite',
      'A cabin to yourself. This figure is two sharing',
    ],
    route: [
      { title: 'Mumbai', nights: 0, tag: 'Sail', detail: 'Board in the evening. The ship leaves the harbour after dark.' },
      { title: 'At sea', nights: 2, detail: 'A full day on board, then breakfast and off the ship on the second morning.' },
    ],
  },
  {
    slug: 'singapore-penang',
    title: 'Singapore, Penang and Melaka',
    place: 'Singapore',
    region: 'Singapore',
    nights: 3,
    style: 'Water',
    summary:
      'Three nights from Singapore, with a day in Penang and a day in Melaka. Meals are on the ship. Time in port is yours. The tours are not bundled in.',
    fromPrice: 53000,
    ...photo('photo-1525625293386-3f8f99389edd', 'Marina Bay and the Singapore skyline, where the ship sails from'),
    stay: 'An inside cabin from Singapore',
    stayLevel: 'Inside cabin, twin share',
    bestTime: 'September to November',
    includes: [
      'The cruise fare, in an inside cabin for two, with meals on the ship',
      'Port charges and the usual on-board service charge for this sailing',
      'Days in Penang and Melaka, back alongside in Singapore',
    ],
    excludes: ashore,
    route: [
      { title: 'Singapore', nights: 1, detail: 'Board at the cruise centre and sail in the afternoon.' },
      { title: 'Penang', nights: 1, detail: 'A day alongside. George Town is a short ride from the port. The ship tour is extra.' },
      { title: 'Melaka', nights: 1, detail: 'A shorter day in port, then the overnight back to Singapore.' },
    ],
  },
  {
    slug: 'arabian-gulf',
    title: 'Dubai, Doha, Bahrain and Abu Dhabi',
    place: 'The Arabian Gulf',
    region: 'Dubai',
    nights: 4,
    style: 'Water',
    summary:
      'Four nights from Dubai, with a day in Doha, a day in Bahrain, a day at sea, and the last morning in Abu Dhabi. The cruise fare is in the price. The flight to Dubai is not.',
    fromPrice: 64000,
    ...photo('photo-1512453979798-5ea266f8880c', 'The Dubai skyline, the port this sailing leaves from'),
    stay: 'An inside cabin on a Gulf sailing',
    stayLevel: 'Inside cabin, twin share',
    bestTime: 'November to March',
    includes: [
      'The cruise fare, in an inside cabin for two, with meals on the ship',
      'Port charges for Dubai, Doha, Bahrain, and Abu Dhabi',
      'One day at sea between Bahrain and Abu Dhabi',
    ],
    excludes: ashore,
    route: [
      { title: 'Dubai', nights: 1, detail: 'Sail in the evening.' },
      { title: 'Doha', nights: 1, detail: 'A day in port. The city tour is extra.' },
      { title: 'Bahrain', nights: 1, detail: 'A day alongside, then an evening departure.' },
      { title: 'At sea', nights: 1, detail: 'A day with no port.' },
      { title: 'Abu Dhabi', nights: 0, tag: 'Ashore', detail: 'Off the ship in the morning. The flight home is from Abu Dhabi, not Dubai.' },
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
      'Six nights from Barcelona, with days in Cartagena, Malaga, Cadiz, and Tangier, and Lisbon on the last morning. The inside cabin and meals on the ship are in the price.',
    fromPrice: 108000,
    groupDeparture: 'A November sailing',
    ...photo('photo-1562883676-8c7feb83f09b', 'Barcelona from above, the Sagrada Familia in the middle, with open sky'),
    stay: 'An inside cabin for the week',
    stayLevel: 'Inside cabin, twin share',
    bestTime: 'November',
    includes: [
      'The cruise fare, in an inside cabin for two, with meals on the ship',
      'Port days in Cartagena, Malaga, Cadiz, and Tangier',
      'Lisbon on the last morning',
    ],
    excludes: ashore,
    route: [
      { title: 'Barcelona', nights: 1, detail: 'Depart in the evening.' },
      { title: 'Cartagena', nights: 1, detail: 'In port from mid-morning to early evening.' },
      { title: 'Malaga', nights: 1, detail: 'A day for the city. A drive to Granada is a shore tour, and it is extra.' },
      { title: 'Cadiz', nights: 1, detail: 'A long day. Seville is in reach only as a booked shore tour.' },
      { title: 'Tangier', nights: 1, detail: 'A day across the strait, then a night at sea toward Lisbon.' },
      { title: 'Lisbon', nights: 1, detail: 'Off the ship in the morning. The flight home is from Lisbon.' },
    ],
  },
  {
    slug: 'athens-barcelona',
    title: 'Athens to Barcelona, with Santorini',
    place: 'Athens to Barcelona',
    region: 'Greece',
    nights: 7,
    style: 'Water',
    summary:
      'Seven nights from Athens, a day under Santorini, then the Adriatic and Sicily, and Barcelona on the last morning. This figure is a balcony cabin for two, not an inside room.',
    fromPrice: 219000,
    groupDeparture: 'A June or September sailing',
    ...photo('photo-1570077188670-e3a8d69ac5ff', 'White houses of Oia above the Santorini caldera'),
    stay: 'A balcony cabin for the week',
    stayLevel: 'Balcony cabin, twin share',
    bestTime: 'June and September',
    includes: [
      'The cruise fare, in a balcony cabin for two, with meals on the ship',
      'A day in Santorini, then Corfu, the Montenegrin coast, and Sicily',
      'Barcelona on the last morning',
    ],
    excludes: [
      'Flights, visa fees, and travel insurance',
      'Shore tours, drinks packages, and specialty restaurants',
      'A suite, which costs more than this balcony',
      'A cabin to yourself. This figure is two sharing',
    ],
    route: [
      { title: 'Athens', nights: 1, detail: 'Sail from Piraeus in the evening.' },
      { title: 'Santorini', nights: 1, detail: 'A full day at the island. The tender and a cliff tour are extra.' },
      { title: 'The Adriatic', nights: 2, detail: 'A day at sea, then Bar and Corfu. Each port day is long enough for a town, not a packed coach tour.' },
      { title: 'Sicily', nights: 1, detail: 'Messina for the day.' },
      { title: 'At sea', nights: 1, detail: 'The long run west.' },
      { title: 'Barcelona', nights: 1, detail: 'Off the ship in the morning.' },
    ],
  },
]

export function cruisesFor(region: string) {
  return cruises.filter((item) => item.region === region)
}
