/** What an admin sets in the CRM. Everything has a default, so an empty table still works. */

export type BusinessDetails = {
  tradeName: string
  legalName: string
  address: string
  /** Two-digit GST state code of the office. */
  stateCode: string
  gstin: string
  pan: string
  phone: string
  email: string
  grievanceName: string
  grievanceEmail: string
}

export type DeskRules = {
  /** Hours to answer a new website enquiry. */
  replyHours: number
  /** Hours after which it is shown as due soon. */
  warnHours: number
  archiveOn: boolean
  archiveLostDays: number
  archiveCompletedDays: number
  archiveQuietDays: number
}

export type FinanceSetup = {
  invoicePrefix: string
  dueDays: number
  taxRate: number
  taxMode: 'inclusive' | 'exclusive'
  sac: string
  bankName: string
  accountName: string
  accountNumber: string
  ifsc: string
  upiId: string
  payOnline: boolean
}

export type Settings = { business: BusinessDetails; desk: DeskRules; finance: FinanceSetup }

export const DEFAULT_SETTINGS: Settings = {
  business: {
    tradeName: 'JourneyCook',
    legalName: '',
    address: '',
    stateCode: '',
    gstin: '',
    pan: '',
    phone: '+91 98142 40503',
    email: 'info@journeycook.com',
    grievanceName: '',
    grievanceEmail: '',
  },
  desk: { replyHours: 6, warnHours: 4, archiveOn: true, archiveLostDays: 30, archiveCompletedDays: 90, archiveQuietDays: 180 },
  finance: {
    invoicePrefix: 'JC/',
    dueDays: 7,
    taxRate: 5,
    taxMode: 'inclusive',
    sac: '998555',
    bankName: '',
    accountName: '',
    accountNumber: '',
    ifsc: '',
    upiId: '',
    payOnline: true,
  },
}

export const GSTIN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const PAN = /^[A-Z]{5}\d{4}[A-Z]$/
const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/
const UPI = /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,63}$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** Leaves room for "26-27/0001" within the 16 characters GST allows. */
const PREFIX = /^[A-Z0-9/-]{0,6}$/

