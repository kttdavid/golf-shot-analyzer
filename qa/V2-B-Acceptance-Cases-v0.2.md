# Golf Shot Analyzer — V2-B Acceptance Cases v0.2

Companion to `V2-B-Priority-Decision-Specification-v0.2.md`.

**Status:** Acceptance cases derived from approved product rules and examples. They were not individually approved as a test suite in the conversation. No new product principles or numerical thresholds are implied. Use synthetic fixtures, not claimed measured TrackMan sessions. Exact API names and fixture structure are implementation choices. The Bxx IDs below are new identifiers for traceability, not previously approved test IDs.

## A. Executable numerical acceptance cases

For B01–B08 use exactly ten valid per-shot Deviation Ratios. Inputs below are dimensionless synthetic ratios computed using an applicable pre-existing tolerance; not new golf benchmarks. Test cumulative counts in order Minor-or-above / Meaningful-or-above / Severe. Compare floating-point scores with ordinary numerical precision (not a golf tolerance).

| ID | Input ratios (×n means repeated n times) | Expected counts | Materiality | Normalized Excess |
|---|---|---|---|---|
| B01 | 1 ×10 | 0 / 0 / 0 | L0 | 0 |
| B02 | 0.8 ×9, 5.0 | 1 / 1 / 1 | L1 | 0.4 |
| B03 | 0.8 ×5, 2.5 ×5 | 5 / 5 / 5 | L3 | 0.75 |
| B04 | 0.8, 1.2 ×9 | 9 / 0 / 0 | L2 | 0.18 |
| B05 | 0.3,0.5,0.6,0.4,0.8,0.5,0.6,0.3,0.4,4.5 | 1 / 1 / 1 | L1 | 0.35 |
| B06 | 0.5,0.7,0.8,0.4,0.6,1.7,1.8,2.3,2.5,3.0 | 5 / 5 / 3 | L2 | 0.63 |
| B07 | 0.8,1.1,1.2,1.1,1.3,1.2,1.4,1.2,1.3,1.4 | 9 / 0 / 0 | L2 | 0.22 |
| B08 | 1.0 ×7, 1.5, 2.0, 2.1 | 3 / 2 / 1 | L1 | 0.26 |

