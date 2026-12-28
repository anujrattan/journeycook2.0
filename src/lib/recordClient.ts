import type { CrmLead } from '../../shared/crm'
import type { ActivityEvent } from '../../shared/events'
import type { Settings } from '../../shared/settings'
import { deskApi } from './deskApi'

export type RecordAction = 'archive' | 'unarchive' | 'delete' | 'restore'

export async function changeRecord(id: string, action: RecordAction): Promise<CrmLead> {
  return (await deskApi<{ lead: CrmLead }>('/api/crm/record', 'The record did not change.', 'POST', { id, action })).lead
}

export async function fetchDeleted(): Promise<CrmLead[]> {
  return (await deskApi<{ leads: CrmLead[] }>('/api/crm/record', 'Deleted records could not be loaded.')).leads
}

export type Activity = { events: ActivityEvent[]; paymentsWaiting: number }

export function fetchActivity(everyone = false): Promise<Activity> {
  return deskApi(`/api/crm/activity${everyone ? '?scope=all' : ''}`, 'Activity could not be loaded.')
}

export function markActivityRead(ids: string[]): Promise<unknown> {
  return deskApi('/api/crm/activity', 'That could not be marked as read.', 'POST', { ids })
}

export type SettingsPage = { settings: Settings; gatewayReady: boolean; gatewayTest: boolean; webhookReady: boolean }

export function fetchSettings(): Promise<SettingsPage> {
  return deskApi('/api/crm/settings', 'Settings could not be loaded.')
}

export function saveSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<SettingsPage> {
  return deskApi('/api/crm/settings', 'The settings did not save.', 'PUT', { key, value })
}
