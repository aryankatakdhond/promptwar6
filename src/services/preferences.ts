export const activityOptions = [
  { id: 'commute', label: 'Daily commute' },
  { id: 'school-pickup', label: 'School pickup or drop-off' },
  { id: 'outdoor-exercise', label: 'Outdoor exercise' },
  { id: 'local-errands', label: 'Local errands' },
] as const

export const transportOptions = [
  { id: 'public-transit', label: 'Public transport' },
  { id: 'walk-cycle', label: 'Walking or cycling' },
  { id: 'carpool', label: 'Carpooling' },
  { id: 'combine-errands', label: 'Combining errands' },
  { id: 'flexible', label: 'No single preference' },
] as const

export const priorityOptions = [
  { id: 'health', label: 'Health and comfort' },
  { id: 'emissions', label: 'Lower-emission routines' },
  { id: 'flexibility', label: 'Flexible timing' },
] as const

export const lifestyleOptions = [
  { id: 'mostly-indoors', label: 'Mostly indoors' },
  { id: 'mixed', label: 'A mix of indoor and outdoor time' },
  { id: 'mostly-outdoors', label: 'Mostly outdoors' },
] as const

export type DailyActivity = typeof activityOptions[number]['id']
export type TransportPreference = typeof transportOptions[number]['id']
export type Priority = typeof priorityOptions[number]['id']
export type Lifestyle = typeof lifestyleOptions[number]['id']

export type Household = {
  size: number
  children: boolean
  olderAdults: boolean
  sensitive: boolean
  lifestyle: Lifestyle
  activities: DailyActivity[]
  preferredTransport: TransportPreference
  priorities: Priority[]
}

export const defaultHousehold: Household = {
  size: 1,
  children: false,
  olderAdults: false,
  sensitive: false,
  lifestyle: 'mixed',
  activities: ['commute'],
  preferredTransport: 'flexible',
  priorities: ['health', 'flexibility'],
}

export function normalizeHousehold(value: unknown): Household {
  if (typeof value !== 'object' || value === null) return defaultHousehold
  const saved = value as Record<string, unknown>
  return {
    size: typeof saved.size === 'number' && Number.isInteger(saved.size) && saved.size >= 1 && saved.size <= 12
      ? saved.size
      : defaultHousehold.size,
    children: typeof saved.children === 'boolean' ? saved.children : defaultHousehold.children,
    olderAdults: typeof saved.olderAdults === 'boolean' ? saved.olderAdults : defaultHousehold.olderAdults,
    sensitive: typeof saved.sensitive === 'boolean' ? saved.sensitive : defaultHousehold.sensitive,
    lifestyle: isLifestyle(saved.lifestyle) ? saved.lifestyle : defaultHousehold.lifestyle,
    activities: Array.isArray(saved.activities)
      ? saved.activities.filter((item): item is DailyActivity => activityOptions.some(({ id }) => id === item))
      : defaultHousehold.activities,
    preferredTransport: isTransportPreference(saved.preferredTransport)
      ? saved.preferredTransport
      : defaultHousehold.preferredTransport,
    priorities: Array.isArray(saved.priorities)
      ? saved.priorities.filter((item): item is Priority => priorityOptions.some(({ id }) => id === item))
      : defaultHousehold.priorities,
  }
}

export function isTransportPreference(value: unknown): value is TransportPreference {
  return transportOptions.some(({ id }) => id === value)
}

export function isLifestyle(value: unknown): value is Lifestyle {
  return lifestyleOptions.some(({ id }) => id === value)
}
