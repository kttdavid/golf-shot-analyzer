# Golf Shot Analyzer

A bilingual golf-shot analyzer for launch-monitor CSV files. The app calculates the shot data and official assessments in the browser. The original evidence-led coaching report includes verified commentary from Google Gemini.

## Commands

```bash
npm ci            # install dependencies
npm run dev       # build and serve the production Worker locally at http://127.0.0.1:3000
npm test          # deterministic and Gemini validation tests
npm run build     # run regressions and create the Sites Worker artifact
npm run validate  # verify the artifact and run the complete report workflow with a mock
npm run check     # build and verify
```

## Source layout

| Path | Purpose |
|---|---|
| `public/index.html` | Page structure |
| `public/styles.css` | Visual styles |
| `public/i18n.js` | Traditional Chinese glossary and runtime translations |
| `public/app.js` | CSV parsing, analysis rules, report generation and rendering |
| `public/gear-effect.jpg` | Glossary illustration |
| `scripts/test-diagnosis.mjs` | Rule-engine regression tests |
| `scripts/build-site.mjs` | Reproducible Sites artifact builder |
| `scripts/validate-site.mjs` | Deployment artifact checks |

## Google Gemini configuration

| Server-side setting | Purpose |
|---|---|
| `GEMINI_API_KEY` | Required secret for the Gemini Developer API |
| `GEMINI_MODEL` | Optional text model ID. The default is `gemini-3.1-flash-lite` |

Use Node 22 or newer for the toolchain. For a local run, provide the key and optional model as environment variables, then run `npm run dev`. To use a local file, copy `.env.example` to `.env`, set its values and run `npm run dev`. The server binds to `127.0.0.1` and serves the same built Worker as production.

## Production deployment

The existing `.openai/hosting.json` identifies the Golf Shot Analyzer Site. `npm run check` builds and verifies `dist/server/index.js`, a self-contained Sites Worker. Ship the verified `dist/` artifact as a **server-backed** Site version. The Site serves the application and the same-origin `POST /api/ai-analysis` route from that Worker.

After deployment is authorized, configure `GEMINI_API_KEY` as a secret in the Site's runtime environment. Set `GEMINI_MODEL` only if the default should be overridden. The endpoint checks the configured model through the Gemini Developer API with that key and caches successful checks briefly. Use a project with sufficient quota and a model that supports text generation and structured output. The current custom-access Site expects a signed-in visitor. Retain the Site access policy when publishing this version.

The endpoint validates and bounds the request, applies a deadline to model validation and report generation, and checks Gemini's structured output before it returns a report. The application returns to the upload and settings form on error with the file ready for another attempt. Regression tests use a mocked Gemini transport and do not require credentials.

## Shot data and privacy

Importing CSV data and calculating the shot statistics happen locally in the browser. Selecting **Analyze my game** sends allowlisted, anonymized readings, selected settings and official assessment results to Google Gemini. The payload uses session-local shot numbers and generic club categories. Names, filenames, original identifiers and the raw CSV are excluded. Google may use free-tier requests to improve its products. Use synthetic data for free-tier tests and review Google's terms before sending player data. [Gemini API terms](https://aistudio.google.com/docs/terms)

The established assessment engine supplies the report structure, session summary, strengths, up to two priorities, and the original technical evidence. Gemini adds interpretation in the report and may add context to a priority when its evidence matches the same outcome and club. The server inserts numbers from checked references. If Gemini can only verify a short interpretation, the established findings and evidence remain visible.

## Glossary animations

For new ball-flight animations, use 2× the earlier playback speed. A flight that took 2.6 seconds now takes 1.3 seconds. Keep the pauses for reading the measurement.

Use Attack Angle and Apex as the visual references for new animations. Both use a 960 × 430 SVG with a light gray canvas, system lettering, a thin gray ground line and a dark motion path. Use blue for measurement guides and orange for the point being explained. Start playback when the glossary entry opens, pause briefly on the teaching moment, and loop automatically. Provide English and Traditional Chinese labels for new diagrams and a readable still for reduced-motion users.

## Analysis principles

- Intention → performance → possible causes → development priority.
- At most two priorities; zero is valid.
- Position and consistency are assessed separately.
- Club-specific rules must not be generalized across driver, woods, hybrids and irons.
- The selected club overrides any club name in the uploaded CSV and is used throughout the report.
- Measured CSV values take precedence over derived values. Face-to-path and spin loft are only derived when the measured field is absent.
- Attack angle can support a low-point diagnosis, but should not duplicate it as a second priority.
- Height consistency is the apex range (`maximum - minimum`), not deviation from the average. A failed range is reported before any average-height classification.
- A selected height goal takes priority over generic height labels. Goal match and height consistency remain separate checks but share one concise status message.
- The practice section, cause section and recap use one ordered plan. The plan carries the supporting measurements and leaves the cause open when evidence is limited.
- Users can request a specific shot or assess the effectiveness of their normal flight against the target.
- Reports state what to improve, not swing-mechanics instructions.

See [the report decision rules](REPORT-RULES.md) for the thresholds and release checks.
