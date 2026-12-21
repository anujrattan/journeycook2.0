/**
 * White-label settings for the CRM at /crm.
 *
 * Each agency gets its own copy of this file. Change the values here and the
 * sign-in page, navigation, colours, dates and prices follow. No CRM component
 * should name an agency or use a raw brand colour.
 */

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
    /** Buttons, links, the current page. White text on it needs 4.5:1 contrast. */
    accent: string
    /** Text on top of the accent. */
    onAccent: string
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
    accent: '#2B3990',
    onAccent: '#FFFFFF',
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
