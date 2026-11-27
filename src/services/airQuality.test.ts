import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAirQuality, firstUpcomingHourIndex, interpretAqi } from './airQuality'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('interpretAqi', () => {
  it.each([
    [0, 'Good'],
    [51, 'Moderate'],
    [101, 'Unhealthy for sensitive groups'],
    [151, 'Unhealthy'],
    [201, 'Very unhealthy'],
    [301, 'Hazardous'],
  ])('maps US AQI %i to %s', (value, label) => {
    expect(interpretAqi(value).label).toBe(label)
  })

  it('uses the upper bound of a category inclusively', () => {
    expect(interpretAqi(50).label).toBe('Good')
    expect(interpretAqi(100).label).toBe('Moderate')
    expect(interpretAqi(500).label).toBe('Hazardous')
  })
})

describe('firstUpcomingHourIndex', () => {
  it('skips elapsed local hours and starts at the current forecast hour', () => {
    expect(firstUpcomingHourIndex([
      '2026-11-27T13:00',
      '2026-11-27T14:00',
      '2026-11-27T15:00',
      '2026-11-27T16:00',
    ], '2026-11-27T15:00')).toBe(2)
  })

  it('returns -1 when no forecast hour remains', () => {
    expect(firstUpcomingHourIndex(['2026-11-27T14:00'], '2026-11-27T15:00')).toBe(-1)
  })
})

describe('fetchAirQuality', () => {
  it('validates provider data, preserves pollutant alignment, and returns only upcoming hours', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      current: {
        time: '2026-11-27T15:00',
        us_aqi: 125,
        pm2_5: 31.2,
        pm10: 45.1,
        nitrogen_dioxide: 14.2,
        sulphur_dioxide: null,
        ozone: 70,
        carbon_monoxide: 290,
      },
      hourly: {
        time: ['2026-11-27T14:00', '2026-11-27T15:00', '2026-11-27T16:00'],
        us_aqi: [115, 125, 130],
        pm2_5: [29, 31.2, 33],
        pm10: [42, 45.1, 47],
      },
      timezone: 'Asia/Kolkata',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchAirQuality({
      id: 2,
      name: 'Test city',
      latitude: 10,
      longitude: 20,
      timezone: 'Asia/Kolkata',
    }, true)

    expect(result.current.us_aqi).toBe(125)
    expect(result.current.sulphur_dioxide).toBeNull()
    expect(result.hourly.map((hour) => hour.us_aqi)).toEqual([125, 130])
    expect(result.hourly[0].pm2_5).toBe(31.2)
    expect(result.provider).toBe('Open-Meteo')
    expect(result.kind).toBe('model forecast')
    expect(Number.isFinite(Date.parse(result.retrievedAt))).toBe(true)
  })

  it('rejects invalid provider payloads rather than presenting them as readings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ current: { time: 'bad' } }), { status: 200 })))
    await expect(fetchAirQuality({ id: 3, name: 'Bad city', latitude: 30, longitude: 40 }, true))
      .rejects.toThrow('incomplete data')
  })
})
