import {
  Activity,
  ArrowRight,
  Bike,
  Check,
  CheckCircle2,
  CircleHelp,
  Footprints,
  Heart,
  Home,
  Leaf,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  TrainFront,
  Wind,
} from 'lucide-react'
import PageHeading from '../components/PageHeading'
import type { AirQualityData, LocationResult } from '../services/airQuality'
import { interpretAqi } from '../services/airQuality'
import type { Recommendation } from '../services/recommendations'
import { isTransportPreference, transportOptions, type Household, type TransportPreference } from '../services/preferences'
import type { PageId } from '../types/navigation'
import { categoryColor } from '../utils/airQualityPresentation'
import { formatHour } from '../utils/timeFormatting'

const recommendationIcons = { sun: Sun, train: TrainFront, home: Home } as const

export function PlanPage({ recommendations, completed, onToggle, aqi, location }: {
  recommendations: Recommendation[]
  completed: string[]
  onToggle: (id: string) => void
  aqi: number | null | undefined
  location: LocationResult
}) {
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

export function OutdoorPage({ air, selectedActivity, onActivityChange }: {
  air: AirQualityData | null
  selectedActivity: string
  onActivityChange: (activity: string) => void
}) {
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

export function TransportPlannerPage({ aqi, location, preferences, onPreferenceChange, onNavigate }: {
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

export function IndoorPage({ aqi }: { aqi: number | null | undefined }) {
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
