import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { fetchAirQuality, searchLocations } from './services/airQuality'
import { getAssistantReply } from './services/assistant'
import type { AirQualityData } from './services/airQuality'

vi.mock('./services/airQuality', () => ({
  fetchAirQuality: vi.fn(),
  searchLocations: vi.fn(),
  interpretAqi: (value: number) => value > 150
    ? { label: 'Unhealthy', headline: 'Consider a gentler outdoor routine.', description: 'Some people may experience effects.' }
    : { label: 'Good', headline: 'Air quality is good.', description: 'Air pollution poses little or no risk.' },
}))

vi.mock('./services/assistant', () => ({
  getAssistantReply: vi.fn(),
}))

const airFixture: AirQualityData = {
  locationName: 'Test City',
  current: {
    time: '2026-11-27T15:00',
    us_aqi: 165,
    pm2_5: 34.2,
    pm10: 48.5,
    nitrogen_dioxide: 12.1,
    sulphur_dioxide: 4.3,
    ozone: 61.2,
    carbon_monoxide: 270,
  },
  hourly: [
    { time: '2026-11-27T15:00', us_aqi: 165, pm2_5: 34.2, pm10: 48.5, nitrogen_dioxide: 12.1, sulphur_dioxide: 4.3, ozone: 61.2 },
    { time: '2026-11-27T16:00', us_aqi: 155, pm2_5: 32, pm10: 46, nitrogen_dioxide: 11, sulphur_dioxide: 4, ozone: 60 },
  ],
  timezone: 'Asia/Kolkata',
  retrievedAt: new Date().toISOString(),
  provider: 'Open-Meteo',
  standard: 'US AQI',
  kind: 'model forecast',
}

