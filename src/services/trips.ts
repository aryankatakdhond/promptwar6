export const tripModeOptions = [
  { id: 'public-transit', label: 'Public transport' },
  { id: 'carpool', label: 'Carpool' },
  { id: 'walk', label: 'Walking' },
  { id: 'cycle', label: 'Cycling' },
  { id: 'combined-errands', label: 'Combined errands' },
] as const

export type TripMode = typeof tripModeOptions[number]['id']
export type TripRecord = { id: string; date: string; mode: TripMode; distanceKm: number; replacedCarTrip: boolean }

export function isTripMode(value: unknown): value is TripMode {
  return tripModeOptions.some(({ id }) => id === value)
}

export function localDateString(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00`)
  return Number.isFinite(date.getTime()) && localDateString(date) === value
}

export function datePeriods() {
  const now = new Date()
  const today = localDateString(now)
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7))
  return { today, weekStart: localDateString(monday), month: today.slice(0, 7) }
}

export function readTripRecords(value: unknown): TripRecord[] {
  if (!Array.isArray(value)) return []
  return value.filter((item): item is TripRecord =>
    typeof item === 'object' &&
    item !== null &&
    'id' in item && typeof item.id === 'string' &&
    'date' in item && typeof item.date === 'string' && isValidDate(item.date) &&
    'mode' in item && isTripMode(item.mode) &&
    'distanceKm' in item && typeof item.distanceKm === 'number' && Number.isFinite(item.distanceKm) && item.distanceKm > 0 &&
    'replacedCarTrip' in item && typeof item.replacedCarTrip === 'boolean',
  )
}
