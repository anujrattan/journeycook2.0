/** GET /api/business — the public business details shown in the footer and on the policy pages. */

import { service, type Env } from '../../shared/db'
import { DEFAULT_SETTINGS, type BusinessDetails } from '../../shared/settings'
import { loadSettings } from '../../shared/settingsStore'

export type PublicBusiness = Omit<BusinessDetails, 'pan' | 'stateCode'>

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const db = service(context.env)
  const settings = db ? await loadSettings(db).catch(() => DEFAULT_SETTINGS) : DEFAULT_SETTINGS
  const { tradeName, legalName, address, gstin, phone, email, grievanceName, grievanceEmail } = settings.business
  const body: PublicBusiness = { tradeName, legalName, address, gstin, phone, email, grievanceName, grievanceEmail }
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=300' } })
}
