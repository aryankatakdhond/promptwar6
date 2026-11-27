import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowDownRight, CheckCircle2, CircleHelp, Footprints, Leaf, Plus, TrainFront, X } from 'lucide-react'
import PageHeading from '../components/PageHeading'
import { datePeriods, isTripMode, isValidDate, localDateString, tripModeOptions, type TripMode, type TripRecord } from '../services/trips'

export default function ImpactPage({ trips, legacyTripCount, onAddTrip, onRemoveTrip, completedCount }: {
  trips: TripRecord[]
  legacyTripCount: number
  onAddTrip: (trip: Omit<TripRecord, 'id'>) => void
  onRemoveTrip: (id: string) => void
  completedCount: number
}) {
  const [loggingTrip, setLoggingTrip] = useState(false)
  const closeTripModal = useCallback(() => setLoggingTrip(false), [])
  const saveTrip = useCallback((trip: Omit<TripRecord, 'id'>) => {
    onAddTrip(trip)
    setLoggingTrip(false)
  }, [onAddTrip])
  const { today, weekStart, month } = datePeriods()
  const thisWeek = trips.filter((trip) => trip.date >= weekStart && trip.date <= today)
  const thisMonth = trips.filter((trip) => trip.date.startsWith(month) && trip.date <= today)
  const replacedTrips = trips.filter((trip) => trip.replacedCarTrip)
  const replacedDistance = replacedTrips.reduce((total, trip) => total + trip.distanceKm, 0)
  const totalTrips = trips.length + legacyTripCount
  const modeName = (mode: TripMode) => tripModeOptions.find((option) => option.id === mode)?.label ?? mode
  return (
    <>
      <PageHeading eyebrow="SMALL STEPS, REAL HABITS" title="Your choices, in view." description="Review the sustainable trips you choose to record, with weekly and monthly progress based on your dates." action={<button className="primary-button" onClick={() => setLoggingTrip(true)}><Plus size={16} /> Log a sustainable trip</button>} />
      <div className="impact-highlight"><div className="impact-art"><Leaf size={74} strokeWidth={1.1} /><span>YOUR TRAVEL LOG</span></div><div className="impact-main-stat"><span className="eyebrow">SUSTAINABLE TRIPS RECORDED</span><strong>{totalTrips}</strong><p>{legacyTripCount ? `${legacyTripCount} older trip${legacyTripCount === 1 ? '' : 's'} retained as count-only history.` : 'Every trip logged is a step toward a more intentional routine.'}</p></div><div className="impact-badges"><div><CheckCircle2 size={17} /><span><strong>{completedCount}</strong><small>plan actions completed</small></span></div><div><ArrowDownRight size={17} /><span><strong>{replacedTrips.length}</strong><small>car trips marked replaced</small></span></div></div></div>
      <div className="impact-cards">
        <article className="impact-card" aria-label="Trips this week"><span className="impact-card-icon green"><TrainFront size={18} /></span><span className="eyebrow">TRIPS THIS WEEK</span><strong>{thisWeek.length}</strong><p>{thisWeek.reduce((total, trip) => total + trip.distanceKm, 0).toFixed(1)} km logged since Monday.</p></article>
        <article className="impact-card" aria-label="Trips this month"><span className="impact-card-icon blue"><CheckCircle2 size={18} /></span><span className="eyebrow">TRIPS THIS MONTH</span><strong>{thisMonth.length}</strong><p>{thisMonth.reduce((total, trip) => total + trip.distanceKm, 0).toFixed(1)} km logged this month.</p></article>
        <article className="impact-card" aria-label="Vehicle trips replaced"><span className="impact-card-icon amber"><Footprints size={18} /></span><span className="eyebrow">VEHICLE TRIPS REPLACED</span><strong>{replacedTrips.length}</strong><p>{replacedDistance.toFixed(1)} km of replacement distance self-reported.</p></article>
      </div>
      <section className="trip-log panel" aria-labelledby="trip-log-title">
        <div className="section-heading compact"><div><span className="eyebrow">YOUR RECORDS</span><h2 id="trip-log-title">Recent sustainable trips</h2></div><span className="section-caption">Stored on this device</span></div>
        {trips.length ? <ul className="trip-record-list">{trips.slice(0, 8).map((trip) => (
          <li className="trip-record" key={trip.id}>
            <span className="trip-record-icon"><TrainFront size={16} /></span>
            <span className="trip-record-copy"><strong>{modeName(trip.mode)} · {trip.distanceKm.toFixed(1)} km</strong><small>{trip.date}{trip.replacedCarTrip ? ' · Replaced a private car trip' : ''}</small></span>
            <button className="trip-remove-button" onClick={() => onRemoveTrip(trip.id)} aria-label={`Remove ${modeName(trip.mode)} trip from ${trip.date}`}><X size={15} /></button>
          </li>
        ))}</ul> : <p className="trip-empty">No detailed trips yet. Add one to start your weekly and monthly log.</p>}
      </section>
      <div className="methodology-card"><span className="methodology-icon"><CircleHelp size={19} /></span><div><strong>Why no CO₂ number?</strong><p>Emission savings depend on distance, vehicle, occupancy, fuel and local electricity mix. Distance marked as replacing a car trip is self-reported; BreatheWise does not convert it to CO₂ without a documented, applicable emissions factor.</p></div><span className="verified-tag">TRANSPARENT BY DESIGN</span></div>
      {loggingTrip && <TripLogModal onClose={closeTripModal} onSave={saveTrip} />}
    </>
  )
}

