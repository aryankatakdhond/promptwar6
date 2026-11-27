import type { CSSProperties } from 'react'

export function categoryColor(category: string) {
  if (category === 'Good') return 'good'
  if (category === 'Moderate') return 'moderate'
  if (category === 'Unhealthy for sensitive groups') return 'sensitive'
  if (category === 'Unhealthy') return 'unhealthy'
  return 'hazardous'
}

export function aqiRingStyle(value: number, category: string): CSSProperties {
  const colors: Record<string, string> = {
    Good: '#86b48c',
    Moderate: '#d5ad59',
    'Unhealthy for sensitive groups': '#d58a57',
    Unhealthy: '#cb7465',
    'Very unhealthy': '#a66d80',
    Hazardous: '#9b6684',
  }
  const progress = Math.max(2, Math.min(100, (value / 500) * 100))
  return { background: `conic-gradient(${colors[category] ?? colors.Good} 0 ${progress}%, #e8eee8 ${progress}% 100%)` }
}
