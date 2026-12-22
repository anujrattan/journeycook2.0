/**
 * White-label settings for the CRM at /crm.
 *
 * Each agency gets its own copy of this file. Change the values here and the
 * sign-in page, navigation, colours, fonts, dates and prices follow. No CRM component
 * should name an agency or use a raw brand colour.
 */

export type CrmHue = 'coral' | 'mango' | 'leaf' | 'lagoon' | 'orchid' | 'violet'

export type CrmBrand = {
  /** The agency, as its own staff know it. */
  name: string
  /** What the product is called beside the agency name. */
  productName: string
  /** One line on the sign-in page. */
  tagline: string
  /** Wide logo. It sits on white, at 40 to 56 pixels tall. */
  logo: { src: string; width: number; height: number }
  /** One or two letters for small spaces, such as the phone header. */
  monogram: string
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
  logo: { src: '/assets/logos/JC - No bg.png', width: 801, height: 311 },
  monogram: 'JC',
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
  websiteUrl: '/',
  supportEmail: null,
  region: {
    locale: 'en-IN',
    timeZone: 'Asia/Kolkata',
    currency: 'INR',
    dialCode: '91',
  },
}
