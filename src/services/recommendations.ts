export type RecommendationPreferences = {
  children: boolean
  olderAdults: boolean
  sensitive: boolean
  lifestyle: 'mostly-indoors' | 'mixed' | 'mostly-outdoors'
  activities: ('commute' | 'school-pickup' | 'outdoor-exercise' | 'local-errands')[]
  preferredTransport: 'public-transit' | 'walk-cycle' | 'carpool' | 'combine-errands' | 'flexible'
  priorities: ('health' | 'emissions' | 'flexibility')[]
}

export type Recommendation = {
  id: string
  time: string
  title: string
  description: string
  why: string
  benefit: string
  assumptions: string
  limitation: string
  icon: 'sun' | 'train' | 'home'
  kind: 'outside' | 'inside' | 'travel'
}

export function buildRecommendations(aqi: number | null | undefined, household: RecommendationPreferences): Recommendation[] {
  const poorAir = aqi !== null && aqi !== undefined && aqi > 100
  const veryPoor = aqi !== null && aqi !== undefined && aqi > 150
  const childAware = household.children || household.olderAdults || household.sensitive
  const exerciseFocused = household.activities.includes('outdoor-exercise') || household.lifestyle === 'mostly-outdoors'
  const emissionsFocused = household.priorities.includes('emissions')
  const healthFocused = household.priorities.includes('health')
  const travelTitle = household.preferredTransport === 'public-transit'
    ? 'Consider public transport for your next trip'
    : household.preferredTransport === 'carpool'
      ? 'Share a ride when it works for your trip'
      : household.preferredTransport === 'combine-errands'
        ? 'Group nearby errands together'
        : household.preferredTransport === 'walk-cycle'
          ? 'Consider a short walk or cycle when conditions suit'
          : household.activities.includes('school-pickup')
            ? 'Plan school journeys together when practical'
            : household.activities.includes('local-errands')
              ? 'Group nearby errands when it works for you'
              : emissionsFocused
                ? 'Choose a shared or combined trip'
                : 'Make your next trip count'
  return [
    {
      id: 'morning',
      time: 'MORNING',
      title: poorAir ? (exerciseFocused ? 'Move outdoor exercise indoors' : 'Choose a gentler activity') : 'Choose a lighter outdoor window',
      description: poorAir ? 'Try a gentle indoor stretch or another lower-exertion activity today, and follow local health advice.' : 'Check the latest hourly readings before a longer outdoor activity.',
      why: poorAir ? `The available forecast is ${veryPoor ? 'elevated' : 'above the lower range'} for outdoor exertion${childAware || healthFocused ? ', so a cautious plan may suit your priorities' : ''}.` : 'Pollution can change through the day; hourly conditions are more useful than a daily average.',
      benefit: poorAir ? 'A gentler or indoor routine may reduce time spent outdoors during an elevated forecast.' : 'Checking hourly conditions can help you choose a comparatively lower forecast period.',
      assumptions: 'This uses the selected city’s model forecast; it is not a personal exposure reading.',
      limitation: 'It cannot guarantee safety or predict an individual health response. Follow local health guidance.',
      icon: 'sun',
      kind: 'outside',
    },
    {
      id: 'commute',
      time: 'AFTERNOON',
      title: travelTitle,
      description: household.preferredTransport === 'flexible'
        ? 'Combine nearby errands or consider public transport or a shared ride when it suits your trip.'
        : 'Use your preferred option when it is available and practical; compare alternatives in the transport planner.',
      why: 'Fewer individual car journeys can reduce the emissions associated with your routine. Your local AQI will not change measurably from one trip.',
      benefit: 'Sharing or combining a trip can avoid a separate vehicle journey when it replaces solo driving.',
      assumptions: 'This benefit applies only when the alternative actually replaces a private-car trip.',
      limitation: 'No emissions total is estimated without a documented, applicable emissions factor.',
      icon: 'train',
      kind: 'travel',
    },
    {
      id: 'home',
      time: 'EVENING',
      title: 'Keep indoor air in mind',
      description: poorAir ? 'Keep windows closed during nearby pollution peaks; ventilate briefly when outdoor conditions improve.' : 'Use a kitchen exhaust fan while cooking and keep its filter clean.',
      why: 'Outdoor air can enter indoors, while cooking and smoke can also affect the air inside your home.',
      benefit: 'Source control, suitable ventilation and maintained filtration may reduce some indoor pollution sources.',
      assumptions: 'Advice is based on the outdoor forecast and common household practices, not indoor sensor readings.',
      limitation: 'Results vary with the building, ventilation, pollution sources and purifier fit.',
      icon: 'home',
      kind: 'inside',
    },
  ]
}
