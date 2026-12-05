# Golf Shot Analyzer

A bilingual, deterministic golf-shot analyzer for launch-monitor CSV files. It assesses ball flight and technical measurements, then suggests one or two practical next-session focuses when the readings support them.

## Commands

```bash
npm run dev       # local static server at http://127.0.0.1:3000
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

The report is generated locally from explicit rules. There is no model call, API key, image upload or hidden backend.

## Glossary animations

For new ball-flight animations, use 2× the earlier playback speed. A flight that took 2.6 seconds now takes 1.3 seconds. Keep the pauses for reading the measurement.

Use Attack Angle and Apex as the visual references for new animations. Both use a 960 × 430 SVG with a light gray canvas, system lettering, a thin gray ground line and a dark motion path. Use blue for measurement guides and orange for the point being explained. Start playback when the glossary entry opens, pause briefly on the teaching moment, and loop automatically. Provide English and Traditional Chinese labels for new diagrams and a readable still for reduced-motion users.

## Analysis principles

- Assess direction, height and distance, then independently assess impact factors and swing geometry.
- Give one or two measured improvements, or one maintenance objective when the assessed results are steady. Ask for more data when the readings cannot support a coaching objective.
- Position and consistency are assessed separately.
- Club-specific rules must not be generalized across driver, woods, hybrids and irons.
- The selected club overrides any club name in the uploaded CSV and is used throughout the report.
- Measured CSV values take precedence over derived values. Face-to-path and spin loft are only derived when the measured field is absent.
- Related measurements such as Attack Angle and Low Point Distance share one focus when both describe the same area to work on.
- Height consistency is the apex range (`maximum - minimum`), not deviation from the average. A failed range is reported before any average-height classification.
- A selected height goal takes priority over generic height labels. Goal match and height consistency remain separate checks but share one concise status message.
- Each coaching focus gives an action, a reason, the current measurement and an existing goal. Measured deviations can justify practice when ball flight is satisfactory.
- Users can request a specific shot or assess the effectiveness of their normal flight against the target.
- Reports state what to improve, not swing-mechanics instructions.

See [the active coaching report contract](qa/unified-analysis.md) and [the report decision rules](REPORT-RULES.md) for assessment standards and historical release checks.
