/**
 * White-label settings for the CRM at /crm.
 *
 * Each agency gets its own copy of this file. Change the values here and the
 * sign-in page, navigation, colours, fonts, dates and prices follow. No CRM component
 * should name an agency or use a raw brand colour.
 */

export type CrmHue = 'coral' | 'mango' | 'leaf' | 'lagoon' | 'orchid' | 'violet'

export type Place = { city: string; /** Airport code. */ code: string; lat: number; lon: number; timeZone: string }

export type CrmBrand = {
  /** The agency, as its own staff know it. */
  name: string
  /** What the product is called beside the agency name. */
  productName: string
  /** One line on the photo beside the CRM sign-in form. */
  tagline: string
  /** The photo beside the CRM sign-in form. The line above sits on its lower part in white. */
  photo: string
  /** Wide logo with a clear background. It sits on white or a pale tint, at 40 to 56 pixels tall. */
  logo: { src: string; width: number; height: number }
  /** The square mark at the foot of each itinerary page. */
  mark: string
  /** A shared logo with a sister company, offered per itinerary. Null hides the choice. */
  jointLogo: { src: string; label: string } | null
  colors: {
    /** Main buttons, counts and selected items. Links use a darker mix of it. */
    accent: string
    /** Text on top of the accent. The pair needs 4.5:1 contrast. */
    onAccent: string
    /** The darkest colour: the sidebar, dark cards and body text. White text sits on it. */
    deep: string
    /** Bright fills for pages, figures and avatars. Text on them is always `deep`, so keep them light and vivid. */
    bright: Record<CrmHue, string>
  }
  fonts: {
    /** Stylesheet that loads both families. The website keeps its own fonts. */
    href: string
    /** Page titles and large figures. */
    display: string
    /** Everything else. */
    body: string
  }
  /** The flights on the customer sign-in page: where the agency's travelers leave from, and places it sells.
   *  Places far to the south-west of `from` end up behind the boarding pass.
   *  The first three also show their local time under the form. */
  routes: { from: Place; to: Place[] }
  /** The agency's public website, opened from the CRM. Null hides the link. */
  websiteUrl: string | null
  /** Where staff write when they cannot sign in. Null hides the line. */
  supportEmail: string | null
  region: {
    locale: string
    timeZone: string
    currency: string
    /** Added to ten-digit phone numbers before opening WhatsApp. */
    dialCode: string
  }
}

export const brand: CrmBrand = {
  name: 'JourneyCook',
  productName: 'Travel CRM',
  tagline: 'Every enquiry, itinerary and booking in one place.',
  photo: 'https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=1600&q=80',
  logo: { src: '/assets/logos/JC - No bg.png', width: 801, height: 311 },
  mark: '/assets/logos/journeycook-mark-256.jpg',
  jointLogo: { src: '/assets/logos/realtycook-journeycook.png', label: 'RealtyCook and JourneyCook' },
  colors: {
    accent: '#F07A55',
    onAccent: '#251B31',
    deep: '#251B31',
    bright: {
      coral: '#F59A7E',
      mango: '#F2C46B',
      leaf: '#86CFA3',
      lagoon: '#78CDC5',
      orchid: '#EBA6C6',
      violet: '#B5A8EC',
    },
  },
  fonts: {
    href: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..700&family=Geist:wght@400..700&display=swap',
    display: "'Bricolage Grotesque', system-ui, sans-serif",
    body: "'Geist', system-ui, sans-serif",
  },
  routes: {
    from: { city: 'Delhi', code: 'DEL', lat: 28.56, lon: 77.1, timeZone: 'Asia/Kolkata' },
    to: [
      { city: 'Bali', code: 'DPS', lat: -8.75, lon: 115.17, timeZone: 'Asia/Makassar' },
      { city: 'Santorini', code: 'JTR', lat: 36.4, lon: 25.48, timeZone: 'Europe/Athens' },
      { city: 'Tokyo', code: 'HND', lat: 35.55, lon: 139.78, timeZone: 'Asia/Tokyo' },
      { city: 'Maldives', code: 'MLE', lat: 4.19, lon: 73.53, timeZone: 'Indian/Maldives' },
      { city: 'Singapore', code: 'SIN', lat: 1.36, lon: 103.99, timeZone: 'Asia/Singapore' },
      { city: 'Barcelona', code: 'BCN', lat: 41.3, lon: 2.08, timeZone: 'Europe/Madrid' },
    ],
  },
  websiteUrl: '/',
  supportEmail: null,
  region: {
    locale: 'en-IN',
    timeZone: 'Asia/Kolkata',
    currency: 'INR',
    dialCode: '91',
  },
}
