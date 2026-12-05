# Golf Shot Analyzer — V2-B Acceptance Cases v0.2

Companion to `V2-B-Priority-Decision-Specification-v0.2.md`.

**Status:** Acceptance cases derived from approved product rules and examples. They were not individually approved as a test suite in the conversation. No new product principles or numerical thresholds are implied. Use synthetic fixtures, not claimed measured TrackMan sessions. Exact API names and fixture structure are implementation choices. The Bxx IDs below are new identifiers for traceability, not previously approved test IDs.

**Owner update:** Section D now specifies the approved B44–B49 tests. The original supplied matrix is retained in Git at `217539e`.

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

**B10 — Invalid or absent ratio denominator.** An absent, zero or invalid allowed deviation, or missing measurement, does not produce an infinite score, fabricated zero, pass or L0. Preserve upstream status and report unresolved evaluation. Use the valid denominator when original coverage passes, including non-ten-shot sets. Return insufficient coverage otherwise. Invalid supplied ratio rows remain unresolved.

## B. Policy acceptance cases with explicit context inputs

These tests isolate approved decision logic. Supply existing assessment outputs, ten-shot ratios where applicable, and explicit comparison/alignment facts as test fixtures. Do not treat supplied relative impact or alignment facts as a new production scoring or inference algorithm. Section D also verifies the standalone adapter against normalized inputs from the existing CSV assessment path.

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
| B21 | Impact comparison unavailable for two independently qualified cross-domain issues. Also exercise more than two qualified issues and a materially eligible issue without impact evidence. | Select the two qualified issues without ordinal ranks, equal-standing claims or a choice. When too many qualified issues compete for open slots, preserve unresolved selection. Exclude an issue without established impact from slot allocation. | Q03, D07 |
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

The final standalone CSV fixtures also check all four geometry parameters with a declared phase, left-handed sign conversion, device-calculated versus measured provenance, missing and unverified geometry, conflicting duplicate annotations, and competing inverse branches and data-supported Possible Factors when Phase 3B establishes no association.

## D. Owner-approved B44–B49 acceptance cases

| ID | Input | Expected |
| --- | --- | --- |
| B44 | Existing 7 Iron CSV path. Five shots at 180 yd Carry / 25 yd Offline, five at 220 yd / zero Offline. Also test missing Offline on one shot and a decimal Landing boundary. | Carry ratios are 2. Landing ratios are 25/9 and zero. Same-scope excess proxies are 10 yd and 8 yd respectively, so Carry ranks first. Different valid populations leave the automatic comparison unresolved. Boundary ratio remains 1. |
| B45 | Nine qualifying Carry readings, four Carry readings in ten accepted rows, and frequencies at 1, 30% and 70% and immediately beyond. | Existing coverage gates remain. Apply exact count fractions independently to cumulative severity counts. A single affected shot is always Isolated. |
| B46 | Partially overlapping aligned L2 and L3 objectives, and the existing assessment output showing Landing misses associated with one repeatability wing. | Consolidate before ranking, deduplicate affected IDs, keep constituent judgments and use the highest known level. Keep unresolved observations unresolved within the group. No added scores. |
| B47 | Existing Phase 3B two-factor association fixture with two severe Carry misses and no relative factor preference. Also test a supported directional Height comparison with an actual measured same-club peer. | Return up to two impact factors unranked, keep geometry separate, and withhold arbitrary intervention magnitudes. A supported counterfactual uses the observed peer's input value and reports only available V2-A model changes. |
| B48 | One established leader, then two candidates tied for one remaining slot. Compare genuinely broader supported evidence and repeated IDs. | Retain the leader and expose the tied candidates and remaining slot. Deduplicate benefit references. No made-up order or third selection. |
| B49 | Six of ten requested Draws with accurate landing, and ten 74.9 ft Apex readings against the 75–100 ft Medium band. | Preserve categorical Goal Match, Pattern, available observed deviation and official consistency. Keep materiality unresolved without an approved mapping. Do not make mismatch alone L2/L3. |

## Delivery expectations

- Add test IDs or equivalent descriptive names and link results to requirements. Report which cases are executable now and which depend on unresolved definitions.
- Test the confirmed ten-shot numerical algorithm directly; test ranking/consolidation/focus logic using explicit policy fixtures before attempting raw-data comparators.
- Preserve existing standards and all V2-A tests. Run `npm run check`, include CI and exact commit in a separate PR. No UI, deployment, new scientific benchmarks, fixed ranking weights or AI. Do not merge.
