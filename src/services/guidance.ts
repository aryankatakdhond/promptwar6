export type AssistantPreferences = {
  lifestyle: 'mostly-indoors' | 'mixed' | 'mostly-outdoors'
  activities: ('commute' | 'school-pickup' | 'outdoor-exercise' | 'local-errands')[]
  preferredTransport: 'public-transit' | 'walk-cycle' | 'carpool' | 'combine-errands' | 'flexible'
  priorities: ('health' | 'emissions' | 'flexibility')[]
}

export type GuidanceContext = {
  location: string
  aqi: number | null
  category: string | null
  pm25: number | null
  pm10: number | null
  nitrogenDioxide: number | null
  sulphurDioxide: number | null
  ozone: number | null
  carbonMonoxide: number | null
  timestamp: string | null
  household: { children: boolean; olderAdults: boolean; sensitive: boolean }
  preferences?: AssistantPreferences
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((term) => {
    if (term.length > 3) return text.includes(term)
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`\\b${escaped}\\b`).test(text)
  })
}

function currentReading(context: GuidanceContext): string {
  if (context.aqi === null) return `I don't have a current air-quality reading for ${context.location}.`
  const timestamp = context.timestamp ? ` The forecast timestamp is ${context.timestamp}.` : ''
  return `For ${context.location}, the available model forecast is ${Math.round(context.aqi)} US AQI (${context.category ?? 'category unavailable'}). It is not a local monitoring-station observation.${timestamp}`
}

