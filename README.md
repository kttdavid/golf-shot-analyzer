# Golf Shot Analyzer

A bilingual, deterministic golf-shot analyzer for launch-monitor CSV files. It compares ball-flight outcomes first, then ranks at most two measured development priorities.

## Commands

```bash
npm ci            # install the OpenAI SDK and schema validator
npm run dev       # local static server at http://127.0.0.1:3000
npm run dev:ai    # opt-in local AI analysis preview
npm test          # diagnosis and regression tests
npm run build     # run report regressions, then create the Sites deployment artifact
npm run validate  # validate the built artifact
npm run check     # run all checks in order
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

The original report runs locally from explicit rules. The optional AI preview has a separate local Node endpoint.

## Local AI analysis preview

Use Node 22 or newer and an OpenAI API key with access to a Responses API model that supports Structured Outputs. In Bash, enter the key at the hidden prompt and start the preview in the same terminal.

```bash
npm ci
read -r -s -p 'OpenAI API key: ' OPENAI_API_KEY
printf '\n'
export OPENAI_API_KEY
export OPENAI_MODEL=gpt-4.1-mini
npm run dev:ai
```

Open `http://127.0.0.1:3000`. Analyze a CSV to see the original report and the preview beside it. Choose the measurement source if known, then select **Send to OpenAI and analyze**. Use `npm run dev:ai -- --port 3001` if the default port is busy. `OPENAI_MODEL` defaults to `gpt-4.1-mini`. The key is read only by the local process.

Selecting Send shares allowlisted, anonymized shot readings, benchmark results, and selected settings with the external OpenAI API. The payload uses session-local shot numbers and generic club categories. It excludes names, file names, raw CSVs, and original shot identifiers. The request sets `store: false`. Review applicable API data controls before using real student measurements.

The loopback JSON endpoint `POST /api/ai-analysis` limits groups, shots and bytes. It sends the app’s normalized readings, player settings, official assessments and qualitative notes from the Golf Science Knowledge Base and TrackMan Parameter Explanation. The model writes its own English and Traditional Chinese coaching report and may identify different priorities or associations than the rule-based report.

Each statement carries evidence references. The server checks the referenced group, shots and fields, inserts the actual readings and official results, and rejects unverified numeric text or missing evidence for a focus. Stronger association labels require contrasting same-club shots with usable readings for both the factor and a ball outcome. The server flags uncertain provenance, including potentially calculated spin axis, in the cited measurements. The citation check verifies the data behind the prose. Qualitative golf judgment and translation quality still require review.

The regular `npm run dev` server and the static Sites build exclude the preview endpoint and interface. Tests use a mocked SDK transport and need no API key. The preview is for local review.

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