export const STATES: readonly { code: string; name: string }[] = [
  ['01', 'Jammu and Kashmir'], ['02', 'Himachal Pradesh'], ['03', 'Punjab'], ['04', 'Chandigarh'], ['05', 'Uttarakhand'],
  ['06', 'Haryana'], ['07', 'Delhi'], ['08', 'Rajasthan'], ['09', 'Uttar Pradesh'], ['10', 'Bihar'], ['11', 'Sikkim'],
  ['12', 'Arunachal Pradesh'], ['13', 'Nagaland'], ['14', 'Manipur'], ['15', 'Mizoram'], ['16', 'Tripura'], ['17', 'Meghalaya'],
  ['18', 'Assam'], ['19', 'West Bengal'], ['20', 'Jharkhand'], ['21', 'Odisha'], ['22', 'Chhattisgarh'], ['23', 'Madhya Pradesh'],
  ['24', 'Gujarat'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'], ['27', 'Maharashtra'], ['29', 'Karnataka'], ['30', 'Goa'],
  ['31', 'Lakshadweep'], ['32', 'Kerala'], ['33', 'Tamil Nadu'], ['34', 'Puducherry'], ['35', 'Andaman and Nicobar Islands'],
  ['36', 'Telangana'], ['37', 'Andhra Pradesh'], ['38', 'Ladakh'], ['97', 'Other territory'],
].map(([code, name]) => ({ code: code!, name: name! }))

export function stateName(code: string): string {
  return STATES.find((state) => state.code === code)?.name ?? ''
}

type Raw = Record<string, unknown>

function raw(value: unknown): Raw {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {}
}

function text(source: Raw, key: string, fallback: string, max = 200): string {
  const value = source[key]
  return typeof value === 'string' ? value.trim().slice(0, max) : fallback
}

function number(source: Raw, key: string, fallback: number, min: number, max: number): number {
  const value = source[key]
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

function flag(source: Raw, key: string, fallback: boolean): boolean {
  return typeof source[key] === 'boolean' ? source[key] : fallback
}

const code = (value: string) => value.toUpperCase().replace(/\s+/g, '')

export function readBusiness(value: unknown): BusinessDetails {
  const from = raw(value)
  const base = DEFAULT_SETTINGS.business
  return {
    tradeName: text(from, 'tradeName', base.tradeName, 80) || base.tradeName,
    legalName: text(from, 'legalName', '', 120),
    address: text(from, 'address', '', 400),
    stateCode: text(from, 'stateCode', '', 2),
    gstin: code(text(from, 'gstin', '', 20)),
    pan: code(text(from, 'pan', '', 12)),
    phone: text(from, 'phone', base.phone, 40),
    email: text(from, 'email', base.email, 180).toLowerCase(),
    grievanceName: text(from, 'grievanceName', '', 80),
    grievanceEmail: text(from, 'grievanceEmail', '', 180).toLowerCase(),
  }
}

export function readDeskRules(value: unknown): DeskRules {
  const from = raw(value)
  const base = DEFAULT_SETTINGS.desk
  const replyHours = number(from, 'replyHours', base.replyHours, 1, 168)
  return {
    replyHours,
    warnHours: Math.min(replyHours, number(from, 'warnHours', base.warnHours, 0, 168)),
    archiveOn: flag(from, 'archiveOn', base.archiveOn),
    archiveLostDays: Math.round(number(from, 'archiveLostDays', base.archiveLostDays, 1, 3650)),
    archiveCompletedDays: Math.round(number(from, 'archiveCompletedDays', base.archiveCompletedDays, 1, 3650)),
    archiveQuietDays: Math.round(number(from, 'archiveQuietDays', base.archiveQuietDays, 1, 3650)),
  }
}

export function readFinanceSetup(value: unknown): FinanceSetup {
  const from = raw(value)
  const base = DEFAULT_SETTINGS.finance
  const prefix = code(text(from, 'invoicePrefix', base.invoicePrefix, 6))
  return {
    invoicePrefix: PREFIX.test(prefix) ? prefix : base.invoicePrefix,
    dueDays: Math.round(number(from, 'dueDays', base.dueDays, 0, 365)),
    taxRate: number(from, 'taxRate', base.taxRate, 0, 40),
    taxMode: from.taxMode === 'exclusive' ? 'exclusive' : 'inclusive',
    sac: text(from, 'sac', base.sac, 8),
    bankName: text(from, 'bankName', '', 80),
    accountName: text(from, 'accountName', '', 120),
    accountNumber: text(from, 'accountNumber', '', 34),
    ifsc: code(text(from, 'ifsc', '', 11)),
    upiId: text(from, 'upiId', '', 130),
    payOnline: flag(from, 'payOnline', base.payOnline),
  }
}

/** The first thing wrong with what was typed, in words. */
export function checkSettings(key: keyof Settings, value: unknown): string | null {
  const from = raw(value)
  if (key === 'business') {
    const next = readBusiness(value)
    if (next.gstin && !GSTIN.test(next.gstin)) return 'That GSTIN does not look right. It has 15 letters and numbers.'
    if (next.pan && !PAN.test(next.pan)) return 'That PAN does not look right. It has 10 letters and numbers.'
    if (next.stateCode && !stateName(next.stateCode)) return 'Choose a state from the list.'
    if (next.gstin && next.stateCode && !next.gstin.startsWith(next.stateCode)) return 'The GSTIN starts with a different state code from the state you chose.'
    if (next.gstin && !(next.legalName && next.address)) return 'A GST invoice needs the registered name and address too.'
    if (!EMAIL.test(next.email)) return 'Enter the email customers can write to.'
    if (next.grievanceEmail && !EMAIL.test(next.grievanceEmail)) return 'Enter a valid email for complaints.'
  }
  if (key === 'finance') {
    const next = readFinanceSetup(value)
    if (typeof from.invoicePrefix === 'string' && !PREFIX.test(code(from.invoicePrefix.trim()))) return 'The invoice prefix can have up to 6 letters, numbers, / or -.'
    if (next.ifsc && !IFSC.test(next.ifsc)) return 'That IFSC does not look right. It has 11 letters and numbers.'
    if (next.upiId && !UPI.test(next.upiId)) return 'A UPI ID looks like name@bank.'
    if (next.accountNumber && !/^[0-9A-Za-z -]{6,34}$/.test(next.accountNumber)) return 'That account number does not look right.'
  }
  if (key === 'desk') {
    if (typeof from.warnHours === 'number' && typeof from.replyHours === 'number' && from.warnHours > from.replyHours) return 'The early warning has to come before the reply time.'
  }
  return null
}
