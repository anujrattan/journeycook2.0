/**
 * How an itinerary looks for each destination: a colour, a skyline shape and photos.
 *
 * Photos are Unsplash ids under the free licence, so none of them need a credit. Add a place by
 * adding a line to PHOTOS: `words` are what the desk would type in a day for that photo to be picked.
 */

export type Shape = 'wave' | 'peaks' | 'skyline' | 'dunes'

export type TripLook = {
  name: string
  /** Words that point to this destination. The name itself always counts. */
  words: string[]
  /** Headings, times and lines on white. Needs 4.5:1 on white. */
  accent: string
  /** Behind the title, under white text. */
  deep: string
  /** Pale panels. */
  tint: string
  shape: Shape
  cover: string
}

export type PlacePhoto = { id: string; place: string; look: string; words: string[] }

/** For a trip whose destination is not listed below. */
export const HOUSE_LOOK: TripLook = {
  name: 'Any destination',
  words: [],
  accent: '#2b3990',
  deep: '#141c3f',
  tint: '#eef0fa',
  shape: 'wave',
  cover: 'photo-1593182440709-4b7b56482c55',
}

// Indian states come before India, so "Kerala, India" gets Kerala.
export const LOOKS: TripLook[] = [
  { name: 'Bali', words: ['ubud', 'seminyak', 'kuta', 'nusa dua', 'indonesia'], accent: '#2c6e49', deep: '#12301f', tint: '#edf5ee', shape: 'peaks', cover: 'photo-1537996194471-e657df975ab4' },
  { name: 'Maldives', words: ['maldive', 'malé', 'baa atoll'], accent: '#0b7285', deep: '#062f3a', tint: '#e8f6f8', shape: 'wave', cover: 'photo-1514282401047-d79a71a590e8' },
  { name: 'Mauritius', words: ['le morne', 'flic-en-flac', 'grand baie'], accent: '#0a7566', deep: '#06302b', tint: '#e7f6f2', shape: 'wave', cover: 'photo-1513415431848-a433b3de449f' },
  { name: 'Sri Lanka', words: ['colombo', 'galle', 'kandy', 'ella', 'sigiriya', 'nuwara eliya', 'bentota', 'tangalle', 'mirissa'], accent: '#8a5a12', deep: '#33230b', tint: '#faf3e6', shape: 'peaks', cover: 'photo-1588598198321-9735fd52455b' },
  { name: 'Bhutan', words: ['paro', 'thimphu', 'punakha'], accent: '#a13d1c', deep: '#3a170b', tint: '#fbf0ea', shape: 'peaks', cover: 'photo-1544735716-392fe2489ffa' },
  { name: 'Thailand', words: ['bangkok', 'phuket', 'krabi', 'pattaya', 'phi phi', 'koh samui', 'chiang mai'], accent: '#a34a08', deep: '#38200d', tint: '#fdf3e7', shape: 'wave', cover: 'photo-1552465011-b4e21bf6e79a' },
  { name: 'Vietnam', words: ['hanoi', 'da nang', 'danang', 'hoi an', 'ho chi minh', 'saigon', 'phu quoc', 'ha long', 'halong'], accent: '#a3301f', deep: '#3a120c', tint: '#fcefec', shape: 'peaks', cover: 'photo-1528127269322-539801943592' },
  { name: 'Dubai', words: ['abu dhabi', 'uae', 'emirates'], accent: '#0f6b70', deep: '#14294a', tint: '#edf3f5', shape: 'dunes', cover: 'photo-1512453979798-5ea266f8880c' },
  { name: 'Singapore', words: ['sentosa', 'marina bay'], accent: '#6b3fa0', deep: '#24133b', tint: '#f3eefa', shape: 'skyline', cover: 'photo-1525625293386-3f8f99389edd' },
  { name: 'Japan', words: ['tokyo', 'kyoto', 'osaka', 'hiroshima', 'hakone', 'nara'], accent: '#b02a45', deep: '#3b0f19', tint: '#fceef1', shape: 'peaks', cover: 'photo-1493976040374-85c8e12f0c0e' },
  { name: 'Italy', words: ['rome', 'venice', 'florence', 'milan', 'amalfi', 'positano', 'tuscany'], accent: '#9c4221', deep: '#38190e', tint: '#fbf1ea', shape: 'skyline', cover: 'photo-1534445867742-43195f401b6c' },
  { name: 'Switzerland', words: ['swiss', 'zurich', 'lucerne', 'interlaken', 'zermatt', 'geneva', 'jungfrau'], accent: '#24648f', deep: '#0e2a3f', tint: '#ebf3f9', shape: 'peaks', cover: 'photo-1530122037265-a5f1f91d3b99' },
  { name: 'Turkey', words: ['türkiye', 'turkiye', 'istanbul', 'cappadocia', 'antalya', 'pamukkale'], accent: '#a83250', deep: '#36101b', tint: '#fbeff2', shape: 'skyline', cover: 'photo-1524231757912-21f4fe3a7200' },
  { name: 'Greece', words: ['athens', 'santorini', 'mykonos', 'crete'], accent: '#1d5fa8', deep: '#0b2747', tint: '#eaf2fb', shape: 'wave', cover: 'photo-1570077188670-e3a8d69ac5ff' },
  { name: 'Spain', words: ['barcelona', 'madrid', 'seville', 'ibiza'], accent: '#a8420f', deep: '#3a1908', tint: '#fcf1e9', shape: 'skyline', cover: 'photo-1562883676-8c7feb83f09b' },
  { name: 'South Africa', words: ['cape town', 'kruger', 'johannesburg', 'aquila'], accent: '#7d5a10', deep: '#2f2208', tint: '#f8f3e4', shape: 'dunes', cover: 'photo-1580060839134-75a5edca2e99' },
  { name: 'Russia', words: ['moscow', 'st petersburg', 'saint petersburg', 'st. petersburg'], accent: '#9b2c2c', deep: '#2b1512', tint: '#faefec', shape: 'skyline', cover: 'photo-1559031230-b99456c7da6e' },
  { name: 'United Kingdom', words: ['london', 'england', 'scotland', 'uk'], accent: '#8a2b3a', deep: '#1d2237', tint: '#f5eff1', shape: 'skyline', cover: 'photo-1512734099960-65a682cbfe2b' },
  { name: 'Azerbaijan', words: ['baku', 'shahdag', 'gabala'], accent: '#1f6a8c', deep: '#0c2a38', tint: '#eaf4f8', shape: 'skyline', cover: 'photo-1596306499398-8d88944a5ec4' },
  { name: 'Kazakhstan', words: ['almaty', 'astana', 'shymbulak'], accent: '#2f6b57', deep: '#112a22', tint: '#ecf5f1', shape: 'peaks', cover: 'photo-1659651117607-d2b397cf100f' },
  { name: 'Kerala', words: ['munnar', 'alleppey', 'alappuzha', 'kochi', 'cochin', 'thekkady', 'kovalam', 'wayanad'], accent: '#1f6f3e', deep: '#0e2e1b', tint: '#ebf5ee', shape: 'wave', cover: 'photo-1602216056096-3b40cc0c9944' },
  { name: 'Goa', words: ['calangute', 'palolem', 'baga', 'panjim'], accent: '#0b7177', deep: '#072f32', tint: '#e8f6f6', shape: 'wave', cover: 'photo-1614082242765-7c98ca0f3df3' },
  { name: 'Rajasthan', words: ['jaipur', 'udaipur', 'jodhpur', 'jaisalmer', 'pushkar'], accent: '#ab3f2e', deep: '#3b1610', tint: '#fcf0ed', shape: 'dunes', cover: 'photo-1695395550316-8995ae9d35ff' },
  { name: 'Ladakh', words: ['leh', 'pangong', 'nubra'], accent: '#1c628f', deep: '#0c2a40', tint: '#eaf3f9', shape: 'peaks', cover: 'photo-1648851460314-ba293ba2cdcf' },
  { name: 'Kashmir', words: ['srinagar', 'gulmarg', 'pahalgam', 'sonmarg', 'dal lake'], accent: '#2f5f8a', deep: '#13283b', tint: '#edf3f9', shape: 'peaks', cover: 'photo-1715457573748-8e8a70b2c1be' },
  { name: 'Himachal', words: ['manali', 'shimla', 'dharamshala', 'kasol', 'dalhousie', 'spiti'], accent: '#33617a', deep: '#142834', tint: '#edf4f7', shape: 'peaks', cover: 'photo-1597167231350-d057a45dc868' },
  { name: 'India', words: ['agra', 'delhi', 'varanasi', 'taj mahal'], accent: '#a34b12', deep: '#381c0a', tint: '#fcf2ea', shape: 'skyline', cover: 'photo-1564507592333-c60657eea523' },
]

