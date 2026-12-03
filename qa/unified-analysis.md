# V2-C.1 unified analysis pipeline

## Application entry point

The existing **Analyze my game** button calls `window.GolfAnalysis.analyzeCsv(csvText)` using the current handicap, handedness, club and shot intention. Upload preview uses the existing parser for validation and a row count. Analysis passes the original CSV text to `PriorityCsv.prepareCsv` so it can attach metadata at import, then applies the existing selected-club override, handedness conversion and duplicate handling. Source shot numbers are preserved. Internal evidence IDs distinguish shots within and between club groups.

The app computes official assessments with its existing calculations. `Phase3A.assess` returns the existing findings and observations without selecting priorities. `PrioritySession.decideSession` uses those results and the existing Phase 3B comparisons and V2-A evidence. V2-B alone determines eligibility, consolidation, order and selection. When rendering Phase 3B recommendation copy in the existing layout, the app uses only supported recommendations for factors already selected by V2-B. The legacy Phase 3A selector remains in the regression harness to retain previously approved regression coverage.

Analysis runs in the browser. The existing report sections, styling, charts, measurement cards, glossary and language toggle render from the unified analysis and its existing measurement state.

## Report-model contract

`GolfAnalysis.analyzeCsv` returns a model with `version: "2-C.1"` and `decisionAuthority: "V2-B"`. Player-facing report copy uses `{en, zh}`, with `zh` in Traditional Chinese.

| Field | Meaning |
| --- | --- |
| `context`, `shotCount`, `duplicates` | Selected settings including existing explicit shape and height goals, retained shot count, and removed duplicates. |
| `clubs[]` | Per-club bilingual summary, strengths, landing and repeatability assessments, requested goals, shape counts, official consistency checks and noteworthy observations. |
| `priorities[]` | Zero to two V2-B selections. Each has an ID, club, rank, constituent and affected shot IDs, formal problem types, materiality level and bilingual title and evidence summary. A null rank represents equal standing within a selected tier. |
| `priorities[].primaryFactor` | A single isolated factor or null (Not Determined). |
| `priorities[].contributingFactors`, `possibleFactors`, `selectedFactors`, `unrankedFactors`, `geometryFactors` | Separate projections of the V2-B factor lists. Each factor carries its ID, evidence classification, bilingual name, rank where present and indicators for data support, conditional models, comparisons and evidence sources. Geometry factors also carry the measured Phase 3B Level A or B comparisons when available. The lists may overlap because they describe different properties of the same evidence. |
| `status`, `selectionMessage` | The V2-B session status and bilingual explanation when a priority cannot be confirmed or the assessed results are satisfactory. Coverage or selection may remain unresolved even when one priority is selected. |
| `monitoring`, `tiedCandidates`, `remainingSelectionSlots`, `unresolvedAssessments` | Findings to monitor, candidates within a tie that crosses a selection boundary, V2-B's remaining slots and unresolved findings or coverage records. Remaining slots describe capacity. Selection is still subject to V2-B's eligibility and comparison rules. |
| `audit` | Official assessment and finding records, normalized rows and suspect-reading flags, and the complete V2-B decision including ratios, comparisons, provenance, inverse solutions, conditional ranges and counterfactuals when available. UI consumers can keep these details behind disclosure. |
| `cards` | Presentation projection for the current report layout. V2-C.2 can use the structured fields directly. |

## Intentional priority differences

- Official consistency can fail while V2-B returns a monitoring finding and no selected priority. The integration fixture uses nine carries of 200 yd and one of 150 yd. Carry Consistency still fails.
- For comparable Carry and Landing outcomes, the existing B44 yard-excess proxy can decide order. In the integration fixture, the mean yard excess is 10 yd for Carry and 8 yd for Landing, so Carry ranks first.
- An explicit Draw mismatch remains an official assessment and can remain a formal Pattern Problem. V2-B reports unresolved materiality where there is no approved quantitative mapping.
- Equally material problems from incompatible scopes can remain unresolved. The multi-club integration fixture returns no forced order and leaves both slots open.
- Missing technical evidence does not remove an eligible performance priority. The report keeps the observed outcome, lists possible factors separately and leaves Primary Impact Factor at Not Determined.

## Limits carried forward

V2-C.1 uses the B44–B49 rules from the approved V2-B implementation. Shape, route and height findings without approved quantitative materiality mappings remain unresolved. The current report exposes summary status and evidence, while the V2-C.2 model carries the tied choices and remaining slots for a future selection interface. The presentation does not promote model-only possibilities or provisional geometry to a cause. Integration tests use synthetic CSV rows and the checked-in application scripts.
