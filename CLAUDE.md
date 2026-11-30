# Golf Shot Analyzer: contributor rules

The owner is a PGA of America golf professional. Preserve sound ball-flight physics and evidence-based diagnosis.

## Product rules

- Use the sequence: intention → performance → possible causes → development.
- Say what to improve, never prescribe a drill or swing mechanic.
- Return at most two priorities. Zero is valid.
- Never invent intention or missing readings.
- Separate average position from shot-to-shot consistency.
- Use player-facing language; keep internal causal-model terms out of the report.
- Treat attack angle as supporting evidence when it describes the same delivery issue as low point.
- Apply club-specific ranges. “Move low point farther after the ball” is an iron-only conclusion and only applies when the measured position calls for it.
- The user's selected club is authoritative for every shot, benchmark and report label. Never replace it with the CSV filename or `club` column.
- If carry is unstable while club speed is stable, check ball speed and height/launch evidence before ranking delivery factors.
- Peak height consistency uses the total range (max − min) of at least five valid readings. Inclusive range limits are 6 yards for Beginner through 10–19 handicap, 4 yards for 0–9, and 3 yards for Tour. Other metrics use inclusive mean ± tolerance. Practice eligibility uses separate recurrence rules.
- When the user selects a flight-height intention, judge whether that intention was achieved before judging height consistency. If both fail, combine them in one player-facing headline. Dynamic loft may receive a goal-linked average warning, but never invent a universal dynamic-loft target.
- Keep `pattern`, `consistency`, `both`, and `none` as internal verdicts. Player-facing result cards must name the visible outcome instead, such as “Mostly finishes right”, “Misses on both sides”, or “Height is not steady”.
- Specific-shot mode compares results with the selected shape and height. Normal-shot mode describes the player's natural profile without treating draw or fade as inherently wrong. Coach-assessment mode identifies functional problems—target misses, two-sided dispersion, carry or height instability—without requiring a declared shot shape.
- Lead the report with ball-flight outcomes. Show at most two measured factors underneath as explanations, and keep incomplete measurement coverage inside “How sure are we?”.
- Preserve an explicitly measured CSV field. Derive face-to-path or spin loft only when it is missing.

## Architecture

- `public/index.html`: structure only.
- `public/styles.css`: styles only.
- `public/i18n.js`: glossary and Traditional Chinese translation layer.
- `public/app.js`: deterministic CSV analysis and rendering.
- `scripts/test-diagnosis.mjs`: decision-table and regression tests.
- `scripts/build-site.mjs`: static Sites artifact.

The app has no AI backend. Do not reintroduce model-dependent ranking without an explicit product decision.

Use the [Phase 3 design contract](REPORT-RULES.md#phase-3-design-contract) when changing problem classification or priority selection. It defines the two finding types, the strict Pattern recurrence gate, and the rules for grouping overlapping priorities.

## Verification

Run `npm run check` before deployment. Add a regression test for every corrected diagnosis, especially club-category boundaries, position-versus-consistency wording and priority order.
