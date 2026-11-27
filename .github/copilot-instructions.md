# BreatheWise project guidance

- Keep environmental decisions and AQI interpretation in testable service modules, not inside presentation components.
- Preserve the distinction between US AQI, CPCB AQI, model forecasts and station observations. Never relabel one standard as another.
- Validate external API responses and user-controlled server inputs at runtime.
- Do not add fabricated readings, environmental impacts or test results. Label all estimates and explain limitations.
- Keep secrets in server-side environment variables; never expose keys in Vite client code.
- Use semantic HTML, keyboard-operable controls, visible focus states and reduced-motion support.
- Prefer small, focused changes and run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build` for code changes.
