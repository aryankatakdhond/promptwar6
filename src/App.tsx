import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Heart,
  Home,
  Leaf,
  MapPin,
  Menu,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  TrainFront,
  Wind,
  X,
} from 'lucide-react'
import AppErrorBoundary from './components/AppErrorBoundary'
import SettingsModal from './components/SettingsModal'
import { LandingPage, OverviewPage } from './pages/DashboardPages'
import { IndoorPage, OutdoorPage, PlanPage, TransportPlannerPage } from './pages/PlanningPages'
import type { ChatMessage } from './pages/AssistantPage'
import {
  fetchAirQuality,
  searchLocations,
  type AirQualityData,
  type LocationResult,
  interpretAqi,
} from './services/airQuality'
import { getAssistantReply } from './services/assistant'
import { buildRecommendations } from './services/recommendations'
import {
  defaultHousehold,
  normalizeHousehold,
  type Household,
} from './services/preferences'
import { readTripRecords, type TripRecord } from './services/trips'
import type { PageId } from './types/navigation'
import './App.css'

const AssistantPage = lazy(() => import('./pages/AssistantPage'))
const ImpactPage = lazy(() => import('./pages/ImpactPage'))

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
function readStored<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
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

export default App
