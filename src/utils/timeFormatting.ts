export function formatHour(value: string, _timezone: string, includeMinutes = false): string {
  const match = value.match(/T(\d{2}):(\d{2})/)
  if (!match) return value
  const localClock = new Date(Date.UTC(2020, 0, 1, Number(match[1]), Number(match[2])))
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    ...(includeMinutes ? { minute: '2-digit' } : {}),
    timeZone: 'UTC',
  }).format(localClock)
}

export function formatTimestamp(value: string, timezone: string): string | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(date)
  } catch {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
  }
}

export function formatAge(ageMs: number): string {
  const minutes = Math.floor(ageMs / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return `${hours} hr${hours === 1 ? '' : 's'} ago`
}

export function todayLabel(timezone?: string): string {
  try {
    return new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: timezone }).format(new Date()).toUpperCase()
  } catch {
    return new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  }
}
