import type { PlanningType } from '../types'

const STORAGE_KEY = 'journeycook_hero_intake'

export type HeroIntakeSnapshot = {
  planningType: PlanningType
  guestCount: string
  capturedAt: string
}

export function saveHeroIntake(planningType: PlanningType, guestCount: string): void {
  try {
    const snapshot: HeroIntakeSnapshot = {
      planningType,
      guestCount,
      capturedAt: new Date().toISOString(),
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // sessionStorage unavailable — ignore
  }
}

export function readHeroIntake(): HeroIntakeSnapshot | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as HeroIntakeSnapshot
  } catch {
    return null
  }
}

export function clearHeroIntake(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
}