beforeEach(() => {
  window.localStorage.clear()
  vi.mocked(fetchAirQuality).mockResolvedValue(airFixture)
  vi.mocked(searchLocations).mockResolvedValue([])
  vi.mocked(getAssistantReply).mockImplementation(async (question) => ({
    text: `Helpful answer about ${question}`,
    mode: 'guide',
  }))
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('BreatheWise app interactions', () => {
  it('sends a suggested question and keeps the question choices available', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Ask BreatheWise' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))

    const suggestions = screen.getByLabelText('Suggested questions')
    const question = within(suggestions).getByRole('button', { name: 'What does PM2.5 mean?' })
    await user.click(question)

    expect(await screen.findByText('Helpful answer about What does PM2.5 mean?')).toBeTruthy()
    expect(within(suggestions).getAllByRole('button')).toHaveLength(5)
    expect(getAssistantReply).toHaveBeenCalledWith(
      'What does PM2.5 mean?',
      expect.objectContaining({
        location: 'New Delhi',
        pm25: 34.2,
        aqi: 165,
        household: { children: false, olderAdults: false, sensitive: false },
      }),
    )
  })

  it('displays the live AQI and pollutants from the provider response', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Check my air' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))
    expect(await screen.findByText('165')).toBeTruthy()
    expect(screen.getByText('34.2', { exact: false })).toBeTruthy()
    expect(screen.getByText('MODEL FORECAST')).toBeTruthy()
    expect(screen.getByText(/Fresh ·/)).toBeTruthy()
    expect(screen.getByText(/Forecast for/)).toBeTruthy()
    expect(screen.getByText(/not a CPCB station reading/)).toBeTruthy()
  })

  it('identifies stale forecast retrievals separately from the forecast timestamp', async () => {
    const user = userEvent.setup()
    vi.mocked(fetchAirQuality).mockResolvedValue({ ...airFixture, retrievedAt: '2000-01-01T00:00:00.000Z' })
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Check my air' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))

    expect(await screen.findByText(/Stale ·/)).toBeTruthy()
    expect(screen.getByText(/Forecast for/)).toBeTruthy()
  })

  it('has no axe violations on the dashboard', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    await user.click(screen.getByRole('button', { name: 'Check my air' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))
    await screen.findByText('MODEL FORECAST')
    await waitFor(() => expect(fetchAirQuality).toHaveBeenCalled())

    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] },
    })
    expect(results.violations.map(({ id, impact, description }) => ({ id, impact, description }))).toEqual([])
  })

  it('keeps onboarding, transport planning and trip logging free of axe violations', async () => {
    const user = userEvent.setup()
    const { container } = render(<App />)
    const rules = { runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] } }

    await user.click(screen.getByRole('button', { name: 'Check my air' }))
    await screen.findByRole('dialog')
    let results = await axe.run(container, rules)
    expect(results.violations.map(({ id }) => id)).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))

    await user.click(screen.getByRole('button', { name: 'Transport planner' }))
    await screen.findByRole('heading', { name: 'Make the journey work for you.' })
    results = await axe.run(container, rules)
    expect(results.violations.map(({ id }) => id)).toEqual([])

    await user.click(screen.getByRole('button', { name: 'My impact' }))
    await screen.findByRole('heading', { name: 'Your choices, in view.' })
    await user.click(screen.getByRole('button', { name: 'Log a sustainable trip' }))
    await screen.findByRole('dialog')
    results = await axe.run(container, rules)
    expect(results.violations.map(({ id }) => id)).toEqual([])
  })

  it('saves optional onboarding preferences and uses the selected travel preference', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: 'Check my air' }))
    expect(await screen.findByRole('heading', { name: 'Set up your guide' })).toBeTruthy()
    await user.clear(screen.getByLabelText('People in household'))
    await user.type(screen.getByLabelText('People in household'), '4')
    await user.click(screen.getByRole('checkbox', { name: /Children in the household/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Outdoor exercise' }))
    await user.selectOptions(screen.getByLabelText('Preferred transport'), 'carpool')
    await user.click(screen.getByRole('button', { name: 'Save preferences' }))

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('bw-household') ?? '{}')
      expect(saved).toMatchObject({
        size: 4,
        children: true,
        activities: expect.arrayContaining(['outdoor-exercise']),
        preferredTransport: 'carpool',
      })
      expect(window.localStorage.getItem('bw-onboarding-complete')).toBe('true')
    })

    await user.click(screen.getByRole('button', { name: "Today's plan" }))
    expect(await screen.findByText('Share a ride when it works for your trip')).toBeTruthy()
  })

  it('records a dated sustainable trip and includes it in weekly and monthly progress', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'My impact' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))
    await user.click(screen.getByRole('button', { name: 'Log a sustainable trip' }))

    await user.selectOptions(screen.getByLabelText('Travel option'), 'public-transit')
    await user.type(screen.getByLabelText('Trip distance (km)'), '4.5')
    await user.click(screen.getByRole('checkbox', { name: /This trip replaced a private car trip/ }))
    await user.click(screen.getByRole('button', { name: 'Save trip' }))

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('bw-trip-records') ?? '[]')
      expect(saved).toHaveLength(1)
      expect(saved[0]).toMatchObject({
        mode: 'public-transit',
        distanceKm: 4.5,
        replacedCarTrip: true,
      })
      expect(saved[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })
    expect(within(screen.getByLabelText('Trips this week')).getByText('1')).toBeTruthy()
    expect(within(screen.getByLabelText('Trips this month')).getByText('1')).toBeTruthy()
    expect(within(screen.getByLabelText('Vehicle trips replaced')).getByText('1')).toBeTruthy()
    expect(screen.getByText('Public transport · 4.5 km')).toBeTruthy()
  })

  it('provides a dedicated transport planner and saves its preferred option', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Transport planner' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))

    expect(await screen.findByRole('heading', { name: 'Make the journey work for you.' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Public transport' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Walk or cycle' })).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Preferred transport option'), 'walk-cycle')

    await waitFor(() => {
      const saved = JSON.parse(window.localStorage.getItem('bw-household') ?? '{}')
      expect(saved.preferredTransport).toBe('walk-cycle')
    })
  })

  it('groups the daily plan by daypart and explains benefit assumptions and limitations', async () => {
      const user = userEvent.setup()
      render(<App />)
      await user.click(screen.getByRole('button', { name: "Today's plan" }))
      await user.click(screen.getByRole('button', { name: 'Skip for now' }))

      expect(await screen.findByText('MORNING')).toBeTruthy()
      expect(screen.getByText('AFTERNOON')).toBeTruthy()
      expect(screen.getByText('EVENING')).toBeTruthy()
      expect(screen.getAllByText('Potential benefit')).toHaveLength(3)
      expect(screen.getAllByText('Assumptions')).toHaveLength(3)
      expect(screen.getByText(/cannot guarantee safety/i)).toBeTruthy()
    })

  it('keeps keyboard focus in the preferences dialog and closes it with Escape', async () => {
      const user = userEvent.setup()
      render(<App />)
      await user.click(screen.getByRole('button', { name: 'Check my air' }))
      const dialog = await screen.findByRole('dialog')
      const firstButton = within(dialog).getByRole('button', { name: 'Close settings' })
      const lastButton = within(dialog).getByRole('button', { name: 'Save preferences' })

      lastButton.focus()
      await user.tab()
      expect(document.activeElement).toBe(firstButton)
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).toBeNull()
    })

  it('opens location search from preferences', async () => {
      const user = userEvent.setup()
      vi.mocked(searchLocations).mockResolvedValue([{
        id: 2,
        name: 'Pune',
        country: 'India',
        latitude: 18.52,
        longitude: 73.86,
        timezone: 'Asia/Kolkata',
      }])
      render(<App />)
      await user.click(screen.getByRole('button', { name: 'Open preferences' }))
      await user.click(screen.getByRole('button', { name: 'Change location' }))
      await user.type(screen.getByLabelText('Find a city'), 'Pune')
      expect(await screen.findByRole('button', { name: /Pune/ })).toBeTruthy()
    })

  it('sends selected lifestyle and travel preferences with a user-requested assistant question', async () => {
      const user = userEvent.setup()
      render(<App />)
      await user.click(screen.getByRole('button', { name: 'Check my air' }))
      await user.click(await screen.findByRole('checkbox', { name: 'Outdoor exercise' }))
      await user.selectOptions(screen.getByLabelText('Preferred transport'), 'public-transit')
      await user.click(screen.getByRole('button', { name: 'Save preferences' }))
      await user.click(screen.getByRole('button', { name: 'Ask BreatheWise' }))
      await user.click(screen.getByRole('button', { name: 'How can I make my commute greener?' }))

      await waitFor(() => expect(getAssistantReply).toHaveBeenCalledWith(
        'How can I make my commute greener?',
        expect.objectContaining({
          preferences: expect.objectContaining({
            activities: expect.arrayContaining(['outdoor-exercise']),
            preferredTransport: 'public-transit',
          }),
        }),
      ))
    })

  it('preserves older count-only trip history during detailed-log migration', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('bw-trips', '3')
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'My impact' }))
    await user.click(screen.getByRole('button', { name: 'Skip for now' }))

    expect(await screen.findByText('3 older trips retained as count-only history.')).toBeTruthy()
    await waitFor(() => {
      expect(window.localStorage.getItem('bw-trips')).toBeNull()
      expect(window.localStorage.getItem('bw-legacy-trip-count')).toBe('3')
      expect(JSON.parse(window.localStorage.getItem('bw-trip-records') ?? '[]')).toEqual([])
    })
  })
})
