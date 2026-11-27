import {
  ArrowRight,
  Check,
  ChevronRight,
  CircleHelp,
  Clock3,
  Cloud,
  CloudSun,
  Home,
  Leaf,
  MapPin,
  RefreshCw,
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
import type { PageId } from '../types/navigation'
import { aqiRingStyle, categoryColor } from '../utils/airQualityPresentation'
import { formatAge, formatHour, formatTimestamp, todayLabel } from '../utils/timeFormatting'

export function LandingPage({ location, aqi, aqiInfo, onNavigate, onStart, onPersonalize }: {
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

export function OverviewPage(props: {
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
