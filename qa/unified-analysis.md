# V2-C.1 unified analysis pipeline

## Current coaching report

`GolfAnalysis.analyzeCsv` still imports measurements and runs the official assessments. The player report now uses `clubs[].technical` for independent average-reference and consistency checks and `focus[]` for the next-session objectives. Each focus gives a bilingual action, reason, current measurement and existing goal. `audit` retains assessment results, observations, measurement provenance and physics inputs. The historical priority implementation below is covered by standalone regression tests and is outside the shipped report path.

Coaching can use an explicit unmet intention, an off-reference low point, an off-reference or inconsistent strike location, an official ball-flight failure, or another measured technical deviation. The first two distinct areas in that order are shown. With no supported change, a passing measurement supplies one maintenance objective. If the available readings do not support any objective, the report requests a better sample. No materiality level, cross-metric score, or diagnosis controls these choices.

For ordinary CSV low-point values without an explicit convention, the recommendation uses the existing app’s signed before/after-ball display reference. This does not make those values eligible for V2-A geometry inference. Strike advice shows partial coverage using the number of usable readings for each axis. Swing Direction, Swing Plane and Swing Radius references labeled informational do not become corrective average targets.

## Historical V2-C.1 contract

## Application entry point

The existing **Analyze my game** button calls `window.GolfAnalysis.analyzeCsv(csvText)` using the current handicap, handedness, club and shot intention. Upload preview uses the existing parser for validation and a row count. Analysis passes the original CSV text to `PriorityCsv.prepareCsv` so it can attach metadata at import, then applies the existing selected-club override, handedness conversion and duplicate handling. Source shot numbers are preserved. Internal evidence IDs distinguish shots within and between club groups.

The app computes official assessments with its existing calculations. `Phase3A.assess` returns the existing findings and observations without selecting priorities. `PrioritySession.decideSession` uses those results to select performance priorities. V2-B alone determines eligibility, consolidation, order and selection. The existing broader-benefit tie-break retains the comparison input it used before the diagnosis cleanup. A link requires the same factor, measured change direction and affected/reference shot pair across different outcome domains. The existing comparison eligibility and evidence cutoffs still apply.

The active pipeline does not request candidate diagnosis, impact-factor ranking or interventions. `PriorityBenefits` supplies ranking-only comparison links. Historical diagnosis and coaching code is available only in regression fixtures. Standalone V2-A modules retain their existing APIs and tests.

Analysis runs in the browser. The existing report sections, styling, charts, measurement cards, glossary and language toggle render from the unified analysis and its existing measurement state.

## Report-model contract

`GolfAnalysis.analyzeCsv` returns a model with `version: "2-C.1"` and `decisionAuthority: "V2-B"`. Player-facing report copy uses `{en, zh}`, with `zh` in Traditional Chinese.

| Field | Meaning |
| --- | --- |
| `context`, `shotCount`, `duplicates` | Selected settings including existing explicit shape and height goals, retained shot count, and removed duplicates. |
| `clubs[]` | Per-club bilingual summary, strengths, landing and repeatability assessments, requested goals, shape counts, official consistency checks and noteworthy observations. |
| `priorities[]` | Zero to two V2-B selections. Each has an ID, club, rank, constituent and affected shot IDs, formal problem types, materiality level bilingual title and evidence summary, and applicable current and goal performance values. A null rank represents equal standing within a selected tier. |
| `status`, `selectionMessage` | The V2-B session status and bilingual explanation when a priority cannot be confirmed or the assessed results are satisfactory. Coverage or selection may remain unresolved even when one priority is selected. |
| `monitoring`, `tiedCandidates`, `remainingSelectionSlots`, `unresolvedAssessments` | Findings to monitor, candidates within a tie that crosses a selection boundary, V2-B's remaining slots and unresolved findings or coverage records. Remaining slots describe capacity. Selection is still subject to V2-B's eligibility and comparison rules. |
| `audit` | Official assessment and finding records, normalized rows and suspect-reading flags, and the complete V2-B decision including ratios and comparisons. `audit.decision.physicsInputs` and `audit.decision.measurements` preserve shot-level inputs, readings, provenance and the existing per-shot physics checks. |
| `cards` | Presentation projection for the current report layout. Technical analysis shows observed performance for the selected outcomes. |

## Intentional priority differences

- Official consistency can fail while V2-B returns a monitoring finding and no selected priority. The integration fixture uses nine carries of 200 yd and one of 150 yd. Carry Consistency still fails.
- For comparable Carry and Landing outcomes, the existing B44 yard-excess proxy can decide order. In the integration fixture, the mean yard excess is 10 yd for Carry and 8 yd for Landing, so Carry ranks first.
- An explicit Draw mismatch remains an official assessment and can remain a formal Pattern Problem. V2-B reports unresolved materiality where there is no approved quantitative mapping.
- Equally material problems from incompatible scopes can remain unresolved. The multi-club integration fixture returns no forced order and leaves both slots open.
- Missing technical evidence does not remove an eligible performance priority. The report keeps the observed outcome and any established performance objective.

## Limits carried forward

V2-C.1 uses the B44–B49 rules from the approved V2-B implementation. Shape, route and height findings without approved quantitative materiality mappings remain unresolved. The current report exposes summary status and evidence, while the boundary-tie interface uses tied choices and remaining slots from the model. Integration tests use synthetic CSV rows and the checked-in application scripts.