B05–B07 reproduce the approved Q05 numerical example. B02–B04 and B08 are derived coverage cases. B04 has nine minor misses and a score of 0.18 (not B07's 0.22). B08 checks inclusive upper boundaries. Verify the whole matrix with a parameterized test across counts 0–10 in each severity column, including 1/2, 3/4 and 7/8 boundaries. Verify shot order cannot change counts, level or score.

**B09 — Official consistency and priority eligibility are separate.** Use a synthetic symmetric mean-band test with nine shots at 0 and one at +10, X=2 (illustrative unit). Mean=1, deviations 1 ×9 and 9, ratios 0.5 ×9 and 4.5. Official mean-band assessment fails, materiality L1, excess 0.35. Preserve the failure but do not select it as a priority. This fixture does not change any existing golf tolerance.

**B10 — Invalid or absent ratio denominator.** An absent, zero or invalid allowed deviation, or missing measurement, does not produce an infinite score, fabricated zero, pass or L0. Preserve upstream status and report unresolved evaluation. For incomplete/non-ten-shot matrix inputs, report the unsupported applicability rather than using unapproved rounding/scaling. Do not alter existing assessment coverage.

## B. Policy acceptance cases with explicit context inputs

These tests isolate approved decision logic. Supply existing assessment outputs, ten-shot ratios where applicable, and explicit comparison/alignment facts as test fixtures. Do not treat supplied relative impact or alignment facts as a new production scoring or inference algorithm. Exact scoring/derivation from raw CSV remains separate (Section D).

| ID | Scenario | Expected result | Traceability |
|---|---|---|---|
| B11 | All applicable outcomes L0; no material problem | 0 priorities; no manufactured technical advice | D07 |
| B12 | Only an isolated L1 miss | Monitoring, no priority, retain official fail if present | D02 |
| B13 | Isolated severe miss and unrelated recurring L2/L3 performance problem | Select eligible recurring problem; isolated miss remains monitoring | D02 |
| B14 | One eligible distinct L2/L3 outcome | At most one priority, select it when its impact is established; never invent a second | D07 |
| B15 | Three eligible unrelated outcomes with explicitly ordered impact and no consolidation | Select top two, not three | D04,D07 |
| B16 | A has smaller normalized excess but explicitly greater actual performance impact than B | A ranks ahead of B | Q03,D04 |
| B17 | Comparable impact, unequal materiality | L3 before L2 | Step 3 |
| B18 | Comparable impact and materiality, explicit stronger intention relevance for B | B before A | Step 3 |
| B19 | Comparable impact, materiality and intention; explicitly comparable normalized severity-frequency evidence | Larger excess precedes smaller | Q05, Step 3 |
| B20 | Comparable impact and other ranking criteria equal; one consistency issue, one pattern issue | Consistency precedes Pattern | D04, Step 3 |
| B21 | Impact comparison unavailable; otherwise eligible cross-domain issues | Preserve eligible candidates, report unresolved ranking; no fixed weight or invented priority order | Q03 |
| B22 | Normal Shot; repeatable intended/non-imposed curve, accurate landing, no established efficiency issue | No mismatch solely because the shot is not straight | D03 |
| B23 | Normal Shot; apex differs from reference, distance/accuracy stable and no established inefficiency | Do not infer inefficiency or force priority solely from height difference | D03 |
| B24 | Explicit player intention mismatch, with existing valid assessment establishing materiality | Recognize the mismatch as an eligible performance problem, rank by approved hierarchy | D05 |
| B25 | Only club-delivery metric outside reference, no material performance issue | No performance priority solely for the technical abnormality | Step 1 |
| B26 | Same right miss represented by curve and landing problem with same objective | One consolidated candidate, retain both source descriptions and IDs, no duplicated outcome/shot counting | D01 |
| B27 | Low trajectory and short carry, with explicit compatible common improvement objective | Consolidate even without isolated causal proof | D01 |
| B28 | Two outcomes share Possible Factor but alignment unknown | Keep separate, no merge based on co-occurrence alone | Step 4 |
| B29 | Shared technical factor but conflicting improvement directions | Do not consolidate; veto conflicting focus for each priority | Steps 4–5 |
| B30 | Initial candidates A/B are duplicate objectives, C distinct, with explicit ordered impact | Consolidate A/B and keep C eligible; do not truncate to A/B before consolidation | D01,D07 |
| B31 | Same measured performance outcome and materiality with and without delivery/geometry data | Performance eligibility unaffected by missing technical evidence | D06 |
| B32 | Three physically relevant impact-factor candidates with explicit supported preference; no conflicts | At most two chosen; geometry not counted in this limit | Step 5 |
| B33 | Only one supported relevant impact factor | Do not invent a second | Step 5 |
| B34 | No confirmed factor, plausible competing physical explanations | Preserve eligible priority; show Possible Factors without claiming isolated cause | D06 |
| B35 | Strong evidence for an irrelevant factor versus weaker evidence for a physically relevant possible factor | Do not promote irrelevant factor merely for evidence strength; label relevant hypothesis appropriately | Step 5 |
| B36 | Related geometry factor and two impact factors | Geometry separate; no third impact-factor slot | Step 5 |

## C. Physics/API and non-regression cases

Use the existing V2-A modules and their documented input contracts. Do not duplicate or weaken their provenance rules.

| ID | Scenario | Expected result |
|---|---|---|
| B37 | Missing geometry; measured Attack Angle and Club Path; compatible approved range | Retain conditional inverse alternatives and provenance; no inferred quantity becomes measured |
| B38 | Missing impact/geometry data; ball-only problem | Keep performance eligibility and physically plausible possible factors; no fabricated technical measurements or numeric causal claims |
| B39 | Circular or non-independent data presented as evidence | No unsupported evidence promotion; preserve valid performance outcome |
| B40 | V2-A counterfactual shows changed vertical velocity or spin loft | Do not claim predicted carry/apex improvement or infer a guaranteed causal benefit |
| B41 | Conflicting face/reference convention or infeasible model | Preserve model status; do not force a focus or discard a valid priority because model evidence is missing |
| B42 | Input reordered, repeated evaluations of same fully resolved facts | Deterministic decisions and traceable shot IDs; no random or AI output |
| B43 | Existing baseline check | All existing tests, including 79 physics tests and 864 generated scenarios at baseline, continue to pass; no existing UI, benchmark, analysis flow or deployment changes |

## D. Explicitly unresolved end-to-end cases

These are review/blocker cases, NOT executable numeric expectations beyond what is stated. Codex must not invent thresholds to turn them green. Report them as unresolved with minimal concrete decision needed. If a case is already resolved by an existing approved assessment, document the source and preserve it.

| ID | Case | Missing decision |
|---|---|---|
| B44 | Raw CSV includes different outcome domains with different deviation units and comparable-looking excess scores | Approved per-outcome ratio/reference mapping and contextual cross-domain Performance Impact comparator |
| B45 | Fewer/more than ten valid ratios, including partial measurement coverage | Applicability/scaling of new Materiality Matrix; existing coverage logic alone does not authorize new counts |
| B46 | Partially overlapping shot groups and distinct outcomes, uncertain improvement alignment | Quantitative consolidation overlap and merged-materiality/ranking semantics |
| B47 | Multiple plausible technical factors with similar evidence, uncertain intervention size | Approved quantitative relevance/potential-impact comparison and intervention assumptions; no arbitrary weights |
| B48 | Complete tie after approved hierarchy, more candidates than remaining slots | Tie handling; deterministic serialization does not justify an arbitrary selection |
| B49 | Categorical shot intention/pattern or asymmetric outcome reference lacks numeric tolerance | Approved materiality mapping or explicit use of existing assessment, not a fabricated Deviation Ratio |

## Delivery expectations

- Add test IDs or equivalent descriptive names and link results to requirements. Report which cases are executable now and which depend on unresolved definitions.
- Test the confirmed ten-shot numerical algorithm directly; test ranking/consolidation/focus logic using explicit policy fixtures before attempting raw-data comparators.
- Preserve existing standards and all V2-A tests. Run `npm run check`, include CI and exact commit in a separate PR. No UI, deployment, new scientific benchmarks, fixed ranking weights or AI. Do not merge.
