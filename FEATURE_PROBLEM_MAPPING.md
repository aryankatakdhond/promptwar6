# BreatheWise AI: Feature-to-Problem Mapping

| Screen or capability | Problem addressed | User-facing behavior | Evidence |
|---|---|---|---|
| Onboarding and preferences | Location and lifestyle personalization | Lets users select household groups, lifestyle, daily activities, transport preference and priorities; optional fields can be skipped or reset. | `src/App.tsx` |
| Location search | Location-specific pollution awareness | Searches Indian and international cities and uses the selected coordinates for the forecast. | `src/services/airQuality.ts` |
| Air-quality overview | Severe winter smog and urban pollution | Shows the available AQI, pollutant concentrations, source, forecast valid time, retrieval time and stale/fresh status without presenting it as an official station observation. | `src/App.tsx`, `src/services/airQuality.ts` |
| Daily action plan | Low-emission and health-aware routines | Groups recommendations into morning, afternoon and evening, with the reason, potential benefit, assumptions and limitations shown for each action. | `src/App.tsx` |
| Outdoor activity planner | Pollution-aware daily decisions | Compares available hourly forecasts for walking, running, cycling, children's play and commuting; offers an indoor alternative without promising safety. | `src/App.tsx` |
| Indoor air guide | Household exposure during pollution episodes | Covers ventilation timing, kitchen extraction, HEPA purifier sizing and maintenance, smoke and dust reduction. | `src/App.tsx` |
| Sustainable transport planner | Practical lower-emission alternatives | Compares public transport, carpooling, walking/cycling and combining errands, while noting route and accessibility limits. | `src/App.tsx` |
| Impact tracker | Explain and record direct user action | Records dated trips, mode, distance and self-reported car-trip replacement; summarizes weekly/monthly activity and avoids unsupported CO₂ totals. | `src/App.tsx` |
| Assistant | Understandable, preference-aware guidance | Uses current forecast context and, only when a user asks a question, selected household-group and lifestyle/activity/travel/priority preferences. Uses a disclosed rule-based fallback when AI is unavailable. | `src/pages/AssistantPage.tsx`, `src/services/assistant.ts`, `src/services/guidance.ts`, `server/index.ts` |
| Data and privacy disclosures | Avoid misleading or unsafe environmental claims | Identifies Open-Meteo and US AQI model forecasts, distinguishes them from CPCB observations, and explains that guidance is general rather than medical advice. | `src/App.tsx`, `README.md` |

## Limits kept visible

- The current provider supplies model-based forecast data, not official CPCB monitoring-station observations.
- Transport guidance does not calculate routes, timetables or route-specific exposure.
- Distance and car-trip replacement are user-reported; CO₂ savings are not estimated without an applicable, documented emissions factor.
- Forecast comparisons are relative and cannot guarantee that an activity is safe for an individual.