export function buildRuleBasedReply(question: string, context: GuidanceContext): string {
  const text = question.trim().toLowerCase().replace(/[’']/g, '').replace(/\bpolluant\b/g, 'pollutant')
  const sensitiveHousehold = context.household.children || context.household.olderAdults || context.household.sensitive

  if (/^(hi|hello|hey|good morning|good afternoon|good evening|how are you)\b/.test(text)) {
    return `Hi! I can help you understand ${context.location}'s air forecast, plan an outdoor activity, or find indoor-air and lower-emission ideas. What would be useful right now?`
  }

  if (includesAny(text, ['thank', 'thx'])) {
    return `You're welcome. If you have another question about ${context.location}'s air or your daily routine, I'm here to help.`
  }

  if (includesAny(text, ['pm2.5', 'pm2 5', 'pm2_5', 'fine particle'])) {
    const value = context.pm25 === null ? 'not available' : `${context.pm25.toFixed(1)} μg/m³`
    return `PM2.5 refers to airborne particles 2.5 micrometres wide or smaller. Fine particles can travel deep into the respiratory system. The available ${context.location} model forecast is ${value}; it is not a personal exposure measurement.`
  }

  if (includesAny(text, ['pollutant', 'pollution', 'what is pollution'])) {
    const readings = [
      ['PM2.5', context.pm25],
      ['PM10', context.pm10],
      ['NO₂', context.nitrogenDioxide],
      ['SO₂', context.sulphurDioxide],
      ['O₃', context.ozone],
      ['CO', context.carbonMonoxide],
    ].filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    const available = readings.length
      ? ` The available ${context.location} model forecast reports ${readings.map(([label, value]) => `${label} ${value.toFixed(1)} μg/m³`).join(', ')}.`
      : ' Individual pollutant readings are not available right now.'
    return `Air pollutants are substances in the air that can affect health or the environment. BreatheWise tracks particles (PM2.5 and PM10) and gases (NO₂, SO₂, O₃ and CO); the AQI summarizes air quality using its stated standard.${available} These are model forecasts, not local station observations. Which pollutant would you like explained?`
  }

  if (includesAny(text, ['pm10', 'nitrogen dioxide', 'no2', 'sulphur dioxide', 'sulfur dioxide', 'so2', 'ozone', 'o3', 'carbon monoxide', 'co'])) {
    if (includesAny(text, ['pm10'])) return 'PM10 is particulate matter 10 micrometres wide or smaller. It includes dust and other coarse particles. Check the pollutant card for the latest available model forecast and its μg/m³ unit.'
    if (includesAny(text, ['no2', 'nitrogen dioxide'])) return 'Nitrogen dioxide (NO₂) is a gas commonly associated with combustion, including road traffic. The dashboard shows the available model forecast in μg/m³; it is not a station measurement.'
    if (includesAny(text, ['so2', 'sulphur dioxide', 'sulfur dioxide'])) return 'Sulphur dioxide (SO₂) is a gas associated with burning some sulfur-containing fuels and industrial processes. The dashboard shows the available model forecast in μg/m³.'
    if (includesAny(text, ['ozone', 'o3'])) return 'Ground-level ozone (O₃) is a pollutant formed through reactions involving other emissions and sunlight. It is different from the protective ozone layer high in the atmosphere.'
    return 'Carbon monoxide (CO) is a gas produced by incomplete combustion. The dashboard shows the available model forecast in μg/m³; a forecast is not an indoor carbon-monoxide alarm.'
  }

  if (includesAny(text, ['aqi', 'air quality', 'pollution level', 'today air', 'current air'])) {
    return `${currentReading(context)} Compare the hourly forecast before choosing outdoor plans, and follow local public-health advisories.`
  }

  if (includesAny(text, ['safe', 'dangerous', 'asthma', 'medical', 'health', 'symptom'])) {
    return `${currentReading(context)} I can't determine whether conditions are safe for a particular person or provide medical advice. Follow local health advisories and any guidance from a clinician, especially for people sensitive to air pollution.`
  }

  if (includesAny(text, ['window', 'ventilat', 'open my windows', 'air out'])) {
    return `${currentReading(context)} An outdoor forecast cannot tell us the air inside your home. If outdoor pollution is elevated, keep windows closed during nearby peaks; ventilate briefly when outdoor conditions improve, if practical.`
  }

  if (includesAny(text, ['jogging', 'jog', 'running', 'run', 'exercise', 'walk outside', 'outdoor play', 'kids play', 'go outside', 'cycling', 'cycle', 'biking', 'bike'])) {
    const familyNote = sensitiveHousehold ? ' Since you noted a potentially more sensitive household member, use extra caution and follow their clinician’s advice.' : ''
    const routineNote = context.preferences?.activities.includes('outdoor-exercise') || context.preferences?.lifestyle === 'mostly-outdoors'
      ? ' Since outdoor time is part of your selected routine, compare the next forecast hours and consider an indoor alternative if conditions are elevated.'
      : ''
    const activityAdvice = context.aqi === null
      ? 'I can’t assess current conditions without a reading. Check the hourly outdoor planner before deciding, or choose an indoor workout.'
      : context.aqi > 150
        ? 'At this level, I would skip a strenuous outdoor jog for now and choose an indoor workout. The hourly planner can help compare later forecast periods, but it cannot guarantee a safe window.'
        : context.aqi > 100
          ? 'Consider a lighter or indoor workout, especially if you are sensitive to pollution. Check the hourly planner for comparatively lower forecast periods.'
          : 'This reading is comparatively lower, but check the hourly forecast and local advisories before heading out; an AQI reading cannot guarantee that jogging is safe for you.'
    return `${currentReading(context)} ${activityAdvice}${familyNote}${routineNote}`
  }

  if (includesAny(text, ['indoors', 'inside', 'home', 'purifier', 'filter', 'hepa', 'cooking', 'dust', 'plants', 'plant'])) {
    return 'At home, reduce pollution sources first: avoid indoor smoking, use an outdoor-venting kitchen fan while cooking, and damp-dust surfaces. A correctly sized HEPA purifier can reduce particles in a room; houseplants do not replace filtration or ventilation.'
  }

  if (includesAny(text, ['bus', 'public transport', 'carpool', 'commute', 'emission', 'sustainable', 'carbon footprint', 'drive', 'trip'])) {
    const preference = context.preferences?.preferredTransport
    const preferenceNote = preference === 'public-transit'
      ? 'Your selected preference is public transport.'
      : preference === 'carpool'
        ? 'Your selected preference is carpooling.'
        : preference === 'combine-errands'
          ? 'Your selected preference is combining errands.'
          : preference === 'walk-cycle'
            ? 'Your selected preference is walking or cycling when conditions and access suit.'
            : ''
    return `${preferenceNote ? `${preferenceNote} ` : ''}For a practical lower-emission routine, consider public transport, sharing a ride, or combining nearby errands when it suits your trip. Log actions you take; BreatheWise does not estimate CO₂ savings without distance and a documented emissions factor, and one trip will not measurably change citywide AQI.`
  }

  return `I’m not sure I understood that question. I can explain an AQI or pollutant reading for ${context.location}, compare outdoor activity timing, suggest indoor-air habits, or discuss lower-emission trips. What would you like to explore?`
}
