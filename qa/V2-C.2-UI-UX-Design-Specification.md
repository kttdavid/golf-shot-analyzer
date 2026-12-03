# Golf Shot Analyzer — V2-C.2 UI/UX Design Specification

**Status:** Owner-confirmed design direction, consolidated from the section-by-section design discussion. Implementation and visual QA pending.

**Reviewed integration baseline:** main `cb5f318e89a43a752b350e3f7795484bdb5c1ee6` (PR #23 merged). Verify latest main before implementation.

**Scope:** Report presentation and its necessary deterministic report-model projections. Keep V2-A/V2-B scientific and decision policies frozen. No AI, new scientific benchmarks, ranking weights, scoring systems, parallel engines, or deployment. Existing official assessment standards, units, handedness, data coverage, and evidence semantics remain authoritative. Fix actual integration defects if found; document them separately. Do not treat illustrative mockup numbers as fixtures or benchmarks.

## 1. Design direction

Premium · Minimal · Intelligent · Professional. Retain the product's existing golf identity and layout vocabulary. Use an editorial, coaching-led report rather than a generic sports dashboard. Prioritize typography, meaningful whitespace, subtle dividers, clear hierarchy, and restrained color. Do not add decorative charts or nested cards merely to fill space.

Suggested visual tokens confirmed in concept designs (adapt foreground shades for accessible contrast):

| Role | Color |
|---|---|
| Forest green / recap background | `#173D2C` |
| Primary ink | `#172B21` |
| Success | `#197648` |
| Champagne gold accent | `#C6A66B` |
| Light canvas | `#F5F6F2` |
| Card surface | `#FFFFFF` |
| Subtle divider / border | `#DFE5DE` / `#E4E8E2` |
| Attention | `#B96B32` |
| Secondary text | `#536158` |

Use gold for emphasis, especially in the recap; use green and amber/orange for actual states, not decorative severity. Retain existing distinguishable chart colors. Never rely on color alone for status. Use aligned numeric typography, readable units, sensible wrapping, keyboard-accessible disclosure and glossary controls, and responsive layouts. Preserve English and Traditional Chinese throughout, including dynamic report text and accessibility labels. Keep the existing header, session context, upload flow, language toggle, glossary interactions, and chart interaction unless a specific approved change below requires otherwise.

## 2. Approved report architecture (fixed reading order)

1. Shots summary
2. What you do well
3. What should you work on?
4. Let's break it down — Shot dispersion, then Height dispersion
5. What may be causing your ball flight problems?
6. See other measurements (expandable, attached to technical analysis)
7. How sure are we? (expandable)
8. Your next-session focus (recap)
9. Glossary (expandable)

The narrative is WHAT → evidence of ball flight → WHY → HOW. The same selected priority may appear in sections 3, 5 and 8, but with different purposes. Do not create an additional standalone Physics-Based Analysis or Monitoring section. Show relevant unusual misses and monitoring near the associated ball-flight chart, only when applicable. Other unresolved findings must remain accessible even when they do not map neatly to a chart.

## 3. Section requirements

### 01 — Shots summary

- Pure text; no KPI tiles, percentage rings, progress bars or extra chart.
- Two or three concise sentences with a professional coach's tone: recognition, awareness, encouragement. Provide meaningful emotional value, not generic praise.
- Acknowledge a genuinely supported positive observation when available, objectively describe the session, and give a constructive sense of direction. Adapt to actual performance and player context.
- Do not claim historical improvement from a single session, invent strengths, infer a cause, or imply guaranteed improvement. If there is not enough data for positive performance claims, be constructive about what the sample can help the player learn.
- Use deterministic bilingual wording from verified report facts. Do not add performance tiers or a language model.

### 02 — What you do well

- Aim for 2–3 distinct, concrete, evidence-backed strengths; fewer when the available evidence cannot support them. Actively search for strengths even in poor sessions.
- Consider ball-flight outcomes, impact efficiency (e.g. Smash Factor where an existing applicable club reference supports the assessment), all impact measurements, swing geometry, and individual well-executed shots. Do not restrict strengths to global PASS outcomes or just ball flight.
- Prefer meaningful session-level strengths; when aggregate results are poor, highlight actual good individual shots or explicitly relative successes without calling them reference-compliant.
- Average/reference and consistency are independent. A parameter may have good consistency despite an out-of-range average; praise only the supported aspect. An applicable reference must actually exist and match club/conditions. Do not invent a reference or claim a typical value is a proven optimum. Avoid duplicating the same underlying strength under multiple names.
- Compact check icon, short headline, and one or two lines of concrete evidence. No extra chart or ring. Use the existing evidence and standards, including existing precision and coverage rules. The illustrative 7-iron Smash Factor of 1.38 is an example of desired wording, not authorization of a new benchmark.

### 03 — What should you work on?

- Main emphasis of the overview. Render 0–2 V2-B performance priorities, not a list of failed technical metrics.
- Each card: PRIORITY 01/02 (only when ordered), clear ball-flight improvement objective, brief explanation of the observed problem and why improving it matters, Current performance vs. Your goal when an applicable target exists.
- Use actual outcome measures and existing goals; never manufacture targets. Distinguish an official assessment goal from a player-specific measured reference or conditional estimate. No technical diagnosis here.
- After selected cards, use a light centered transition, not a heavy button: **Want to know how to improve?** / **Keep reading. Let's find out what's behind your ball flight.** A subtle downward arrow. Traditional Chinese equivalent: 想知道如何改善？繼續往下看，一起找出球路問題背後的原因。 Adapt or omit the prompt if no selected improvement priority exists so it does not promise a nonexistent diagnosis.
- Show equal-standing selections without falsely ranking them. Provide a coach/player choice for genuinely tied eligible candidates crossing the slot boundary (B48); explain the choice, respect remaining capacity and preserve existing selections. Never allow more than two selected priorities. Use stable IDs and the same selected objectives across sections 3, 5 and 8. Do not rerank in UI, use alphabetical order as priority, or treat incomparable/unresolved candidates as proven ties. For unresolved non-ties, explain the limitation rather than pretend a ranking exists. Selection is user choice, not an engine finding; retain the distinction in the report/audit.
- No material priority, monitoring-only, missing coverage, unresolved materiality and unresolved ranking are different states; do not conflate them or force two cards.

### 04 — Let's break it down

Retain the existing attractive charts and their established semantics. Do not replace the trajectory curves with an Apex scatter plot or redesign the shot chart geometry to match a mockup. Ball flight first; no causal technical diagnosis here.

#### 04.1 Shot dispersion — Where your shots landed

**Owner-approved implementation:** Preserve the Shot Dispersion UI in PR #24 at `0e3771a7408414335435e465c12300ede4e2223b`, including the chart and its three existing insight blocks. No additional visualizations are required. The Landing Accuracy priority comparison belongs in sections 03 and 08. Show the measured percentage and evaluable shot count against the existing ≥70% session goal. Explain the ±5% per-shot carry corridor separately.

- Preserve original shot dispersion chart, per-shot target corridor of ±5% of carry, dispersion ellipse, on/off-target color semantics, actual left/right directions for handedness, original chart labels and per-shot interaction. Do not invent or redraw shot coordinates from concept art.
- Preserve the measured on-target count and available denominator; missing values are not misses or hits. Keep accessible individual shot details and the existing curve/shape data distinctions.
- Retain the three approved insight blocks below the chart:
  - **Landing accuracy** — on-target count / evaluable shots and percentage; concise interpretation.
  - **Landing direction** — actual supported miss tendency and supporting counts; left/right/both sides or no clear tendency as appropriate. Do not invent dominance thresholds.
  - **Curve** — supported curvature pattern and measured/classified distribution. Preserve existing flight-shape counts (e.g. Hook, Fade, Pull, Slice) without misrepresenting start-only shapes as measured curvature; do not label a pattern as confirmed if coverage or corroboration is insufficient.
- A light hint: Tap any shot to view its measurements. Keep original chart interaction rather than adding unrelated controls. Preserve carry consistency findings and applicable official assessment details in the report; do not add a fourth insight tile solely to repeat a priority.
- Show applicable unusual miss/monitoring observation compactly below the corresponding chart. Retain original assessment and evidence coverage; do not promote an isolated miss to a priority in UI.

#### 04.2 Height dispersion — Your ball flight height

- Preserve the existing trajectory curve chart and reference display, including chart data/interaction. Clearly distinguish modeled illustrative curves from tracked measurements as the existing model supports; no new ball-flight simulation.
- Show actual peak height data, range, and Height Consistency relative to its existing total-range goal; do not relabel it as mean ± tolerance or SD. Use consistent units for the range and goal comparison.
- Flight Height label is separate from consistency. Supported labels may be Low, Low to mid, Mid, Mid to high, High. Adjacent height classes can still have a representative flight height even when consistency is not a pass. Only suppress the Flight Height label for extreme variability where the engine cannot establish a representative trajectory, or when coverage is insufficient. Do not suppress merely because the height consistency check fails.
- The engine/report assessment supplies the representative label or null; UI does not derive it from mean Apex or define a new cutoff. Reuse existing per-shot classifications and approved assessment rules. If no existing rule can establish a representative adjacent-class label or extreme-variability decision, report that implementation gap and leave the label unestablished rather than inventing thresholds. Do not introduce Mixed as a required new classification.
- Keep insight blocks visually balanced when one is absent. Show actual range and consistency even when the representative label is unavailable. A low or high trajectory is not automatically bad, particularly in Normal Shot. A height deviation alone does not establish distance inefficiency.
- Relevant unusual height misses/monitoring may appear below the chart. Keep analysis concise and based on observed data.

### 05 — What may be causing your ball flight problems?

- Reuse exactly the selected priority IDs, names and order/equal-standing status from section 03. One coherent technical card per selected objective; preserve existing merged objective context where applicable. No extra priority selection here.
- A refined white card with restrained priority number, typographic hierarchy, subtle dividers, AT IMPACT and RELATED SWING GEOMETRY labels. No charts, numeric comparison bars, progress bars, or geometry illustrations in this section. Diagrams remain in Glossary.
- Include relevant Impact Factors, their evidence level (Primary / Contributing / Possible), observed values, applicable reference/goal, and a short **Why it matters** explanation grounded in the actual evidence for this session. Show the direction of improvement only where supported. Keep causal uncertainty explicit. Do not promote a local launch association, modeled possibility, or out-of-range average into a confirmed cause. Primary can be Not Determined.
- Maximum two selected impact factors per priority, respecting the engine's limit; preserve unranked and alternative possible factors in appropriately disclosed evidence rather than silently discarding them or promoting all as selected practice instructions. Supporting Face-to-Path, Spin Loft and Smash Factor are not extra independent impact factors.
- Related Swing Geometry appears only when relevant, separate from the impact-factor cap. Distinguish measured readings from conditional inverse solutions and assumptions; keep alternative solutions accessible. Never display inferred geometry as measured. Omit irrelevant geometry sections.
- Adapt number presentation to the actual factor/evidence, not a rigid card template:
  - Consistency: Your consistency vs. Your goal (existing applicable tolerance / method).
  - Pattern: Your average vs. applicable target or reference range, with actual repeated-outcome evidence where relevant. A generic typical range is not automatically the player's correction target.
  - Both: show average and consistency in one coherent factor card, independently evaluated; do not duplicate the factor.
  - Missing data: no fabricated values; show supported possible factors/conditional evidence with clear wording. No applicable reference: show observed data and explanation without inventing a goal.
- Show evidence-backed reasons and specific improvements where available, including V2-A evidence that is not covered by old Phase 3B recommendation wording. Use the unified report/audit and existing model limits. Do not make an unsupported claim about predicted carry, height, curvature or scoring improvement. If only a possible factor exists, phrase it as something to investigate, not a confirmed coaching instruction.

### 06 — See other measurements

- Default collapsed, located immediately after the technical priorities. Preserve all available original measurements, definitions, average reference assessments, consistency grades, goals, next-level references and detailed official consistency checks; retain swing geometry and other existing data. Do not remove information for aesthetic reasons.
- Preserve the owner's exact three-by-three impact measurement arrangement and order (the grouping expresses golf physics):

| Contact & speed | | |
|---|---|---|
| Horizontal strike spot | Vertical strike spot | Club speed |
| **Horizontal delivery** | | |
| Face angle | Club path | Face to path |
| **Vertical delivery** | | |
| Dynamic loft | Attack angle | Spin loft |

- Group headings above each row. Maintain semantic grouping and reading order on smaller screens; no reordering by score. Keep the existing Swing Geometry arrangement/content and any other measurements; do not insert new metrics into these nine positions.
- Keep the original circular evaluation indicators, but make them smaller and use uniform subtle borders; use readable numerals, a divider between Average and Consistency, and existing reference text. Do not invent a new ring scoring formula or infer arbitrary arc lengths from a grade; preserve existing ring semantics. Keep Average and Consistency evaluations independent with their own colors and text.
- **Overall icon** represents the whole parameter, not just consistency. If an applicable average is out of range, do not show a green check even when consistency is Good/Excellent. The approved display convention: applicable average out of range → attention/orange; average in range (or no applicable average assessment) and Good/Excellent consistency → green check; Fair consistency → yellow attention; Needs work → orange attention. Insufficient evidence → neutral/gray when there is no sufficient assessment for that state. Distinguish no applicable average reference from missing data; do not let a missing required assessment imply overall success. Preserve independently valid warnings and grades. Orange does not mean a performance priority. Do not add overall numeric scores.
- Preserve clickable parameter labels and glossary access. Retain exact units, signs, toe/heel, high/low, before/after labels; no confusion between tolerance, observed maximum deviation, full range and SD.

### 07 — How sure are we?

- Default collapsed; small shield icon and concise subtitle. Show evaluated shot count, available/partial/missing coverage by ball flight, impact and swing geometry, using actual coverage and missing readings.
- Explain measured findings, evidence-supported associations versus possibilities, and applicable limitations (suspect data, incomplete coverage, unavailable conventions, unresolved materiality or comparisons). No duplicate lengthy priority cards.
- No numerical confidence percentage or fabricated confidence score. Do not equate completeness with causal certainty. Keep an accessible path to relevant unresolved findings even if a priority was selected. Use plain coaching language.

### 08 — Your next-session focus

- Closing recap, deep forest green background, warm champagne gold emphasis, light text, ample spacing. Same selected objectives as sections 03 and 05. No charts.
- For each selected objective, show the performance goal in white, the selected **Impact Factors prominently in gold** under FOCUS ON, a brief supported improvement direction, and relevant Current vs. Goal values (consistency or average as appropriate), plus a measurable ball-flight goal when available.
- If only possible factors are supported, use INVESTIGATE rather than FOCUS ON. Never turn a hypothesis into a definitive practice instruction. If no technical factor is supportable, reinforce the observed performance objective and a comparable next-session check without inventing a drill or target.
- Preserve equal-standing priorities as equal; if no priority, reinforce an actual strength or a monitoring/measurement objective as appropriate, not blanket satisfaction. Do not recap unselected tied candidates as chosen. User-selected tied objectives must propagate consistently.
- Close with concise encouraging wording (e.g. purposeful practice and repeatability); no unsupported promises.

### 09 — Glossary

- Default collapsed; small book-open icon, title and subtitle (Understand your golf data).
- Keep existing definitions, bilingual text, Champagne Gold illustrations and interactions; no regeneration or scientific rewriting. Group by ball flight, impact factors, swing geometry and understanding results where existing glossary content supports the grouping.
- Keep underlined/clickable parameter names across the report and the existing detail dialog. Preserve accessibility, keyboard interaction and dismissal. No illustrations in technical priority cards.

## 4. Engine / UI boundary and implementation guidance

Use `GolfAnalysis.analyzeCsv`, the merged unified report contract (`qa/unified-analysis.md`), `AnalysisReport.build`, and existing V2-A/V2-B outputs as the sole analysis source. Enrich report projections and deterministic bilingual copy where the current model is too thin for approved UI (strength candidates, target/observed pairs, evidence-led reasons, trajectory label availability, and tie-choice details). Reuse existing official assessments and audit data rather than recalculate science in rendering functions. Do not change the B44–B49 policies, matrix, thresholds, physics, or approval requirements. A missing quantitative mapping stays unresolved. If an approved display requires an unavailable classification, evidence field or target, expose the gap and use a truthful fallback; do not invent a new rule. For user tie selection, keep the engine's eligibility and selected capacity, and obtain the same evidence projection for the chosen objectives without introducing a competing priority selector. Keep no-network local processing and preserve CSV provenance and original shot IDs.

## 5. Acceptance / visual QA

- Verify exact report order, typography, responsive widths and both languages; check mobile and desktop in a real browser, not only mocked DOM. Inspect the complete report and expanded disclosures for alignment, text clipping, wrapping, contrast, color/status clarity, and keyboard access. Use representative screenshots in PR review.
- Verify positive, mixed and poor sessions: summary is supportive and factual; seek 2–3 genuine strengths, including valid technical/individual-shot strengths when ball-flight results are poor. No invented progress/strengths.
- Verify zero, one, two, equal-standing and tied-at-boundary priorities; selecting a genuine tie updates all three sections consistently and never exceeds two. Incomparable candidates, monitoring, insufficient evidence and satisfactory performance remain distinguishable.
- Verify chart data, target corridor, ellipse, measured denominator, handedness and individual shot interaction unchanged; ensure shape counts and curve evidence are correctly labeled. Test unusual misses and missing measurements.
- Verify steady Low/Mid/High, adjacent-class variable heights where representativeness is supported, extreme variability and insufficient height data. Do not hide representative height just because consistency fails. Use approved engine outputs; no UI cutoffs.
- Verify technical card states: Pattern, Consistency, Both, missing data, unknown reference, Primary/Contributing/Possible, no isolated primary, conditional geometry, competing explanations and missing geometry. No extra charts, comparison bars or illustrations. Preserve all evidence and no invented targets.
- Verify exact 3×3 order; specifically test average out-of-range + good consistency → orange attention icon, independently green consistency; test in-range + good, no applicable reference, Fair, Needs work, and insufficient data. Retain existing next-level and reference labels.
- Verify disclosures default closed (other measurements, confidence, glossary), report links and glossary book icon; verify existing glossary assets/definition text preserved. Verify recap emphasis and INVESTIGATE for possible-only factors.
- Run `npm run check`, preserve existing 79 physics, 33 V2-B and 8 integration test groups and 864 generated baseline scenarios; add presentation/integration coverage as necessary. Legacy regression harness may remain test-only. No deployment.

## 6. Delivery

New branch from verified latest main. Commit this specification under `qa/`. Implement all nine approved sections in one coherent V2-C.2 PR, report changed files, exact commit, passing CI, browser screenshots (desktop/mobile, key states, both languages), and unresolved blockers. Do not merge or deploy before independent review. V2-C.3 remains real TrackMan CSV validation; V2-C.4 remains final regression and deployment.