function TripLogModal({ onClose, onSave }: {
  onClose: () => void
  onSave: (trip: Omit<TripRecord, 'id'>) => void
}) {
  const modalRef = useRef<HTMLElement>(null)
  const [today] = useState(() => localDateString(new Date()))
  const [mode, setMode] = useState<TripMode>('public-transit')
  const [date, setDate] = useState(today)
  const [distance, setDistance] = useState('')
  const [replacedCarTrip, setReplacedCarTrip] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const focusable = () => Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])') ?? [])
    focusable()[0]?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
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
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const distanceKm = Number(distance)
    if (!isValidDate(date) || date > today || !Number.isFinite(distanceKm) || distanceKm < 0.1 || distanceKm > 1000) {
      setError('Enter a valid date and a trip distance between 0.1 and 1,000 km.')
      return
    }
    onSave({ date, mode, distanceKm, replacedCarTrip })
  }
  return (
    <div className="modal-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={modalRef} className="settings-modal trip-modal" role="dialog" aria-modal="true" aria-labelledby="trip-modal-title" tabIndex={-1}>
        <div className="modal-heading"><div><span className="eyebrow">YOUR TRAVEL LOG</span><h2 id="trip-modal-title">Record a sustainable trip</h2></div><button className="icon-button" onClick={onClose} aria-label="Close trip form"><X size={18} /></button></div>
        <p className="modal-intro">Record the mode, date and distance. These details stay in this browser.</p>
        <form className="trip-form" onSubmit={submit}>
          <label>Travel option<select value={mode} onChange={(event) => { if (isTripMode(event.target.value)) setMode(event.target.value) }}>{tripModeOptions.map(({ id, label }) => <option value={id} key={id}>{label}</option>)}</select></label>
          <label>Date<input type="date" value={date} max={today} onChange={(event) => setDate(event.target.value)} required /></label>
          <label>Trip distance (km)<input type="number" min="0.1" max="1000" step="0.1" value={distance} onChange={(event) => setDistance(event.target.value)} placeholder="e.g. 4.5" required /></label>
          <label className="preference-row trip-replaced-option"><span><strong>This trip replaced a private car trip</strong><small>Only mark this if the trip would otherwise have been by car.</small></span><input type="checkbox" checked={replacedCarTrip} onChange={(event) => setReplacedCarTrip(event.target.checked)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="trip-form-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Save trip</button></div>
        </form>
      </section>
    </div>
  )
}
