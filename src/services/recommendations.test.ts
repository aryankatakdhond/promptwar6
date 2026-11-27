import { describe, expect, it } from 'vitest'
import { buildRecommendations, type RecommendationPreferences } from './recommendations'

const preferences: RecommendationPreferences = {
  children: false,
  olderAdults: false,
  sensitive: false,
  lifestyle: 'mixed',
  activities: ['commute'],
  preferredTransport: 'flexible',
  priorities: ['health'],
}

describe('buildRecommendations', () => {
  it('creates morning, afternoon and evening guidance with qualified impact details', () => {
    const recommendations = buildRecommendations(null, preferences)

    expect(recommendations.map(({ time }) => time)).toEqual(['MORNING', 'AFTERNOON', 'EVENING'])
    for (const recommendation of recommendations) {
      expect(recommendation.description).not.toBe('')
      expect(recommendation.why).not.toBe('')
      expect(recommendation.benefit).not.toBe('')
      expect(recommendation.assumptions).not.toBe('')
      expect(recommendation.limitation).not.toBe('')
    }
    expect(recommendations[0].description).toContain('Check the latest hourly readings')
  })

  it('adapts outdoor and travel suggestions to forecast and selected preferences', () => {
    const recommendations = buildRecommendations(180, {
      ...preferences,
      children: true,
      lifestyle: 'mostly-outdoors',
      activities: ['outdoor-exercise', 'commute'],
      preferredTransport: 'public-transit',
      priorities: ['health', 'emissions'],
    })

    expect(recommendations[0].title).toBe('Move outdoor exercise indoors')
    expect(recommendations[0].why).toContain('cautious plan')
    expect(recommendations[1].title).toBe('Consider public transport for your next trip')
    expect(recommendations[1].assumptions).toContain('replaces a private-car trip')
  })
})
