import { z } from 'zod'

const nullableNumber = z.number().finite().nullable().optional()

const geocodingResponseSchema = z.object({
  results: z.array(z.object({
    id: z.number(),
    name: z.string(),
    country: z.string().optional(),
    admin1: z.string().optional(),
    latitude: z.number(),
    longitude: z.number(),
    timezone: z.string().optional(),
  })).optional(),
})

const airQualityResponseSchema = z.object({
  current: z.object({
    time: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
    us_aqi: nullableNumber,
    pm2_5: nullableNumber,
    pm10: nullableNumber,
    nitrogen_dioxide: nullableNumber,
    sulphur_dioxide: nullableNumber,
    ozone: nullableNumber,
    carbon_monoxide: nullableNumber,
  }).optional(),
  hourly: z.object({
    time: z.array(z.string()),
    us_aqi: z.array(nullableNumber).optional(),
    pm2_5: z.array(nullableNumber).optional(),
    pm10: z.array(nullableNumber).optional(),
    nitrogen_dioxide: z.array(nullableNumber).optional(),
    sulphur_dioxide: z.array(nullableNumber).optional(),
    ozone: z.array(nullableNumber).optional(),
  }).optional(),
  timezone: z.string().optional(),
})

export type LocationResult = {
  id: number
  name: string
  country?: string
  admin1?: string
  latitude: number
  longitude: number
  timezone?: string
}

export type HourlyReading = {
  time: string
  us_aqi: number | null
  pm2_5: number | null
  pm10: number | null
  nitrogen_dioxide: number | null
  sulphur_dioxide: number | null
  ozone: number | null
}

export type AirQualityData = {
  locationName: string
  current: {
    time: string
    us_aqi: number | null
    pm2_5: number | null
    pm10: number | null
    nitrogen_dioxide: number | null
    sulphur_dioxide: number | null
    ozone: number | null
    carbon_monoxide: number | null
  }
  hourly: HourlyReading[]
  timezone: string
  retrievedAt: string
  provider: 'Open-Meteo'
  standard: 'US AQI'
  kind: 'model forecast'
}

const airQualityCache = new Map<string, { expiresAt: number; data: AirQualityData }>()
const CACHE_DURATION_MS = 5 * 60 * 1000

export async function searchLocations(query: string): Promise<LocationResult[]> {
  const params = new URLSearchParams({ name: query, count: '5', language: 'en', format: 'json' })
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`Location search failed (${response.status}).`)
  const parsed = geocodingResponseSchema.safeParse(await response.json())
  if (!parsed.success) throw new Error('The location provider returned an unexpected response.')
  return (parsed.data.results ?? []).map((result) => ({ ...result }))
}

export async function fetchAirQuality(location: LocationResult, forceRefresh = false): Promise<AirQualityData> {
  const cacheKey = `${location.latitude.toFixed(4)},${location.longitude.toFixed(4)}`
  const cached = airQualityCache.get(cacheKey)
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) return cached.data

  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    current: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone,carbon_monoxide',
    hourly: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,sulphur_dioxide,ozone',
    forecast_days: '2',
    timezone: 'auto',
  })
  const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, { signal: AbortSignal.timeout(12000) })
  if (!response.ok) throw new Error(response.status === 429 ? 'The air-quality provider is busy. Please try again shortly.' : `The air-quality provider returned ${response.status}. Please try again.`)
  const parsed = airQualityResponseSchema.safeParse(await response.json())
  if (!parsed.success || !parsed.data.current) throw new Error('The air-quality provider returned incomplete data. No readings are being displayed.')
  const current = parsed.data.current
  const hourly = parsed.data.hourly
  const firstUpcomingIndex = firstUpcomingHourIndex(hourly?.time ?? [], current.time)
  const firstIndex = firstUpcomingIndex < 0 ? (hourly?.time.length ?? 0) : firstUpcomingIndex
  const values = <T extends number | null | undefined>(items: (T | undefined)[] | undefined, index: number): number | null => {
    const value = items?.[index]
    return typeof value === 'number' && Number.isFinite(value) ? value : null
  }
  const result: AirQualityData = {
    locationName: location.name,
    current: {
      time: current.time,
      us_aqi: typeof current.us_aqi === 'number' ? current.us_aqi : null,
      pm2_5: typeof current.pm2_5 === 'number' ? current.pm2_5 : null,
      pm10: typeof current.pm10 === 'number' ? current.pm10 : null,
      nitrogen_dioxide: typeof current.nitrogen_dioxide === 'number' ? current.nitrogen_dioxide : null,
      sulphur_dioxide: typeof current.sulphur_dioxide === 'number' ? current.sulphur_dioxide : null,
      ozone: typeof current.ozone === 'number' ? current.ozone : null,
      carbon_monoxide: typeof current.carbon_monoxide === 'number' ? current.carbon_monoxide : null,
    },
    hourly: (hourly?.time ?? []).slice(firstIndex).map((time, index) => {
      const sourceIndex = index + firstIndex
      return {
      time,
      us_aqi: values(hourly?.us_aqi, sourceIndex),
      pm2_5: values(hourly?.pm2_5, sourceIndex),
      pm10: values(hourly?.pm10, sourceIndex),
      nitrogen_dioxide: values(hourly?.nitrogen_dioxide, sourceIndex),
      sulphur_dioxide: values(hourly?.sulphur_dioxide, sourceIndex),
      ozone: values(hourly?.ozone, sourceIndex),
      }
    }),
    timezone: parsed.data.timezone ?? location.timezone ?? 'UTC',
    retrievedAt: new Date().toISOString(),
    provider: 'Open-Meteo',
    standard: 'US AQI',
    kind: 'model forecast',
  }
  airQualityCache.set(cacheKey, { data: result, expiresAt: Date.now() + CACHE_DURATION_MS })
  if (airQualityCache.size > 20) {
    const oldestKey = airQualityCache.keys().next().value
    if (oldestKey) airQualityCache.delete(oldestKey)
  }
  return result
}

export function interpretAqi(value: number): { label: string; headline: string; description: string } {
  if (value <= 50) return { label: 'Good', headline: 'Air quality is good.', description: 'Air pollution poses little or no risk according to the US AQI scale.' }
  if (value <= 100) return { label: 'Moderate', headline: 'Air quality is moderate.', description: 'Sensitive individuals may wish to consider reducing prolonged, heavy outdoor exertion.' }
  if (value <= 150) return { label: 'Unhealthy for sensitive groups', headline: 'Some people may be more affected.', description: 'Sensitive groups may want to reduce prolonged or heavy outdoor exertion.' }
  if (value <= 200) return { label: 'Unhealthy', headline: 'Consider a gentler outdoor routine.', description: 'Some people may experience effects; sensitive groups may be more strongly affected.' }
  if (value <= 300) return { label: 'Very unhealthy', headline: 'Limit strenuous outdoor activity.', description: 'Health effects may be more widespread. Follow local public-health guidance.' }
  return { label: 'Hazardous', headline: 'Take precautions and follow local alerts.', description: 'A health warning may be in effect. Follow local public-health guidance.' }
}

export function firstUpcomingHourIndex(times: string[], currentTime: string): number {
  return times.findIndex((time) => time >= currentTime)
}
