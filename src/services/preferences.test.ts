import { describe, expect, it } from 'vitest'
import { defaultHousehold, normalizeHousehold } from './preferences'

describe('normalizeHousehold', () => {
  it('uses defaults for missing or invalid saved preferences', () => {
    expect(normalizeHousehold(null)).toEqual(defaultHousehold)
    expect(normalizeHousehold({ size: 13, lifestyle: 'unknown', preferredTransport: 'teleport' })).toEqual(defaultHousehold)
  })

  it('keeps bounded values and filters unsupported choices', () => {
    expect(normalizeHousehold({
      size: 3,
      children: true,
      activities: ['commute', 'unknown'],
      priorities: ['emissions', 'unknown'],
    })).toEqual({
      ...defaultHousehold,
      size: 3,
      children: true,
      activities: ['commute'],
      priorities: ['emissions'],
    })
  })
})
