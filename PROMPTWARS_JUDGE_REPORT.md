# BreatheWise AI — PromptWars review

This is an evidence-based implementation review, not an official PromptWars score or certification. Only checks listed below were run; unverified requirements are marked as gaps.

## 1. Code quality

**Implemented:** React and TypeScript client with a focused app shell and separate dashboard/planning views, reusable components, isolated preference validation, and separate air-quality, assistant and trip-record services. Optional onboarding, editable preferences, and local trip records with weekly/monthly summaries are supported. The assistant and impact views are lazy-loaded, and a page-level error boundary provides a recovery screen.

**Evidence:** `npm run build` completed, including frontend/server type checks and Vite production bundling. `npm run lint` completed without findings. `npm test` passed **36 tests across six files**, including new validation coverage for persisted preferences. The initial production JavaScript bundle is 375.82 kB / 115.46 kB gzip; the assistant and impact chunks are 3.05 kB / 1.30 kB gzip and 8.09 kB / 2.80 kB gzip. CSS is 45.33 kB / 10.66 kB gzip.

**Gaps:** `src/App.tsx` still coordinates app state and side effects; no repeatable Playwright end-to-end journey is available yet.

## 2. Security and privacy

**Implemented:** OpenAI credentials are read only by the server; request/response validation uses Zod; the API has Helmet headers, restricted CORS, a 12 KB JSON body limit and per-IP rate limiting. Trip records and preferences are stored in browser local storage. Only when a user submits a question, the assistant receives the selected location, forecast context, household-group flags, and lifestyle/activity/travel/priority preferences. Household size and trip history are excluded.

**Evidence:** The client/server preference contract is bounded and validated; fallback guidance and tests demonstrate preference-aware responses. `npm audit --omit=dev` reported zero production dependency vulnerabilities; `/api/health` returned HTTP 200 in standalone runtime validation.

**Gaps:** No OpenAI key was configured, so a live provider request was not exercised. This is not a penetration test; local browser storage is not encrypted.

## 3. Efficiency

**Implemented:** Five-minute in-memory air-quality cache, manual refresh bypass, 350 ms location-search debounce, stale-response protection and a chart limited to upcoming forecast hours.

**Evidence:** Lighthouse 13.6.0 on the updated local production preview scored **99/100 for performance**, with **1.631 s LCP/FCP**, **38 ms TBT**, and **0.00002865 CLS** under Lighthouse's default simulated conditions.

**Gaps:** This is a local single-run measurement, not a guarantee across devices, networks or deployment environments. The forecast cache is process-memory only.

## 4. Testing

**Automated:** The latest run passed **36 tests** across six files. Coverage includes AQI/service behavior and freshness, recommendation rules, preference validation, preference-aware assistant fallback, component interactions, onboarding/preferences, transport guidance, trip persistence/validation and date-based summaries, legacy count migration, and axe-core checks. The last standalone runtime validation passed **5/5** before the latest component refactor; the build, lint and test commands all passed again after that refactor.

**Manual browser checks:** All seven app views were opened and measured at 320, 375, 768, 1024 and 1440 px; none had horizontal overflow (35 view/viewport checks). The live Open-Meteo forecast rendered with separate forecast-valid time, retrieval time and fresh status. A fresh browser session also navigated Overview → Today's plan and displayed all three time-grouped recommendations.

**Gaps:** A recorded Playwright journey suite could not be completed. The recorder prepared a flow, but its returned `JSTS Playwright Spec Author` agent ID was unavailable again (`write_agent` reported no agent found), so no recorded spec was generated. Component tests and manual browser checks are not repeatable end-to-end tests.

## 5. Accessibility

**Implemented:** Semantic headings, named navigation and icon controls, `aria-current`, visible focus styling, reduced-motion support, descriptive chart text, labeled forms, and keyboard focus containment/escape handling for preferences and trip dialogs.

**Lighthouse:** 13.6.0 scored **100/100 for accessibility** with no failed audits on the local production preview.

**Evidence:** Axe-core tests reported zero violations for the dashboard, onboarding dialog, transport planner, and trip-log dialog under WCAG 2.0/2.1/2.2 A/AA rule tags. A keyboard test verifies focus wrapping and Escape dismissal in the preferences dialog. A live browser accessibility-tree snapshot exposed named navigation, headings, a labeled modal, and grouped labeled controls; keyboard testing confirmed focus wraps in the modal and Escape closes it and restores focus. The 35 responsive checks above found no horizontal overflow.

**Gaps:** No speech-based screen-reader walkthrough or full WCAG 2.2 AA verification was run. The browser accessibility-tree and keyboard smoke checks above are not equivalent to a screen-reader audit. Automated scans and a Lighthouse accessibility score are not conformance certification.

## 6. Problem-statement alignment

**Implemented:** Location search; Open-Meteo forecast data with explicit US AQI/model labeling; pollutant values when available; optional onboarding and editable household/lifestyle/activity/transport/priorities preferences; morning/afternoon/evening guidance with potential benefits, assumptions and limits; hourly outdoor comparisons including commuting; indoor-air habits; a transport-options guide; detailed sustainable-trip logging; weekly/monthly progress; and a contextual assistant with a preference-aware, rule-based no-key fallback. [FEATURE_PROBLEM_MAPPING.md](./FEATURE_PROBLEM_MAPPING.md) maps screens to the challenge.

**Limitations:** Readings are model forecasts, not official CPCB station observations. The transport guide does not calculate directions, transit timetables or route-specific exposure. CO₂ savings are intentionally omitted without an applicable, documented emissions factor. A seven-day outlook and live OpenAI response were not verified. Recommendations are general guidance and do not guarantee safety or change citywide AQI.
