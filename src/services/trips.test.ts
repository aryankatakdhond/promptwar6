import { describe, expect, it } from 'vitest'
import { readTripRecords } from './trips'

describe('readTripRecords', () => {
  it('keeps valid local trip records and rejects malformed entries', () => {
    const records = readTripRecords([
      { id: 'one', date: '2025-03-10', mode: 'public-transit', distanceKm: 4.5, replacedCarTrip: true },
      { id: 'bad-date', date: '2025-02-30', mode: 'walk', distanceKm: 2, replacedCarTrip: false },
      { id: 'bad-mode', date: '2025-03-10', mode: 'teleport', distanceKm: 2, replacedCarTrip: false },
      { id: 'bad-distance', date: '2025-03-10', mode: 'cycle', distanceKm: Number.NaN, replacedCarTrip: false },
    ])

    expect(records).toEqual([
      { id: 'one', date: '2025-03-10', mode: 'public-transit', distanceKm: 4.5, replacedCarTrip: true },
    ])
  })

  it('returns an empty list for a non-array storage value', () => {
    expect(readTripRecords({ id: 'not-an-array' })).toEqual([])
  })
})