export const PHOTOS: PlacePhoto[] = [
  { id: 'photo-1537996194471-e657df975ab4', place: 'Ulun Danu Beratan temple', look: 'Bali', words: ['ulun danu', 'beratan', 'bedugul'] },
  { id: 'photo-1715755455989-76413081ad10', place: 'Tegallalang rice terraces, Ubud', look: 'Bali', words: ['ubud', 'tegallalang', 'rice terrace'] },
  { id: 'photo-1553902000-e036b7d05af5', place: 'Tanah Lot temple', look: 'Bali', words: ['tanah lot'] },
  { id: 'photo-1582551145495-ae6ba5c11013', place: 'Uluwatu cliffs', look: 'Bali', words: ['uluwatu', 'jimbaran'] },
  { id: 'photo-1761154919797-c0fc58e464df', place: 'Kelingking beach, Nusa Penida', look: 'Bali', words: ['nusa penida', 'kelingking'] },
  { id: 'photo-1592411777021-f840022c6292', place: 'Seminyak beach at sunset', look: 'Bali', words: ['seminyak', 'kuta', 'legian', 'canggu'] },
  { id: 'photo-1514282401047-d79a71a590e8', place: 'Water villas on a lagoon', look: 'Maldives', words: ['water villa', 'overwater', 'villa', 'north malé', 'north male'] },
  { id: 'photo-1527401850656-0f34108fdb30', place: 'An island in Baa Atoll', look: 'Maldives', words: ['baa atoll', 'sandbank', 'island hopping', 'seaplane'] },
  { id: 'photo-1615023117977-2a548707f3d5', place: 'A coral reef', look: 'Maldives', words: ['snorkel', 'snorkelling', 'snorkeling', 'reef', 'diving', 'scuba'] },
  { id: 'photo-1513415431848-a433b3de449f', place: 'Le Morne', look: 'Mauritius', words: ['le morne', 'south coast', 'underwater waterfall'] },
  { id: 'photo-1544551763-46a013bb70d5', place: 'A reef in clear water', look: 'Mauritius', words: ['lagoon', 'flic-en-flac', 'catamaran', 'snorkel'] },
  { id: 'photo-1588598198321-9735fd52455b', place: 'Galle fort', look: 'Sri Lanka', words: ['galle'] },
  { id: 'photo-1612862862126-865765df2ded', place: 'Sigiriya rock', look: 'Sri Lanka', words: ['sigiriya', 'dambulla'] },
  { id: 'photo-1566766189268-ecac9118f2b7', place: 'Nine Arch Bridge, Ella', look: 'Sri Lanka', words: ['ella', 'nine arch', 'nuwara eliya', 'tea country'] },
  { id: 'photo-1653959699604-1eb000740b57', place: 'Coconut palms on the south coast', look: 'Sri Lanka', words: ['mirissa', 'tangalle', 'south coast', 'bentota', 'unawatuna'] },
  { id: 'photo-1544735716-392fe2489ffa', place: 'Prayer flags in the Himalaya', look: 'Bhutan', words: ['dochula', 'thimphu', 'prayer flag'] },
  { id: 'photo-1700040005384-1fc87f522053', place: 'Tiger’s Nest monastery', look: 'Bhutan', words: ['tiger’s nest', "tiger's nest", 'tigers nest', 'taktsang'] },
  { id: 'photo-1580649851649-992b28f56e98', place: 'Punakha Dzong', look: 'Bhutan', words: ['punakha', 'dzong'] },
  { id: 'photo-1552465011-b4e21bf6e79a', place: 'Longtail boats near Krabi', look: 'Thailand', words: ['krabi', 'railay', 'ao nang', 'four island', '4 island'] },
  { id: 'photo-1558655838-6895927b8340', place: 'Wat Arun, Bangkok', look: 'Thailand', words: ['wat arun', 'bangkok', 'chao phraya'] },
  { id: 'photo-1586098311577-520120ba3df3', place: 'The Grand Palace, Bangkok', look: 'Thailand', words: ['grand palace', 'emerald buddha'] },
  { id: 'photo-1551418843-01c6b62e864d', place: 'Longtail boats off Phuket', look: 'Thailand', words: ['phuket', 'patong', 'koh samui'] },
  { id: 'photo-1534008897995-27a23e859048', place: 'Maya Bay, Phi Phi', look: 'Thailand', words: ['phi phi', 'maya bay'] },
  { id: 'photo-1528127269322-539801943592', place: 'Ha Long Bay', look: 'Vietnam', words: ['ha long', 'halong', 'lan ha'] },
  { id: 'photo-1559592413-7cec4d0cae2b', place: 'The Golden Bridge, Ba Na Hills', look: 'Vietnam', words: ['golden bridge', 'ba na', 'bana hills'] },
  { id: 'photo-1727402527960-78ce41e6bdee', place: 'Hanoi old quarter', look: 'Vietnam', words: ['hanoi', 'old quarter'] },
  { id: 'photo-1563354860-799d15199ac3', place: 'Lanterns in Hoi An', look: 'Vietnam', words: ['hoi an', 'lantern'] },
  { id: 'photo-1521019795854-14e15f600980', place: 'Ho Chi Minh City', look: 'Vietnam', words: ['ho chi minh', 'saigon'] },
  { id: 'photo-1732243395944-cb3ff9311091', place: 'Khem beach, Phu Quoc', look: 'Vietnam', words: ['phu quoc', 'khem beach'] },
  { id: 'photo-1512453979798-5ea266f8880c', place: 'Downtown Dubai', look: 'Dubai', words: ['burj khalifa', 'downtown', 'dubai mall'] },
  { id: 'photo-1763535274035-48581728effd', place: 'The dunes near Dubai', look: 'Dubai', words: ['desert', 'dune', 'safari'] },
  { id: 'photo-1682410601904-24ec1d9858e6', place: 'Palm Jumeirah', look: 'Dubai', words: ['palm', 'atlantis', 'aquaventure'] },
  { id: 'photo-1722502831583-b4e93ecc6027', place: 'Dubai Marina', look: 'Dubai', words: ['marina', 'yacht', 'dhow'] },
  { id: 'photo-1525625293386-3f8f99389edd', place: 'Marina Bay', look: 'Singapore', words: ['marina bay', 'merlion', 'clarke quay'] },
  { id: 'photo-1506351421178-63b52a2d2562', place: 'Gardens by the Bay', look: 'Singapore', words: ['gardens by the bay', 'supertree', 'cloud forest', 'flower dome'] },
  { id: 'photo-1662385825401-d529115306a4', place: 'A Sentosa beach', look: 'Singapore', words: ['sentosa', 'siloso', 'palawan beach'] },
  { id: 'photo-1493976040374-85c8e12f0c0e', place: 'A temple street in Kyoto', look: 'Japan', words: ['kyoto', 'gion'] },
  { id: 'photo-1513407030348-c983a97b98d8', place: 'Tokyo', look: 'Japan', words: ['tokyo', 'shibuya', 'asakusa', 'shinjuku'] },
  { id: 'photo-1558862107-d49ef2a04d72', place: 'Fushimi Inari, Kyoto', look: 'Japan', words: ['fushimi', 'inari', 'torii'] },
  { id: 'photo-1578637387939-43c525550085', place: 'Mount Fuji', look: 'Japan', words: ['fuji', 'hakone', 'kawaguchiko'] },
  { id: 'photo-1632923754832-60642c12a7ed', place: 'Arashiyama bamboo grove', look: 'Japan', words: ['arashiyama', 'bamboo'] },
  { id: 'photo-1534445867742-43195f401b6c', place: 'Positano', look: 'Italy', words: ['positano', 'amalfi', 'capri', 'sorrento'] },
  { id: 'photo-1663143050642-69240b347b2b', place: 'The Colosseum, Rome', look: 'Italy', words: ['rome', 'colosseum', 'vatican'] },
  { id: 'photo-1514890547357-a9ee288728e0', place: 'The Grand Canal, Venice', look: 'Italy', words: ['venice', 'gondola', 'murano'] },
  { id: 'photo-1687817997684-c9335cce7c5c', place: 'Florence', look: 'Italy', words: ['florence', 'duomo', 'uffizi', 'tuscany'] },
  { id: 'photo-1530122037265-a5f1f91d3b99', place: 'The lakes above Interlaken', look: 'Switzerland', words: ['interlaken', 'grindelwald', 'jungfrau', 'lauterbrunnen'] },
  { id: 'photo-1565182242096-16033e7f1260', place: 'Chapel Bridge, Lucerne', look: 'Switzerland', words: ['lucerne', 'pilatus', 'titlis', 'chapel bridge'] },
  { id: 'photo-1533156202583-53a31d245207', place: 'The Matterhorn', look: 'Switzerland', words: ['zermatt', 'matterhorn', 'gornergrat'] },
  { id: 'photo-1524231757912-21f4fe3a7200', place: 'Istanbul', look: 'Turkey', words: ['istanbul', 'hagia sophia', 'bosphorus', 'blue mosque'] },
  { id: 'photo-1680469814298-9a1220de2cf2', place: 'Balloons over Cappadocia', look: 'Turkey', words: ['cappadocia', 'balloon', 'göreme', 'goreme'] },
  { id: 'photo-1720974613069-690834d3d08d', place: 'Pamukkale', look: 'Turkey', words: ['pamukkale', 'hierapolis'] },
  { id: 'photo-1570077188670-e3a8d69ac5ff', place: 'Oia, Santorini', look: 'Greece', words: ['santorini', 'oia', 'caldera'] },
  { id: 'photo-1555993539-1732b0258235', place: 'The Parthenon, Athens', look: 'Greece', words: ['athens', 'acropolis', 'parthenon'] },
  { id: 'photo-1601581875309-fafbf2d3ed3a', place: 'Mykonos', look: 'Greece', words: ['mykonos', 'little venice'] },
  { id: 'photo-1562883676-8c7feb83f09b', place: 'Barcelona', look: 'Spain', words: ['barcelona', 'sagrada'] },
  { id: 'photo-1580060839134-75a5edca2e99', place: 'Table Mountain, Cape Town', look: 'South Africa', words: ['cape town', 'table mountain'] },
  { id: 'photo-1571957493901-4cc77844597b', place: 'On safari', look: 'South Africa', words: ['safari', 'kruger', 'aquila', 'game drive', 'game reserve'] },
  { id: 'photo-1596306499398-8d88944a5ec4', place: 'The Flame Towers, Baku', look: 'Azerbaijan', words: ['baku', 'flame tower', 'old city'] },
  { id: 'photo-1659651117607-d2b397cf100f', place: 'Almaty', look: 'Kazakhstan', words: ['almaty', 'kok tobe', 'shymbulak'] },
  { id: 'photo-1602216056096-3b40cc0c9944', place: 'A houseboat on the backwaters', look: 'Kerala', words: ['alleppey', 'alappuzha', 'houseboat', 'backwater', 'kumarakom'] },
  { id: 'photo-1614082242765-7c98ca0f3df3', place: 'Palolem beach', look: 'Goa', words: ['palolem', 'south goa', 'beach'] },
  { id: 'photo-1695395550316-8995ae9d35ff', place: 'Hawa Mahal, Jaipur', look: 'Rajasthan', words: ['jaipur', 'hawa mahal', 'pink city'] },
  { id: 'photo-1648851460314-ba293ba2cdcf', place: 'Pangong lake', look: 'Ladakh', words: ['pangong'] },
  { id: 'photo-1715457573748-8e8a70b2c1be', place: 'Shikaras on Dal lake', look: 'Kashmir', words: ['dal lake', 'srinagar', 'shikara'] },
  { id: 'photo-1597167231350-d057a45dc868', place: 'Manali', look: 'Himachal', words: ['manali', 'solang', 'rohtang'] },
  { id: 'photo-1564507592333-c60657eea523', place: 'The Taj Mahal, Agra', look: 'India', words: ['taj mahal', 'agra'] },
  { id: 'photo-1642874835277-85f50746cca2', place: 'The Dubai Fountain', look: 'Dubai', words: ['dubai fountain', 'fountain show', 'fountain'] },
  { id: 'photo-1680838730692-b08ee8fe4fcb', place: 'The Dubai Frame', look: 'Dubai', words: ['dubai frame'] },
  { id: 'photo-1588314941393-af1c493f345c', place: 'Dubai Miracle Garden', look: 'Dubai', words: ['miracle garden', 'global village'] },
  { id: 'photo-1606036858743-c106b6ffbff6', place: 'Burj Al Arab', look: 'Dubai', words: ['burj al arab', 'jumeirah beach', 'beach'] },
  { id: 'photo-1697380582263-ba9f5ef8cefa', place: 'The Gold Souk', look: 'Dubai', words: ['gold souk', 'souk', 'meena bazaar'] },
  { id: 'photo-1619729239841-d7354ebf9bb3', place: 'Sheikh Zayed Grand Mosque', look: 'Dubai', words: ['abu dhabi', 'sheikh zayed', 'grand mosque'] },
  { id: 'photo-1559031230-b99456c7da6e', place: 'St Basil’s Cathedral, Moscow', look: 'Russia', words: ['red square', 'st basil', 'moscow'] },
  { id: 'photo-1652342532673-59a848be8a0a', place: 'The Kremlin and the Moskva river', look: 'Russia', words: ['kremlin', 'moscow', 'moskva', 'panoramic moscow', 'vdnkh'] },
  { id: 'photo-1546990804-c7aed5772060', place: 'St Isaac’s Cathedral, St Petersburg', look: 'Russia', words: ['st petersburg', 'saint petersburg', 'st isaac'] },
  { id: 'photo-1601579931986-3e2f28a48f2c', place: 'The Grand Cascade, Peterhof', look: 'Russia', words: ['peterhof'] },
  { id: 'photo-1586095846041-5014b8081f61', place: 'Palace Square, St Petersburg', look: 'Russia', words: ['hermitage', 'winter palace', 'palace square'] },
  { id: 'photo-1624937195771-358add2e0d9d', place: 'Boats in the Mekong delta', look: 'Vietnam', words: ['mekong', 'coconut village', 'coconut forest', 'basket boat'] },
  { id: 'photo-1758657281824-239a1bfb3c92', place: 'The Hon Thom cable car, Phu Quoc', look: 'Vietnam', words: ['hon thom', 'cable car', 'four island', '4-island', 'speedboat'] },
  { id: 'photo-1720777366540-ca547cbddfa1', place: 'The Marble Mountains, Da Nang', look: 'Vietnam', words: ['marble mountain', 'linh ung'] },
  { id: 'photo-1732827503735-511f7ccd187e', place: 'The Dragon Bridge, Da Nang', look: 'Vietnam', words: ['dragon bridge', 'da nang', 'danang'] },
  { id: 'photo-1757489810186-0456b4aa61ba', place: 'The Big Buddha, Phuket', look: 'Thailand', words: ['big buddha', 'phuket city', 'chalong'] },
  { id: 'photo-1683974020949-6a4176d838ab', place: 'Universal Studios, Sentosa', look: 'Singapore', words: ['universal studios'] },
  { id: 'photo-1512734099960-65a682cbfe2b', place: 'Westminster, London', look: 'United Kingdom', words: ['london', 'big ben', 'westminster', 'thames'] },
  { id: 'photo-1593182440709-4b7b56482c55', place: 'From the plane window', look: 'Any destination', words: ['departure', 'fly home', 'flight home', 'fly back', 'farewell'] },
  { id: 'photo-1553619948-505cc1cdc320', place: 'At the airport', look: 'Any destination', words: ['airport', 'flight', 'arrival'] },
  { id: 'photo-1759473434576-bcf2b4c01916', place: 'On the coach', look: 'Any destination', words: ['coach', 'by road', 'by bus'] },
  { id: 'photo-1701361650313-9b20b1d76820', place: 'A water park', look: 'Any destination', words: ['water park', 'waterpark', 'aquaventure', 'vinwonders'] },
  { id: 'photo-1697666326566-a405766d995f', place: 'A desert camp', look: 'Any destination', words: ['desert camp', 'camp'] },
  { id: 'photo-1667412319085-144022cc8df6', place: 'A yacht at dusk', look: 'Any destination', words: ['yacht'] },
  { id: 'photo-1766582931742-0ef627871f8d', place: 'A dinner boat at night', look: 'Any destination', words: ['dinner cruise', 'river cruise', 'cruise dinner'] },
  { id: 'photo-1533481405265-e9ce0c044abb', place: 'A shopping mall', look: 'Any destination', words: ['mall', 'shopping'] },
  { id: 'photo-1562050344-f7ad946cee35', place: 'A table set for dinner', look: 'Any destination', words: ['gala dinner', 'farewell dinner', 'welcome dinner'] },
  { id: 'photo-1583037189850-1921ae7c6c22', place: 'A resort pool', look: 'Any destination', words: ['pool', 'at leisure', 'free day', 'resort'] },
  { id: 'photo-1535567465397-7523840f2ae9', place: 'Breakfast', look: 'Any destination', words: ['brunch'] },
  { id: 'photo-1507525428034-b723cf961d3e', place: 'A quiet beach at sunset', look: 'Any destination', words: [] },
  { id: 'photo-1464822759023-fed622ff2c3b', place: 'Snow peaks above a green valley', look: 'Any destination', words: [] },
  { id: 'photo-1548574505-5e239809ee19', place: 'A cruise ship at sea', look: 'Any destination', words: ['cruise ship', 'on board', 'day at sea', 'sea day'] },
]
