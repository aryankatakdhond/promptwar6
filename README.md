# BreatheWise AI

BreatheWise helps households interpret local air-quality forecasts, plan everyday activities, improve indoor-air habits and log lower-emission choices. It is an informational tool, not medical advice.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```powershell
npm install
npm run dev:all
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Express API runs on port 3001 and is proxied by Vite. You can also run the client (`npm run dev`) and API (`npm run server`) separately.

Copy `.env.example` to `.env` to configure the optional AI integration:

```env
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4.1-mini
PORT=3001
APP_ORIGIN=http://localhost:5173
```

Keep the API key on the server. Without a key, the assistant clearly identifies itself as deterministic BreatheWise guidance. If the API server is unavailable, the client also supplies a local rules-based response. Air-quality data remains independent of the AI feature.

## Data and methodology

- Geocoding and air-quality forecasts are fetched from Open-Meteo.
- Air-quality responses are cached in memory for five minutes; manual refresh bypasses that cache.
- The dashboard distinguishes the forecast's valid time from the retrieval time and flags data as stale after five minutes.
- The displayed AQI uses the **US AQI** standard returned as `us_aqi`; values are not relabeled as CPCB AQI.
- Open-Meteo output is a model-based forecast, not an official CPCB station reading. It can differ from local measurements and may be unavailable.
- Pollutant concentrations are displayed in μg/m³ when supplied by the provider. Missing data is shown as unavailable.
- Recommendations compare available forecast values and use cautious rules; they cannot guarantee an activity is safe.
- Daily recommendations are grouped by morning, afternoon and evening and disclose their reason, potential benefit, assumptions and limitations.
- First-time users can optionally set household size, household groups, lifestyle, daily activities, travel preference and priorities. Onboarding can be skipped; these choices can be edited or reset later.
- Sustainable trip records include travel mode, date, distance and whether the trip replaced a private car trip. Weekly/monthly summaries use the entered dates. Older count-only trip totals are retained separately and are not assigned dates.
- Trip records and preferences are stored locally in browser storage. CO₂ savings and citywide AQI changes are intentionally not estimated without defensible inputs and methodology.
- Conversation history stays in the current page and resets on reload or when selecting another location. No account is required.
- The assistant view is loaded on demand; a page-level error boundary provides a recovery message if a view fails to render.

## Project structure

- `src/App.tsx`: app shell, navigation, data loading and feature state.
- `src/pages/DashboardPages.tsx`: landing and air-quality overview views.
- `src/pages/PlanningPages.tsx`: daily, outdoor, transport and indoor guidance views.
- `src/pages/AssistantPage.tsx`: assistant interface, loaded on demand.
- `src/components/`: reusable page heading, settings dialog and error boundary.
- `src/services/airQuality.ts`: validated geocoding/forecast integration and US AQI interpretation.
- `src/services/assistant.ts`: assistant API client and offline deterministic guidance.
- `src/services/preferences.ts`: validated household preferences and supported options.
- `src/services/trips.ts`: local trip-record validation and date summaries.
- `src/utils/`: shared AQI presentation and time-formatting helpers.
- `server/index.ts`: Express API, validation, security headers, rate limiting, and optional OpenAI Responses API adapter.

## Deploy to GitHub Pages

Pushing to `main` runs `.github/workflows/deploy-pages.yml`, which lints, tests, builds and deploys the static frontend. The project Pages URL is `https://aryankatakdhond.github.io/promptwar6/`.

GitHub Pages does not run the Express API. The deployed assistant therefore uses its built-in rules-based guidance when the API endpoint is unavailable; live OpenAI responses require hosting the Express server separately. Keep any API key on that server, never in the frontend or GitHub Pages build.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev:all` | Run the Vite client and Express API |
| `npm run typecheck` | Type-check the frontend |
| `npm run lint` | Run Oxlint |
| `npm test` | Run unit tests |
| `npm run test:a11y` | Run the automated axe-core dashboard check |
| `npm run build` | Create the production client build |
| `npm audit --omit=dev` | Audit production dependencies |

## Privacy and security

The assistant endpoint validates request and response data, limits request size, and rate-limits requests. Helmet supplies security headers; CORS is restricted to the configured app origin. Household preferences and trip records are stored in browser local storage. When a user submits a question, the endpoint receives the selected location, current forecast, household-group flags and selected lifestyle/activity/travel/priority preferences. Household size and trip history are not sent. Chat history is not persisted across reloads or location changes. Avoid entering sensitive personal or medical details.

## Accessibility and limitations

The app uses semantic controls, labeled forms, keyboard focus styling and containment for dialogs, text summaries for the chart, responsive layouts and reduced-motion support. Run `npm run test:a11y` for the automated axe-core dashboard check; the app tests also scan onboarding, transport planning and trip logging against WCAG 2.2 rule tags and test keyboard dialog behavior. These jsdom checks do not verify all color contrast, screen-reader use or full WCAG 2.2 AA conformance. The forecast provider is not guaranteed to have consistent local coverage, and readings are model output rather than personal exposure measurements.

See [FEATURE_PROBLEM_MAPPING.md](./FEATURE_PROBLEM_MAPPING.md) for the feature-to-problem crosswalk and [PROMPTWARS_JUDGE_REPORT.md](./PROMPTWARS_JUDGE_REPORT.md) for verified checks and remaining gaps.
