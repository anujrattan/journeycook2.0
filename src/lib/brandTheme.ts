import type { CSSProperties } from 'react'
import { brand } from '../config/brand'

/** The brand colours and fonts, for an element with the `desk` class. */
export const BRAND_THEME = {
  '--crm-accent': brand.colors.accent,
  '--crm-on-accent': brand.colors.onAccent,
  '--crm-deep': brand.colors.deep,
  ...Object.fromEntries(Object.entries(brand.colors.bright).map(([hue, value]) => [`--crm-${hue}`, value])),
  '--crm-font-display': brand.fonts.display,
  '--crm-font-body': brand.fonts.body,
} as CSSProperties
