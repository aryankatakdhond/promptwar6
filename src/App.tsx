import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  Activity,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Cloud,
  CloudSun,
  Footprints,
  Heart,
  Home,
  Leaf,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  TrainFront,
  Wind,
  X,
} from 'lucide-react'
import AppErrorBoundary from './components/AppErrorBoundary'
import PageHeading from './components/PageHeading'
import type { ChatMessage } from './pages/AssistantPage'
import {
  fetchAirQuality,
  searchLocations,
  type AirQualityData,
  type LocationResult,
  interpretAqi,
} from './services/airQuality'
import { getAssistantReply } from './services/assistant'
import { buildRecommendations, type Recommendation } from './services/recommendations'
import { readTripRecords, type TripRecord } from './services/trips'
import './App.css'

const AssistantPage = lazy(() => import('./pages/AssistantPage'))
const ImpactPage = lazy(() => import('./pages/ImpactPage'))

type PageId = 'landing' | 'overview' | 'plan' | 'outdoor' | 'transport' | 'indoor' | 'impact' | 'assistant'
const activityOptions = [
  { id: 'commute', label: 'Daily commute' },
  { id: 'school-pickup', label: 'School pickup or drop-off' },
  { id: 'outdoor-exercise', label: 'Outdoor exercise' },
  { id: 'local-errands', label: 'Local errands' },
] as const
const transportOptions = [
  { id: 'public-transit', label: 'Public transport' },
  { id: 'walk-cycle', label: 'Walking or cycling' },
  { id: 'carpool', label: 'Carpooling' },
  { id: 'combine-errands', label: 'Combining errands' },
  { id: 'flexible', label: 'No single preference' },
] as const
const priorityOptions = [
  { id: 'health', label: 'Health and comfort' },
  { id: 'emissions', label: 'Lower-emission routines' },
  { id: 'flexibility', label: 'Flexible timing' },
] as const
const lifestyleOptions = [
  { id: 'mostly-indoors', label: 'Mostly indoors' },
  { id: 'mixed', label: 'A mix of indoor and outdoor time' },
  { id: 'mostly-outdoors', label: 'Mostly outdoors' },
] as const
type DailyActivity = typeof activityOptions[number]['id']
type TransportPreference = typeof transportOptions[number]['id']
type Priority = typeof priorityOptions[number]['id']
type Lifestyle = typeof lifestyleOptions[number]['id']
type Household = {
  size: number
  children: boolean
  olderAdults: boolean
  sensitive: boolean
  lifestyle: Lifestyle
  activities: DailyActivity[]
  preferredTransport: TransportPreference
  priorities: Priority[]
}
const defaultHousehold: Household = {
  size: 1,
  children: false,
  olderAdults: false,
  sensitive: false,
  lifestyle: 'mixed',
  activities: ['commute'],
  preferredTransport: 'flexible',
  priorities: ['health', 'flexibility'],
}

const initialLocation: LocationResult = {
  id: 1,
  name: 'New Delhi',
  country: 'India',
  admin1: 'Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  timezone: 'Asia/Kolkata',
}

const navItems: { id: PageId; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'plan', label: "Today's plan", icon: Sparkles },
  { id: 'outdoor', label: 'Outdoor planner', icon: Sun },
  { id: 'transport', label: 'Transport planner', icon: TrainFront },
  { id: 'indoor', label: 'Indoor air', icon: Wind },
  { id: 'impact', label: 'My impact', icon: Leaf },
  { id: 'assistant', label: 'Ask BreatheWise', icon: MessageCircle },
]

const starterMessages: ChatMessage[] = [
  {
    role: 'assistant',
    text: 'Hi, I’m your BreatheWise guide. Ask me about today’s air, planning an activity, or simple ways to make your home more comfortable.',
    mode: 'guide',
  },
]
const recommendationIcons = { sun: Sun, train: TrainFront, home: Home } as const

function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function normalizeHousehold(value: unknown): Household {
  if (typeof value !== 'object' || value === null) return defaultHousehold
  const saved = value as Record<string, unknown>
  return {
    size: typeof saved.size === 'number' && Number.isInteger(saved.size) && saved.size >= 1 && saved.size <= 12
      ? saved.size
      : defaultHousehold.size,
    children: typeof saved.children === 'boolean' ? saved.children : defaultHousehold.children,
    olderAdults: typeof saved.olderAdults === 'boolean' ? saved.olderAdults : defaultHousehold.olderAdults,
    sensitive: typeof saved.sensitive === 'boolean' ? saved.sensitive : defaultHousehold.sensitive,
    lifestyle: isLifestyle(saved.lifestyle)
      ? saved.lifestyle
      : defaultHousehold.lifestyle,
    activities: Array.isArray(saved.activities)
      ? saved.activities.filter((item): item is DailyActivity => activityOptions.some(({ id }) => id === item))
      : defaultHousehold.activities,
    preferredTransport: isTransportPreference(saved.preferredTransport)
      ? saved.preferredTransport
      : defaultHousehold.preferredTransport,
    priorities: Array.isArray(saved.priorities)
      ? saved.priorities.filter((item): item is Priority => priorityOptions.some(({ id }) => id === item))
      : defaultHousehold.priorities,
  }
}

function isTransportPreference(value: unknown): value is TransportPreference {
  return transportOptions.some(({ id }) => id === value)
}

function isLifestyle(value: unknown): value is Lifestyle {
  return lifestyleOptions.some(({ id }) => id === value)
}

function categoryColor(category: string) {
  if (category === 'Good') return 'good'
  if (category === 'Moderate') return 'moderate'
  if (category === 'Unhealthy for sensitive groups') return 'sensitive'
  if (category === 'Unhealthy') return 'unhealthy'
  return 'hazardous'
}

