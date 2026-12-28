import { CLIENT_ID } from './crm'
import { insert, select, type Service } from './db'
import { readBusiness, readDeskRules, readFinanceSetup, type Settings } from './settings'

const READ = { business: readBusiness, desk: readDeskRules, finance: readFinanceSetup } as const

export async function loadSettings(db: Service): Promise<Settings> {
  const rows = await select<{ key: string; value: unknown }>(db, 'crm_settings', { client_id: `eq.${CLIENT_ID}`, select: 'key,value' })
  const of = (key: string) => rows.find((row) => row.key === key)?.value
  return { business: READ.business(of('business')), desk: READ.desk(of('desk')), finance: READ.finance(of('finance')) }
}

export async function saveSettings(db: Service, key: keyof Settings, value: unknown, by: string): Promise<void> {
  await insert(
    db,
    'crm_settings',
    { client_id: CLIENT_ID, key, value: READ[key](value), updated_at: new Date().toISOString(), updated_by: by },
    { on_conflict: 'client_id,key' },
    'resolution=merge-duplicates,return=representation',
  )
}
