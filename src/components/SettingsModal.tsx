import { useEffect, useRef } from 'react'
import { MapPin, ShieldCheck, X } from 'lucide-react'
import type { LocationResult } from '../services/airQuality'
import {
  activityOptions,
  isLifestyle,
  isTransportPreference,
  lifestyleOptions,
  priorityOptions,
  transportOptions,
  type DailyActivity,
  type Household,
  type Priority,
} from '../services/preferences'

export default function SettingsModal({ household, onChange, onClose, onReset, onChangeLocation, location, onboarding }: {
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