function aqiRingStyle(value: number, category: string): CSSProperties {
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

function App() {
  const [page, setPage] = useState<PageId>('landing')
  const [location, setLocation] = useState<LocationResult>(() => readStored('bw-location', initialLocation))
  const [air, setAir] = useState<AirQualityData | null>(null)
  const [airError, setAirError] = useState('')
  const [loadingAir, setLoadingAir] = useState(true)
  const [freshnessNow, setFreshnessNow] = useState(() => Date.now())
  const [query, setQuery] = useState('')
  const [locationResults, setLocationResults] = useState<LocationResult[]>([])
  const [searchError, setSearchError] = useState('')
  const [searching, setSearching] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [household, setHousehold] = useState<Household>(() => normalizeHousehold(readStored('bw-household', null)))
  const [completed, setCompleted] = useState<string[]>(() => readStored('bw-completed', []))
  const [trips, setTrips] = useState<TripRecord[]>(() => readTripRecords(readStored('bw-trip-records', [])))
  const [legacyTripCount] = useState(() => {
    const saved = readStored<unknown>('bw-legacy-trip-count', null)
    if (typeof saved === 'number' && Number.isInteger(saved) && saved > 0) return saved
    const previous = readStored<unknown>('bw-trips', 0)
    return typeof previous === 'number' && Number.isInteger(previous) && previous > 0 ? previous : 0
  })
  const [selectedActivity, setSelectedActivity] = useState('Walk')
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages)
  const requestSequence = useRef(0)
  const [question, setQuestion] = useState('')
  const [sending, setSending] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [onboardingMode, setOnboardingMode] = useState(false)
  const [onboardingComplete, setOnboardingComplete] = useState(() => readStored('bw-onboarding-complete', false))
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const closeSettings = useCallback(() => {
    setSettingsOpen(false)
    if (onboardingMode) setOnboardingComplete(true)
    setOnboardingMode(false)
  }, [onboardingMode])
  const openPreferences = () => {
    setOnboardingMode(!onboardingComplete)
    setSettingsOpen(true)
  }
  const changeLocationFromSettings = () => {
    closeSettings()
    setShowSearch(true)
    setLocationResults([])
    setSearchError('')
    setQuery('')
    setSearching(false)
  }
  const startApp = (destination: PageId = 'overview') => {
    setPage(destination)
    if (!onboardingComplete) {
      setOnboardingMode(true)
      setSettingsOpen(true)
    }
  }

  const refreshAir = async (target: LocationResult = location, forceRefresh = false) => {
    const requestId = ++requestSequence.current
    try {
      const freshData = await fetchAirQuality(target, forceRefresh)
      if (requestId !== requestSequence.current) return
      setAir(freshData)
    } catch (error) {
      if (requestId !== requestSequence.current) return
      setAir(null)
      setAirError(error instanceof Error ? error.message : 'Air-quality data could not be loaded.')
    } finally {
      if (requestId === requestSequence.current) setLoadingAir(false)
    }
  }

  useEffect(() => {
    // This effect keeps live provider data synchronized with the selected coordinates.
    // oxlint-disable-next-line react/set-state-in-effect
    void refreshAir()
  }, [location.latitude, location.longitude])

  useEffect(() => {
    const timer = window.setInterval(() => setFreshnessNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem('bw-location', JSON.stringify(location))
      window.localStorage.setItem('bw-household', JSON.stringify(household))
      window.localStorage.setItem('bw-completed', JSON.stringify(completed))
      window.localStorage.setItem('bw-trip-records', JSON.stringify(trips))
      if (legacyTripCount > 0) window.localStorage.setItem('bw-legacy-trip-count', JSON.stringify(legacyTripCount))
      window.localStorage.removeItem('bw-trips')
      window.localStorage.setItem('bw-onboarding-complete', JSON.stringify(onboardingComplete))
      window.localStorage.removeItem('bw-chat')
    } catch {
      // The app remains usable when browser storage is unavailable.
    }
  }, [location, household, completed, trips, legacyTripCount, onboardingComplete])

  useEffect(() => {
    const trimmed = query.trim()
    if (!showSearch || trimmed.length < 2) return
    let active = true
    const timer = window.setTimeout(async () => {
      try {
        const results = await searchLocations(trimmed)
        if (active) {
          setLocationResults(results)
          setSearchError('')
        }
      } catch {
        if (active) {
          setLocationResults([])
          setSearchError('Location search is temporarily unavailable. Check your connection and try again.')
        }
      } finally {
        if (active) setSearching(false)
      }
    }, 350)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [query, showSearch])

  const aqi = air?.current.us_aqi
  const aqiInfo = aqi === null || aqi === undefined ? null : interpretAqi(aqi)
  const completedCount = completed.length
  const recommendations = useMemo(() => buildRecommendations(aqi, household), [aqi, household])
  const title = page === 'landing' ? 'Welcome' : navItems.find((item) => item.id === page)?.label ?? 'Overview'

  const chooseLocation = (next: LocationResult) => {
    setLocation(next)
    setQuery('')
    setLocationResults([])
    setSearchError('')
    setSearching(false)
    setShowSearch(false)
    requestSequence.current += 1
    setAir(null)
    setAirError('')
    setLoadingAir(true)
    setMessages(starterMessages)
    setQuestion('')
    setPage('overview')
  }

  const toggleCompleted = (id: string) => {
    setCompleted((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id])
  }
  const addTrip = useCallback((trip: Omit<TripRecord, 'id'>) => {
    setTrips((current) => [{ ...trip, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` }, ...current])
  }, [])
  const removeTrip = useCallback((id: string) => setTrips((current) => current.filter((trip) => trip.id !== id)), [])

  const sendQuestion = async (questionText: string) => {
    const prompt = questionText.trim()
    if (!prompt || sending) return
    const nextMessages = [...messages, { role: 'user' as const, text: prompt }]
    setMessages(nextMessages)
    setQuestion('')
    setSending(true)
    try {
      const reply = await getAssistantReply(prompt, {
        location: location.name,
        aqi: air?.current.us_aqi ?? null,
        category: aqiInfo?.label ?? null,
        pm25: air?.current.pm2_5 ?? null,
        pm10: air?.current.pm10 ?? null,
        nitrogenDioxide: air?.current.nitrogen_dioxide ?? null,
        sulphurDioxide: air?.current.sulphur_dioxide ?? null,
        ozone: air?.current.ozone ?? null,
        carbonMonoxide: air?.current.carbon_monoxide ?? null,
        timestamp: air?.current.time ?? null,
        household: {
          children: household.children,
          olderAdults: household.olderAdults,
          sensitive: household.sensitive,
        },
        preferences: {
          lifestyle: household.lifestyle,
          activities: household.activities,
          preferredTransport: household.preferredTransport,
          priorities: household.priorities,
        },
      })
      setMessages([...nextMessages, { role: 'assistant', text: reply.text, mode: reply.mode }])
    } catch {
      setMessages([
        ...nextMessages,
        { role: 'assistant', text: 'I could not reach the assistant just now. Please try again in a moment.', mode: 'guide' },
      ])
    } finally {
      setSending(false)
    }
  }

  const submitQuestion = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void sendQuestion(question)
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" aria-label="BreatheWise home" onClick={(event) => { event.preventDefault(); setPage('landing') }}>
          <span className="brand-mark"><Wind size={19} strokeWidth={2.2} /></span>
          <span className="brand-name">breathewise<span>AI</span></span>
        </a>
        <div className="workspace-label">YOUR SPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {navItems.map(({ id, label, icon: Icon }) => (
            <button key={id} aria-label={label} aria-current={page === id ? 'page' : undefined} className={`nav-item ${page === id ? 'active' : ''}`} onClick={() => { startApp(id); setMobileNavOpen(false) }}>
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
              {id === 'assistant' && <span className="new-dot" aria-label="AI assistant" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><Heart size={16} /></div>
            <p>Small daily choices can make a meaningful difference.</p>
            <span>One breath at a time</span>
          </div>
          <button className="profile-button" onClick={openPreferences} aria-label="Open preferences">
            <span className="avatar">A</span>
            <span className="profile-copy"><strong>Your household</strong><small>Personal preferences</small></span>
            <ChevronDown size={16} />
          </button>
        </div>
      </aside>

      <main className="main-panel">
        <header className="topbar">
          <button className="mobile-menu icon-button" aria-label={mobileNavOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setMobileNavOpen((open) => !open)}>
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="breadcrumb">BreatheWise <ChevronRight size={14} /> <span>{title}</span></div>
          <div className="topbar-actions">
            <div className="location-wrap">
              <button className="location-button" onClick={() => { setShowSearch((open) => !open); setLocationResults([]); setSearchError(''); setQuery(''); setSearching(false) }} aria-expanded={showSearch}>
                <MapPin size={16} /><span>{location.name}</span><ChevronDown size={15} />
              </button>
              {showSearch && (
                <div className="location-popover">
                  <label htmlFor="location-search">Find a city</label>
                  <div className="search-field"><Search size={16} /><input id="location-search" autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setSearchError(''); setSearching(event.target.value.trim().length >= 2); if (event.target.value.trim().length < 2) setLocationResults([]) }} placeholder="Search city or town" /></div>
                  <div className="location-results" role="listbox" aria-label="City results">
                    {searching && <p className="search-hint">Searching locations…</p>}
                    {!searching && searchError && <p className="search-hint" role="alert">{searchError}</p>}
                    {!searching && !searchError && query.trim().length > 1 && locationResults.length === 0 && <p className="search-hint">No matching cities found.</p>}
                    {locationResults.map((result) => (
                      <button key={`${result.id}-${result.latitude}`} className="location-result" onClick={() => chooseLocation(result)}>
                        <MapPin size={15} /><span><strong>{result.name}</strong><small>{[result.admin1, result.country].filter(Boolean).join(', ')}</small></span>
                      </button>
                    ))}
                    {!query && <p className="search-hint">Search by city name. Location access is never required.</p>}
                  </div>
                </div>
              )}
            </div>
            <button className="icon-button refresh-button" aria-label="Refresh air-quality data" onClick={() => { setLoadingAir(true); setAirError(''); void refreshAir(location, true) }} disabled={loadingAir}>
              <RefreshCw size={17} className={loadingAir ? 'spin' : ''} />
            </button>
            <button className="settings-top-button" onClick={openPreferences} aria-label="Open settings"><span className="avatar">A</span></button>
          </div>
        </header>

        <div className="page-content">
          <AppErrorBoundary>
            <Suspense fallback={<div className="view-loading" role="status">Loading this view…</div>}>
          {page === 'landing' && <LandingPage location={location} aqi={aqi} aqiInfo={aqiInfo} onNavigate={startApp} onStart={startApp} onPersonalize={openPreferences} />}
          {page === 'overview' && (
            <OverviewPage
              location={location}
              air={air}
              freshnessNow={freshnessNow}
              aqi={aqi}
              aqiInfo={aqiInfo}
              error={airError}
              loading={loadingAir}
              recommendations={recommendations}
              completed={completed}
              completedCount={completedCount}
              onToggle={toggleCompleted}
              onRetry={() => { setLoadingAir(true); setAirError(''); void refreshAir(location, true) }}
              onNavigate={setPage}
            />
          )}
          {page === 'plan' && (
            <PlanPage recommendations={recommendations} completed={completed} onToggle={toggleCompleted} aqi={aqi} location={location} />
          )}
          {page === 'outdoor' && (
            <OutdoorPage air={air} selectedActivity={selectedActivity} onActivityChange={setSelectedActivity} />
          )}
          {page === 'transport' && <TransportPlannerPage aqi={aqi} location={location} preferences={household} onPreferenceChange={(preferredTransport) => setHousehold((current) => ({ ...current, preferredTransport }))} onNavigate={setPage} />}
          {page === 'indoor' && <IndoorPage aqi={aqi} />}
          {page === 'impact' && <ImpactPage trips={trips} legacyTripCount={legacyTripCount} onAddTrip={addTrip} onRemoveTrip={removeTrip} completedCount={completedCount} />}
          {page === 'assistant' && (
            <AssistantPage messages={messages} question={question} onQuestionChange={setQuestion} onSubmit={submitQuestion} onAsk={(prompt) => void sendQuestion(prompt)} sending={sending} location={location} />
          )}
            </Suspense>
          </AppErrorBoundary>
        </div>
        <footer className="app-footer">
          <span><span className="footer-dot" /> Data by Open-Meteo · Model-based forecast, not a CPCB station reading</span>
          <button onClick={openPreferences}>Data & privacy <ArrowRight size={13} /></button>
        </footer>
      </main>
      {settingsOpen && <SettingsModal household={household} onChange={setHousehold} onClose={closeSettings} onReset={() => setHousehold(defaultHousehold)} onChangeLocation={changeLocationFromSettings} location={location} onboarding={onboardingMode} />}
    </div>
  )
}

function LandingPage({ location, aqi, aqiInfo, onNavigate, onStart, onPersonalize }: {
  location: LocationResult
  aqi: number | null | undefined
  aqiInfo: ReturnType<typeof interpretAqi> | null
  onNavigate: (page: PageId) => void
  onStart: (destination?: PageId) => void
  onPersonalize: () => void
}) {
  return (
    <div className="landing-page">
      <section className="landing-hero">
        <div className="landing-copy">
          <span className="landing-kicker"><span /> AIR, UNDERSTOOD</span>
          <h1>Every breath matters.<br /><span>Make smarter choices.</span></h1>
          <p>Understand the air around you, care for your home, and find a more thoughtful rhythm for everyday life.</p>
          <div className="landing-actions">
            <button className="landing-primary" onClick={() => onStart('overview')}>Check my air <ArrowRight size={16} /></button>
            <button className="landing-secondary" onClick={() => onStart('plan')}>Explore my daily plan</button>
          </div>
          <div className="landing-trust"><ShieldCheck size={15} /><span>Clear sources. Practical guidance. No made-up readings.</span></div>
        </div>
        <div className="landing-preview">
          <div className="preview-orbit orbit-one" /><div className="preview-orbit orbit-two" />
          <div className="preview-card">
            <div className="preview-top"><span className="preview-mini-brand"><Wind size={14} /> breathewise</span><span className="preview-live"><i /> LIVE MODEL</span></div>
            <div className="preview-location"><MapPin size={13} /> {location.name}{location.country ? `, ${location.country}` : ''}</div>
            <div className="preview-reading"><div className={`preview-score ${aqiInfo ? categoryColor(aqiInfo.label) : ''}`}><strong>{aqi === null || aqi === undefined ? '—' : Math.round(aqi)}</strong><small>US AQI</small></div><div><span className="eyebrow">AIR QUALITY</span><strong className="preview-category">{aqiInfo?.label ?? 'Not available'}</strong><small>{aqiInfo?.headline ?? 'Choose a location to view a forecast.'}</small></div></div>
            <div className="preview-divider" />
            <div className="preview-recommendation"><span><Sparkles size={14} /></span><div><small>A THOUGHTFUL NEXT STEP</small><strong>{aqi !== null && aqi !== undefined && aqi > 100 ? 'Consider a gentler outdoor routine' : 'Check the hour before heading out'}</strong></div><ChevronRight size={14} /></div>
            <div className="preview-source"><Clock3 size={12} /> Model forecast · Open-Meteo</div>
          </div>
          <span className="landing-leaf leaf-a"><Leaf size={31} /></span><span className="landing-leaf leaf-b"><Leaf size={19} /></span>
        </div>
      </section>
      <div className="landing-proof"><span><strong>01</strong> See the air clearly</span><span><strong>02</strong> Make your day yours</span><span><strong>03</strong> Take small, steady steps</span></div>
      <section className="landing-features">
        <div className="landing-section-title"><div><span className="eyebrow">A LITTLE MORE CLARITY, EVERY DAY</span><h2>Air guidance that fits real life.</h2></div><button className="text-button" onClick={onPersonalize}>Personalize your guide <ArrowRight size={14} /></button></div>
        <div className="landing-feature-grid">
          <button className="landing-feature" onClick={() => onNavigate('outdoor')}><span className="feature-mark warm"><Sun size={18} /></span><strong>Plan for better windows</strong><p>Compare the next forecast hours for a walk, workout or school pickup.</p><span className="feature-link">Outdoor planner <ArrowRight size={13} /></span></button>
          <button className="landing-feature" onClick={() => onNavigate('indoor')}><span className="feature-mark green"><Home size={18} /></span><strong>Make home feel fresher</strong><p>Simple ventilation, cooking and filtration habits for everyday spaces.</p><span className="feature-link">Indoor air guide <ArrowRight size={13} /></span></button>
          <button className="landing-feature" onClick={() => onNavigate('impact')}><span className="feature-mark blue"><Leaf size={18} /></span><strong>Choose lower-emission routines</strong><p>Explore practical trip alternatives and keep track of the actions you take.</p><span className="feature-link">My impact <ArrowRight size={13} /></span></button>
          <button className="landing-feature" onClick={() => onNavigate('transport')}><span className="feature-mark warm"><TrainFront size={18} /></span><strong>Plan a thoughtful journey</strong><p>Compare transit, carpooling, walking, cycling and combined errands.</p><span className="feature-link">Transport planner <ArrowRight size={13} /></span></button>
        </div>
      </section>
      <div className="landing-note"><ShieldCheck size={16} /><p>BreatheWise uses model-based forecasts, not CPCB station readings. Guidance is general information, never a promise of safety or medical advice.</p></div>
    </div>
  )
}

function OverviewPage(props: {
  location: LocationResult
  air: AirQualityData | null
  freshnessNow: number
  aqi: number | null | undefined
  aqiInfo: ReturnType<typeof interpretAqi> | null
  error: string
  loading: boolean
  recommendations: Recommendation[]
  completed: string[]
  completedCount: number
  onToggle: (id: string) => void
  onRetry: () => void
  onNavigate: (page: PageId) => void
}) {
  const { location, air, freshnessNow, aqi, aqiInfo, error, loading, recommendations, completed, completedCount, onToggle, onRetry, onNavigate } = props
  const readingTime = air?.current.time ? formatHour(air.current.time, air.timezone, true) : null
  const fetchedAt = air?.retrievedAt ? formatTimestamp(air.retrievedAt, air.timezone) : null
  const dataAge = air?.retrievedAt ? freshnessNow - Date.parse(air.retrievedAt) : Number.NaN
  const freshness = Number.isFinite(dataAge)
    ? `${dataAge <= 5 * 60 * 1000 ? 'Fresh' : 'Stale'} · ${formatAge(Math.max(0, dataAge))}`
    : 'Freshness unavailable'
  return (
    <>
      <PageHeading eyebrow={todayLabel(air?.timezone)} title="Breathe a little easier." description="A clearer picture of the air around you, and a few thoughtful ways to make today work better." action={<button className="outline-button" onClick={onRetry}><RefreshCw size={15} /> Refresh data</button>} />
      {error && <div className="error-banner" role="alert"><Cloud size={18} /><div><strong>Live readings are unavailable</strong><p>{error} No sample values are being shown.</p></div><button onClick={onRetry}>Try again</button></div>}
      <section className="overview-grid" aria-label="Air quality overview">
        <div className="air-card">
          <div className="air-card-top"><div><span className="section-kicker">AIR QUALITY RIGHT NOW</span><div className="city-line"><MapPin size={15} />{location.name}{location.country ? `, ${location.country}` : ''}</div></div><span className="live-tag"><span /> MODEL FORECAST</span></div>
          {loading && !air ? <div className="loading-reading"><span className="skeleton circle" /><span className="skeleton line" /><span className="skeleton line short" /></div> : air && aqiInfo ? (
            <div className="air-reading-row">
              <div className={`aqi-ring ${categoryColor(aqiInfo.label)}`} style={aqiRingStyle(aqi ?? 0, aqiInfo.label)}><div><strong>{Math.round(aqi ?? 0)}</strong><span>US AQI</span></div></div>
              <div className="reading-copy"><span className={`status-pill ${categoryColor(aqiInfo.label)}`}><span />{aqiInfo.label}</span><h2>{aqiInfo.headline}</h2><p>{aqiInfo.description}</p></div>
            </div>
          ) : !error ? <div className="reading-empty"><CloudSun size={28} /><p>AQI is not available for this location right now.</p></div> : null}
          <div className="air-card-bottom">
            <span><Clock3 size={14} /> {readingTime ? `Forecast for ${readingTime} local time` : 'Forecast timestamp unavailable'}</span>
            <span className={`data-freshness ${freshness.startsWith('Stale') ? 'stale' : ''}`} aria-label={`Data freshness: ${freshness}`}>{fetchedAt ? `Fetched ${fetchedAt} · ${freshness}` : freshness} · Open-Meteo</span>
          </div>
        </div>
        <div className="daily-insight-card">
          <div className="insight-top"><span className="insight-icon"><Sparkles size={17} /></span><span className="section-kicker">A SMALL NOTE FOR TODAY</span></div>
          <h3>{aqi !== null && aqi !== undefined && aqi > 100 ? 'Give your lungs a gentler day.' : 'Let the hour guide your plans.'}</h3>
          <p>{aqi !== null && aqi !== undefined && aqi > 100 ? 'The forecast suggests taking it easy outdoors. An indoor movement break can still be a good way to reset.' : 'Air quality can shift during the day. Check the hourly view before planning a longer outdoor activity.'}</p>
          <button className="text-button" onClick={() => onNavigate('plan')}>See your daily plan <ArrowRight size={15} /></button>
          <div className="insight-decoration"><Leaf size={74} strokeWidth={0.8} /></div>
        </div>
      </section>

      <section className="section-block">
        <div className="section-heading"><div><span className="eyebrow">WHAT'S IN THE AIR</span><h2>Pollutant snapshot</h2></div><span className="section-caption">Concentrations · μg/m³</span></div>
        <div className="pollutant-grid">
          <PollutantCard label="PM2.5" name="Fine particles" value={air?.current.pm2_5} tone="violet" trend="Small enough to reach deep into the lungs." />
          <PollutantCard label="PM10" name="Coarse particles" value={air?.current.pm10} tone="amber" trend="Dust, pollen and other larger particles." />
          <PollutantCard label="NO₂" name="Nitrogen dioxide" value={air?.current.nitrogen_dioxide} tone="blue" trend="Often linked to traffic and combustion." />
          <PollutantCard label="SO₂" name="Sulphur dioxide" value={air?.current.sulphur_dioxide} tone="amber" trend="Produced by some fuel-burning processes." />
          <PollutantCard label="O₃" name="Ground-level ozone" value={air?.current.ozone} tone="green" trend="Can build up on sunny, warm days." />
          <PollutantCard label="CO" name="Carbon monoxide" value={air?.current.carbon_monoxide} tone="blue" trend="A gas produced by incomplete combustion." />
        </div>
      </section>

      <section className="section-block lower-grid">
        <div className="panel trend-panel">
          <div className="section-heading compact"><div><span className="eyebrow">NEXT HOURS</span><h2>Air through your day</h2></div><span className="mini-source"><span /> Forecast</span></div>
          {air?.hourly.length ? <AirChart data={air.hourly.slice(0, 12)} timezone={air.timezone} /> : <div className="chart-empty">{loading ? 'Loading forecast…' : 'Hourly forecast is not available for this location.'}</div>}
          <div className="chart-footnote"><span><span className="legend-dot" /> US AQI</span><span>Hourly model estimates · not a measurement station</span></div>
        </div>
        <div className="panel plan-preview">
          <div className="section-heading compact"><div><span className="eyebrow">A FEW THOUGHTFUL STEPS</span><h2>Today, made personal</h2></div><span className="progress-count">{completedCount}/{recommendations.length}</span></div>
          <div className="progress-track"><span style={{ width: `${Math.min(100, (completedCount / recommendations.length) * 100)}%` }} /></div>
          <div className="mini-recommendations">
            {recommendations.map((item) => (
              <button className={`mini-recommendation ${completed.includes(item.id) ? 'is-done' : ''}`} key={item.id} onClick={() => onToggle(item.id)}>
                <span className="mini-check">{completed.includes(item.id) && <Check size={13} />}</span>
                <span><small>{item.time}</small><strong>{item.title}</strong></span><ChevronRight size={15} />
              </button>
            ))}
          </div>
          <button className="text-button plan-link" onClick={() => onNavigate('plan')}>Open your full plan <ArrowRight size={15} /></button>
        </div>
      </section>
      <div className="reassurance"><ShieldCheck size={16} /><span>Air-quality guidance is general information, not medical advice. Follow local health advisories.</span><button aria-label="Learn about data limitations" onClick={() => onNavigate('indoor')}><CircleHelp size={15} /></button></div>
    </>
  )
}

function PollutantCard({ label, name, value, tone, trend }: { label: string; name: string; value: number | null | undefined; tone: string; trend: string }) {
  return <article className="pollutant-card"><div className={`pollutant-symbol ${tone}`}>{label}</div><div className="pollutant-value">{value === null || value === undefined ? '—' : value.toFixed(1)}<small>μg/m³</small></div><strong>{name}</strong><p>{trend}</p></article>
}

function AirChart({ data, timezone }: { data: AirQualityData['hourly']; timezone: string }) {
  const width = 660
  const height = 180
  const padding = { top: 16, right: 12, bottom: 30, left: 12 }
  const values = data.map((item) => item.us_aqi).filter((value): value is number => value !== null)
  if (!values.length) return <div className="chart-empty">AQI forecast not available for these hours.</div>
  const max = Math.max(100, ...values)
  const points = data.map((item, index) => {
    const x = padding.left + index * ((width - padding.left - padding.right) / Math.max(data.length - 1, 1))
    const y = item.us_aqi === null ? height / 2 : height - padding.bottom - (item.us_aqi / max) * (height - padding.top - padding.bottom)
    return { x, y, item }
  })
  const path = points.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ')
  const area = `${path} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z`
  return (
    <div className="chart-wrap">
      <div className="chart-summary" aria-live="polite">The forecast ranges from {Math.min(...values)} to {Math.max(...values)} US AQI over the next {data.length} hours.</div>
      <svg className="aqi-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Hourly air quality forecast from ${Math.min(...values)} to ${Math.max(...values)} US AQI`}>
        {[0, 1, 2].map((line) => <line key={line} x1={padding.left} x2={width - padding.right} y1={28 + line * 48} y2={28 + line * 48} className="chart-gridline" />)}
        <path d={area} className="chart-area" />
        <path d={path} className="chart-line" />
        {points.map(({ x, y, item }, index) => <circle key={item.time} cx={x} cy={y} r={index === 0 ? 4 : 3} className="chart-point"><title>{`${formatHour(item.time, timezone)}: ${item.us_aqi ?? 'No'} US AQI`}</title></circle>)}
        {points.filter((_, index) => index % 3 === 0 || index === points.length - 1).map(({ x, item }) => <text key={`label-${item.time}`} x={x} y={height - 7} className="chart-label" textAnchor="middle">{formatHour(item.time, timezone)}</text>)}
      </svg>
    </div>
  )
}

function PlanPage({ recommendations, completed, onToggle, aqi, location }: { recommendations: Recommendation[]; completed: string[]; onToggle: (id: string) => void; aqi: number | null | undefined; location: LocationResult }) {
  return (
    <>
      <PageHeading eyebrow="YOUR PERSONAL DAILY PLAN" title="A kinder rhythm for today." description={`A few practical ideas shaped by ${location.name}'s available air-quality forecast and your household preferences.`} />
      <div className="plan-summary-banner"><span className="banner-icon"><Sparkles size={20} /></span><div><strong>{aqi !== null && aqi !== undefined ? `Today's US AQI forecast: ${Math.round(aqi)}` : 'Air-quality reading unavailable'}</strong><p>{aqi !== null && aqi !== undefined ? 'Recommendations are based on a model forecast, not a local monitoring-station observation.' : 'These are general, low-regret habits until current readings are available.'}</p></div><span className="summary-progress">{completed.length} of {recommendations.length} done</span></div>
      <div className="recommendation-list">
        {recommendations.map(({ id, time, title, description, why, benefit, assumptions, limitation, icon, kind }) => {
          const Icon = recommendationIcons[icon]
          return (
            <article className={`recommendation-card ${completed.includes(id) ? 'completed-card' : ''}`} key={id}>
              <div className={`recommendation-icon ${kind}`}><Icon size={19} /></div>
              <div className="recommendation-content"><span className="eyebrow">{time}</span><h2>{title}</h2><p>{description}</p><div className="why-box"><div><strong>Why this may help</strong><span>{why}</span></div><div><strong>Potential benefit</strong><span>{benefit}</span></div><div><strong>Assumptions</strong><span>{assumptions}</span></div></div><span className="limitation"><CircleHelp size={13} /> {limitation}</span></div>
              <button className={`complete-button ${completed.includes(id) ? 'done' : ''}`} onClick={() => onToggle(id)}>{completed.includes(id) ? <><CheckCircle2 size={16} /> Done</> : <><Check size={16} /> Mark done</>}</button>
            </article>
          )
        })}
      </div>
      <div className="disclaimer-strip"><ShieldCheck size={17} /><p>These suggestions do not guarantee protection from air pollution. If someone in your household has a health condition, follow advice from their clinician and local public-health authorities.</p></div>
    </>
  )
}

function OutdoorPage({ air, selectedActivity, onActivityChange }: { air: AirQualityData | null; selectedActivity: string; onActivityChange: (activity: string) => void }) {
  const activities = [{ name: 'Walk', icon: Footprints }, { name: 'Run', icon: Activity }, { name: 'Cycle', icon: Bike }, { name: 'Kids play', icon: Heart }, { name: 'Commute', icon: TrainFront }]
  const windows = air?.hourly.slice(0, 12).map((entry) => ({ ...entry, info: entry.us_aqi === null ? null : interpretAqi(entry.us_aqi) })) ?? []
  const best = windows.filter((entry) => entry.us_aqi !== null).sort((a, b) => (a.us_aqi ?? 999) - (b.us_aqi ?? 999)).slice(0, 3)
  return (
    <>
      <PageHeading eyebrow="OUTDOOR ACTIVITY PLANNER" title="Find a gentler window." description="Compare the next few forecast hours before you plan time outside. Better conditions are relative, not a safety guarantee." />
      <section className="planner-panel panel">
        <div className="section-heading"><div><span className="eyebrow">WHAT ARE YOU PLANNING?</span><h2>Choose an activity</h2></div><span className="planner-location"><MapPin size={14} /> {air?.locationName ?? 'Selected location'}</span></div>
        <div className="activity-options" role="group" aria-label="Select outdoor activity">
          {activities.map(({ name, icon: Icon }) => <button key={name} onClick={() => onActivityChange(name)} className={`activity-option ${selectedActivity === name ? 'selected' : ''}`} aria-pressed={selectedActivity === name}><Icon size={18} /><span>{name}</span></button>)}
        </div>
        <div className="planner-result">
          <div className="planner-result-copy"><span className="eyebrow">COMPARATIVELY LOWER FORECAST</span><h3>{best.length && (best[0].us_aqi ?? 0) <= 100 ? `A little easier around ${formatHour(best[0].time, air?.timezone ?? 'UTC')}` : 'No clearly low-pollution window found'}</h3><p>{best.length ? `Among the available forecast hours, these are the comparatively lower readings for a ${selectedActivity.toLowerCase()}. Check conditions again before heading out.` : 'Hourly readings are not available. Try again when a forecast is available.'}</p></div>
          <div className="planner-score"><span>LOWEST AVAILABLE</span><strong>{best[0]?.us_aqi ?? '—'}</strong><small>US AQI · forecast</small></div>
        </div>
        {windows.length ? <div className="time-window-grid">{windows.slice(0, 8).map((entry) => <div key={entry.time} className={`time-window ${entry.info ? categoryColor(entry.info.label) : ''}`}><span>{formatHour(entry.time, air?.timezone ?? 'UTC')}</span><strong>{entry.us_aqi ?? '—'}</strong><small>{entry.info?.label ?? 'No reading'}</small></div>)}</div> : <div className="chart-empty">The forecast is unavailable. Check your connection or refresh the dashboard.</div>}
        <div className="indoor-alternative"><span><Home size={17} /></span><div><strong>Plan B: move your activity indoors</strong><p>Try stretching, a home workout, or a walk in a well-ventilated indoor space if outside conditions are elevated.</p></div></div>
      </section>
      <p className="data-note"><ShieldCheck size={15} /> Forecast guidance compares available hours only. It cannot determine whether outdoor activity is safe for an individual.</p>
    </>
  )
}

function TransportPlannerPage({ aqi, location, preferences, onPreferenceChange, onNavigate }: {
  aqi: number | null | undefined
  location: LocationResult
  preferences: Household
  onPreferenceChange: (preference: TransportPreference) => void
  onNavigate: (page: PageId) => void
}) {
  const options: { id: Exclude<TransportPreference, 'flexible'>; title: string; description: string; icon: typeof TrainFront }[] = [
    { id: 'public-transit', title: 'Public transport', description: 'Consider a bus, train or other shared service when the route and schedule work for you.', icon: TrainFront },
    { id: 'walk-cycle', title: 'Walk or cycle', description: 'For a suitable short route, compare the forecast, weather, accessibility and traffic conditions first.', icon: Bike },
    { id: 'carpool', title: 'Share a ride', description: 'A shared ride can reduce the number of separate vehicle journeys when it is safe and practical.', icon: Activity },
    { id: 'combine-errands', title: 'Combine errands', description: 'Group nearby stops into one outing when timing and accessibility allow.', icon: MapPin },
  ]
  const elevated = aqi !== null && aqi !== undefined && aqi > 100
  return (
    <>
      <PageHeading
        eyebrow="SUSTAINABLE TRANSPORT PLANNER"
        title="Make the journey work for you."
        description={`Compare practical travel options around ${location.name} without assuming every route, body or local service is the same.`}
        action={<button className="primary-button" onClick={() => onNavigate('impact')}><Plus size={16} /> Log a trip</button>}
      />
      <section className="transport-context panel" aria-label="Transport planning context">
        <div><span className="eyebrow">YOUR CURRENT FORECAST</span><strong>{aqi === null || aqi === undefined ? 'AQI unavailable' : `${Math.round(aqi)} US AQI`}</strong><p>{elevated ? 'The available outdoor forecast is elevated. Avoid strenuous activity outside when advised, and follow local health guidance.' : 'Check the hourly outdoor forecast before choosing a walking or cycling route.'}</p></div>
        <label className="transport-preference"><span className="eyebrow">PREFERRED OPTION</span><select value={preferences.preferredTransport} onChange={(event) => { if (isTransportPreference(event.target.value)) onPreferenceChange(event.target.value) }} aria-label="Preferred transport option">{transportOptions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
      </section>
      <section className="transport-option-grid" aria-label="Travel options">
        {options.map(({ id, title, description, icon: Icon }) => (
          <article className={`transport-option-card ${preferences.preferredTransport === id ? 'preferred' : ''}`} key={id}>
            <span className="transport-option-icon"><Icon size={19} /></span>
            {preferences.preferredTransport === id && <span className="transport-preferred-tag">YOUR PREFERENCE</span>}
            <h2>{title}</h2>
            <p>{description}</p>
            {id === 'walk-cycle' && elevated && <p className="transport-caution">Consider a lower-exertion or indoor option while the forecast is elevated.</p>}
            <button className="text-button" onClick={() => onNavigate('impact')}>Track this choice <ArrowRight size={14} /></button>
          </article>
        ))}
      </section>
      <div className="methodology-card"><span className="methodology-icon"><ShieldCheck size={19} /></span><div><strong>Choose what is realistic and accessible</strong><p>Travel alternatives depend on local service, route, time, weather and personal needs. This guide does not calculate directions, transit timetables or route-specific exposure, estimate emissions saved, or promise that a trip will change local air quality.</p></div></div>
    </>
  )
}

const indoorTips = [
  { title: 'Ventilate when outdoor air is better', text: 'If you can, open windows briefly during a lower-pollution period. Keep them closed when nearby smoke or outdoor pollution is elevated.', tag: 'VENTILATION', icon: Wind },
  { title: 'Use kitchen extraction while cooking', text: 'Run an exhaust fan that vents outdoors during cooking, especially when frying or using a gas stove. Keep the filter clean.', tag: 'COOKING', icon: Home },
  { title: 'Consider a correctly sized HEPA purifier', text: 'A portable purifier with a true HEPA filter can reduce particles in a room. Match clean-air delivery rate to room size and replace filters as directed.', tag: 'FILTRATION', icon: Wind },
  { title: 'Reduce smoke and dust indoors', text: 'Avoid indoor smoking and incense, damp-dust surfaces, and vacuum with a well-sealed HEPA-filter model when available.', tag: 'EVERYDAY HABITS', icon: Leaf },
]

function IndoorPage({ aqi }: { aqi: number | null | undefined }) {
  return (
    <>
      <PageHeading eyebrow="A CALMER HOME" title="Make room for fresher air." description="Practical indoor habits can help reduce common sources and manage outdoor air coming indoors." />
      <div className={`indoor-status ${aqi !== null && aqi !== undefined && aqi > 100 ? 'caution' : ''}`}><span className="indoor-status-icon"><Wind size={20} /></span><div><strong>{aqi !== null && aqi !== undefined && aqi > 100 ? 'Outdoor pollution is elevated in the available forecast.' : 'Small indoor habits are worth keeping up.'}</strong><p>{aqi !== null && aqi !== undefined ? 'Forecasts do not measure the air inside your home.' : 'Outdoor readings are unavailable right now, so use general household guidance.'}</p></div><span className="status-source">OUTDOOR MODEL</span></div>
      <div className="indoor-tips-grid">{indoorTips.map(({ title, text, tag, icon: Icon }, index) => <article className="indoor-tip-card" key={title}><div className="indoor-tip-top"><span className="tip-illustration"><Icon size={20} /></span><span className="tip-number">0{index + 1}</span></div><span className="eyebrow">{tag}</span><h2>{title}</h2><p>{text}</p></article>)}</div>
      <div className="myth-card"><span className="myth-icon"><Leaf size={18} /></span><div><span className="eyebrow">A QUICK CLARIFICATION</span><strong>Houseplants are lovely, but they are not air purifiers.</strong><p>Typical indoor plants do not replace effective filtration, source control, or appropriate ventilation.</p></div></div>
      <div className="disclaimer-strip"><ShieldCheck size={17} /><p>Indoor conditions vary by building, ventilation and household activities. These tips are general information, not a substitute for professional advice.</p></div>
    </>
  )
}

function SettingsModal({ household, onChange, onClose, onReset, onChangeLocation, location, onboarding }: {
  household: Household
  onChange: (value: Household) => void
  onClose: () => void
  onReset: () => void
  onChangeLocation: () => void
  location: LocationResult
  onboarding: boolean
}) {
  const modalRef = useRef<HTMLElement>(null)
  const options: { key: 'children' | 'olderAdults' | 'sensitive'; title: string; desc: string }[] = [
    { key: 'children', title: 'Children in the household', desc: 'Consider age-appropriate outdoor activity guidance.' },
    { key: 'olderAdults', title: 'Older adults in the household', desc: 'Use a more cautious tone for elevated forecasts.' },
    { key: 'sensitive', title: 'Someone sensitive to air pollution', desc: 'For example, someone with asthma or another respiratory condition.' },
  ]
  const toggleActivity = (activity: DailyActivity, checked: boolean) => {
    const activities = checked
      ? [...household.activities, activity]
      : household.activities.filter((item) => item !== activity)
    onChange({ ...household, activities })
  }
  const togglePriority = (priority: Priority, checked: boolean) => {
    const priorities = checked
      ? [...household.priorities, priority]
      : household.priorities.filter((item) => item !== priority)
    onChange({ ...household, priorities })
  }
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const modal = modalRef.current
    const focusable = () => Array.from(modal?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])') ?? [])
    focusable()[0]?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault()
        items[items.length - 1].focus()
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault()
        items[0].focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus()
    }
  }, [onClose])
  return (
    <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={modalRef} className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" tabIndex={-1}>
        <div className="modal-heading"><div><span className="eyebrow">{onboarding ? 'GETTING STARTED' : 'YOUR SPACE'}</span><h2 id="settings-title">{onboarding ? 'Set up your guide' : 'Household preferences'}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close settings"><X size={18} /></button></div>
        <p className="modal-intro">{onboarding ? 'Personalization is optional. Skip now and change these choices later in settings.' : 'Optional details help shape general recommendations. You can edit or reset them at any time.'} Preferences are stored in this browser.</p>
        <div className="current-location"><MapPin size={16} /><span><small>SELECTED LOCATION</small><strong>{location.name}{location.country ? `, ${location.country}` : ''}</strong></span><button type="button" className="text-button" onClick={onChangeLocation}>Change location</button></div>
        <form className="preferences-form" onSubmit={(event) => { event.preventDefault(); onClose() }}>
          <label className="preference-field">People in household<input key={household.size} type="number" min="1" max="12" required defaultValue={household.size} onChange={(event) => { const size = Number(event.target.value); if (Number.isInteger(size) && size >= 1 && size <= 12) onChange({ ...household, size }) }} /></label>
          <label className="preference-field">Lifestyle<select value={household.lifestyle} onChange={(event) => { if (isLifestyle(event.target.value)) onChange({ ...household, lifestyle: event.target.value }) }}>{lifestyleOptions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
          <fieldset className="preference-fieldset">
            <legend>Household groups (optional)</legend>
            <div className="preference-list">{options.map(({ key, title, desc }) => <label className="preference-row" key={key}><span><strong>{title}</strong><small>{desc}</small></span><input type="checkbox" checked={household[key]} onChange={(event) => onChange({ ...household, [key]: event.target.checked })} /></label>)}</div>
          </fieldset>
          <fieldset className="preference-fieldset">
            <legend>Daily activities</legend>
            <div className="choice-grid">{activityOptions.map(({ id, label }) => <label className="choice-option" key={id}><input type="checkbox" checked={household.activities.includes(id)} onChange={(event) => toggleActivity(id, event.target.checked)} /><span>{label}</span></label>)}</div>
          </fieldset>
          <label className="preference-field">Preferred transport<select value={household.preferredTransport} onChange={(event) => { if (isTransportPreference(event.target.value)) onChange({ ...household, preferredTransport: event.target.value }) }}>{transportOptions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
          <fieldset className="preference-fieldset">
            <legend>What matters to you?</legend>
            <div className="choice-grid">{priorityOptions.map(({ id, label }) => <label className="choice-option" key={id}><input type="checkbox" checked={household.priorities.includes(id)} onChange={(event) => togglePriority(id, event.target.checked)} /><span>{label}</span></label>)}</div>
          </fieldset>
          <div className="privacy-note"><ShieldCheck size={16} /><span>Preferences stay in this browser. Household group flags and selected lifestyle, activity, travel and priority choices are sent only when you ask the assistant a question; household size and trip history are not sent.</span></div>
          <div className="preferences-actions"><button type="button" className="text-button" onClick={onReset}>Reset preferences</button><span />{onboarding && <button type="button" className="outline-button" onClick={onClose}>Skip for now</button>}<button type="submit" className="primary-button">{onboarding ? 'Save preferences' : 'Done'}</button></div>
        </form>
      </section>
    </div>
  )
}

function formatHour(value: string, _timezone: string, includeMinutes = false): string {
  const match = value.match(/T(\d{2}):(\d{2})/)
  if (!match) return value
  const localClock = new Date(Date.UTC(2020, 0, 1, Number(match[1]), Number(match[2])))
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    ...(includeMinutes ? { minute: '2-digit' } : {}),
    timeZone: 'UTC',
  }).format(localClock)
}

function formatTimestamp(value: string, timezone: string): string | null {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return null
  try {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(date)
  } catch {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
  }
}

function formatAge(ageMs: number): string {
  const minutes = Math.floor(ageMs / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.floor(minutes / 60)
  return `${hours} hr${hours === 1 ? '' : 's'} ago`
}

function todayLabel(timezone?: string): string {
  try {
    return new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', timeZone: timezone }).format(new Date()).toUpperCase()
  } catch {
    return new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  }
}

export default App
