import { describe, expect, it } from 'vitest'
import { buildRuleBasedReply, type GuidanceContext } from './guidance'

const context: GuidanceContext = {
  location: 'Mumbai',
  aqi: 163,
  category: 'Unhealthy',
  pm25: 65.2,
  pm10: 68,
  nitrogenDioxide: 26,
  sulphurDioxide: 22.1,
  ozone: 224,
  carbonMonoxide: 434,
  timestamp: '2026-11-27T15:00',
  household: { children: false, olderAdults: false, sensitive: false },
}

describe('buildRuleBasedReply', () => {
  it('answers greetings conversationally without reusing the generic air response', () => {
    const reply = buildRuleBasedReply('hi', context)
    expect(reply).toContain('Hi!')
    expect(reply).toContain('Mumbai')
    expect(reply).not.toContain('Check the hourly forecast')
  })

  it('recognizes jogging phrasing and uses the current AQI in its advice', () => {
    const reply = buildRuleBasedReply('Is this a good time to go jogging?', context)
    expect(reply).toContain('163 US AQI')
    expect(reply).toContain('skip a strenuous outdoor jog')
    expect(reply).not.toContain('I’m not sure I understood')
  })

  it('understands the common misspelling and explains available pollutants', () => {
    const reply = buildRuleBasedReply('polluant', context)
    expect(reply).toContain('Air pollutants are substances')
    expect(reply).toContain('PM2.5 65.2 μg/m³')
    expect(reply).toContain('NO₂ 26.0 μg/m³')
    expect(reply).toContain('Which pollutant would you like explained?')
  })

  it('gives distinct, relevant answers to different supported questions', () => {
    const questions = [
      'Should I open my windows right now?',
      'What does PM2.5 mean?',
      'How can I commute more sustainably?',
      'Is it safe for my child to play outside?',
    ]
    const replies = questions.map((question) => buildRuleBasedReply(question, context))

    expect(new Set(replies).size).toBe(questions.length)
    expect(replies[0]).toContain('cannot tell us the air inside')
    expect(replies[1]).toContain('2.5 micrometres')
    expect(replies[2]).toContain('public transport')
    expect(replies[3]).toContain("can't determine whether conditions are safe")
  })

  it('asks a clarifying question instead of returning unrelated generic guidance', () => {
    expect(buildRuleBasedReply('Can you tell me a joke?', context))
      .toContain('I’m not sure I understood')
  })

  it('uses selected travel and outdoor preferences in fallback guidance', () => {
    const personalized = buildRuleBasedReply('How can I make my commute greener?', {
      ...context,
      preferences: {
        lifestyle: 'mostly-outdoors',
        activities: ['commute', 'outdoor-exercise'],
        preferredTransport: 'public-transit',
        priorities: ['emissions'],
      },
    })
    expect(personalized).toContain('Your selected preference is public transport.')
    const activityReply = buildRuleBasedReply('Is this a good time to go jogging?', {
      ...context,
      preferences: {
        lifestyle: 'mostly-outdoors',
        activities: ['outdoor-exercise'],
        preferredTransport: 'flexible',
        priorities: ['health'],
      },
    })
    expect(activityReply).toContain('outdoor time is part of your selected routine')
  })
})
