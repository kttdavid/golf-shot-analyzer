# Golf Shot Analyzer — V2-B Priority Decision Specification v0.2

**Status:** Consolidated record of approved conversation decisions; reconstructed 2026-12-03. Not a previously committed or separately signed-off specification. The companion acceptance cases are derived from these decisions, not a previously approved test suite.
**Baseline:** main `192fbb869d9458da67d2f1edd108dd9fd483236c` (V2-A.1–A.5 merged).
**Scope:** standalone deterministic Priority Decision Engine. Product principles frozen. No AI, UI changes, deployment, parallel V1/V2 engines or new scientific benchmarks. Preserve existing Phase 1–3B behavior until integration is separately authorized; preserve existing tests and standards. Q06 (Direct/Linked/Intention Impact classification) was rejected; do not implement it.

## 1. Approved product decisions

| ID | Requirement |
|---|---|
| D01 | Consolidate related performance problems into one priority when their improvement objectives align. Do not produce a separate priority for every failing metric. |
| D02 | A single isolated miss can fail the official consistency assessment but normally belongs to Monitoring/Unusual Miss, not an automatic priority. Prioritize recurring problems. |
| D03 | For My Normal Shot, evaluate Accuracy, Repeatability and Trajectory Efficiency. Do not impose a straight, draw or fade shape. A height deviation alone does not establish trajectory inefficiency. |
| D04 | Performance Impact comes first. When impact is comparable, favor Consistency over Pattern under the approved ranking hierarchy. |
| D05 | Consider Performance Impact, Severity, Frequency and Player Intention. No fixed weighted aggregate score. |
| D06 | Use physics-based forward and reverse inference. Missing measurements or insufficient causal evidence do not suppress an otherwise valid performance priority. Retain physically plausible Possible Factors; never invent measurements or assert unsupported causes. |
| D07 | Return zero, one or two Performance Priorities. Never force two. |

## 2. Approved five-step decision process

### Step 1 — Problem Detection

Detect performance problems from existing shot assessment outputs, using the existing standards and intention context. Separate performance outcomes from technical factors.

Performance domains: Landing Accuracy; Carry Consistency; Ball Flight Repeatability; Trajectory Height; Distance Efficiency; Shot Intention Mismatch. These are conceptual domains, not a mandated new set of UI labels or thresholds. Use actual shot IDs and available valid measurements. Ball launch conditions (e.g. speed, launch direction, launch angle, spin axis, spin rate) bridge outcomes and delivery factors.

Only performance problems can become Performance Priorities. A non-reference technical value, or a technical consistency failure on its own, does not establish a performance problem. An explicit intention can make a measured mismatch relevant; Normal Shot must not impose a specific shape or unapproved height target. Do not infer a carry loss or trajectory inefficiency from height alone.

Official consistency assessment remains separate. For an existing mean-band standard, every valid shot must satisfy mean ± X, i.e. max(abs(x_i - mean)) <= X. X is a tolerance, not standard deviation or total range. Do not replace other existing metric-specific standards with a universal mean-band calculation. Preserve existing coverage, units, conventions and PASS/FAIL/insufficient-data rules; do not silently alter them. Missing values are not zero or passing shots.

### Step 2 — Materiality Assessment (Q01–Q05)

For an outcome with a defined nonnegative deviation from its applicable reference and a positive allowed deviation, use the normalized Deviation Ratio per shot:

`D_i = actual_deviation_i / allowed_deviation_i`

The numerator is the magnitude in the applicable direction or distance from the applicable reference; the denominator uses the same units. In a symmetric mean-band test it is `abs(x_i - mean) / X`. Do not take a signed residual as the magnitude or assume this formula defines a reference for every outcome. If the outcome lacks an approved mapping, valid reference, or positive denominator, leave the ratio unresolved; do not invent one.

Severity boundaries (approved):

| Severity | Ratio |
|---|---|
| Within Tolerance | D <= 1.0 |
| Minor | 1.0 < D <= 1.5 |
| Meaningful | 1.5 < D <= 2.0 |
| Severe | D > 2.0 |

Frequency for a ten-shot evaluation:

| Count | Band |
|---:|---|
| 0 | None |
| 1 | Isolated |
| 2–3 | Occasional |
| 4–7 | Recurring |
| 8–10 | Persistent |

Approved Materiality Matrix (Q04):

| Cumulative affected shots | Minor | Meaningful | Severe |
|---|---|---|---|
| 0 | L0 | L0 | L0 |
| 1 | L1 | L1 | L1 |
| 2–3 | L1 | L1 | L2 |
| 4–7 | L1 | L2 | L3 |
| 8–10 | L2 | L3 | L3 |

L0 = No material problem; L1 = Monitoring; L2 = Meaningful problem; L3 = Major problem. L2/L3 are eligible for priority consideration, not guaranteed selection. L1 is not eligible under the approved matrix. There is no approved isolated-miss exception threshold.

Mixed severity (Q05, Cumulative Severity Evaluation):

1. Count all shots with D > 1.0 (`nMinorOrAbove`).
2. Count all shots with D > 1.5 (`nMeaningfulOrAbove`).
3. Count all shots with D > 2.0 (`nSevere`).
4. Apply the matrix using each count in its corresponding column. Take the maximum of the three levels. Do not sum levels or classify all failed shots according to the single worst shot.

Normalized Excess Score (confirmed in Q05 example and subsequent Codex instructions):

`M = sum(max(0, D_i - 1)) / N`

N is the count of valid ratios in the evaluated set; for the approved complete ten-shot examples N=10. Include within-tolerance ratios as zero excess; do not average only failing shots. This score can support magnitude/frequency comparisons when actual impact is comparable. It does not define Performance Impact or override the materiality level, isolated-miss protection, or ranking hierarchy. No universal outlier cap or new score weighting was approved.

The approved count matrix is specified for ten evaluable shots. Non-ten-shot coverage, scaling/rounding, and missing-ratio handling for materiality eligibility were not approved. Existing upstream assessment coverage rules remain intact, but do not silently reinterpret this new matrix for incomplete sets. Report unresolved cases and retain upstream assessments. Do not treat an unresolved outcome as L0.

### Step 3 — Priority Ranking

Q03 selected C: Context-Based Performance Impact. Neither a fixed metric priority list nor sorting purely by normalized excess is approved.

Use the latest agreed layered ordering (not weighted addition):

1. Actual Performance Impact in the player's context.
2. Materiality Level.
3. Player Intention.
4. Severity × Frequency (use the approved normalized excess information as a supporting comparison when appropriate).
5. Consistency over Pattern as the tie-break when impact is comparable and other relevant comparisons do not distinguish the candidates.

The ordering refines the broad D04/D05 principles; earlier shorthand lists of severity/frequency/intention are not separate weighted schemes. Compare performance outcomes, not the number of measured technical factors or confidence in a causal explanation. Evidence strength belongs to Step 5.

Do not introduce fixed cross-domain weights, fixed accuracy-over-height ordering, a numerical impact-comparability threshold, or the rejected Q06 classification. A large ratio in one domain need not outrank a smaller ratio with greater actual performance impact elsewhere. When performance impact cannot be compared with approved information, leave the decision unresolved rather than claiming a defensible final ranking. The policy ordering can be implemented/tested with explicitly supplied comparison facts; a production derivation of those facts is not yet approved.

### Step 4 — Problem Consolidation

Merge by shared improvement objective, not by proof of common causation. Merge when at least one of these applies AND there is no conflicting improvement direction:

- Two descriptions refer to the same performance problem (e.g. right-curving miss and right landing miss when they describe the same event).
- Different outcomes have an aligned, plausible improvement objective (e.g. low trajectory and insufficient carry where available launch information supports the relationship).
- Physical or shot evidence supports a common technical improvement direction.

Do not merge merely because two metrics fail together, occur on the same shots, or share a generic Possible Factor. Keep separate when improvement objectives conflict or alignment is unresolved. Evidence of causal isolation is not required to merge duplicate outcomes. Physics compatibility should consider direction, plausible physical pathway, magnitude when known, and competing factors. Missing technical data alone is not grounds to discard an outcome.

Retain constituent problem IDs, affected shot IDs, original assessments and the reason for consolidation. Do not double-count the same underlying outcome/shot merely because it has multiple descriptions. Perform ranking on the resulting distinct improvement objectives before enforcing the final zero-to-two limit; the initial ranking must not prematurely discard candidates that might remain after consolidation. No quantitative overlap cut-off, merged-score formula or tie policy beyond the approved hierarchy has been set.

### Step 5 — Physics-Based Focus

For each selected performance priority, identify relevant technical factors using the existing V2-A physics modules and available shot observations. Evaluate Physical Relevance, Potential Impact, Evidence Strength and Improvement Alignment. Conflicting improvement direction vetoes a proposed focus for that priority. Strong evidence alone cannot make an irrelevant or low-impact technical factor a preferred focus. No fixed weights, quantitative relevance cut-offs or significance thresholds have been approved.

Six impact factors: Centeredness of Contact (impact height/offset); Club Path; Club Face (Face Angle); Attack Angle; Dynamic Loft; Club Speed. Derived supporting quantities (Face-to-Path, Spin Loft, Smash Factor) are not extra independent impact factors. Maximum two impact factors per priority; zero or one is allowed. Do not fill slots merely to reach two.

Four upstream Swing Geometry factors: Low Point Distance, Swing Direction, Swing Plane, Swing Radius. Present related geometry separately from the two-impact-factor limit. Missing geometry can be explored with conditional inverse solutions using approved references as assumptions, not measurements or universal limits. Preserve competing explanations, missing fields, constraints, provenance and model limitations. No invented reference range or inferred value presented as measured.

Evidence semantics (internal): O = measured observation; P = physically compatible possible explanation; A = comparison-supported association; I = isolated factor under supported conditions. These are semantic categories, not a new numerical score. Respect V2-A provenance, independent-input checks, frame, handedness, face-reference conventions and residual limitations. A measured abnormality is not automatically causal. Use the supported factor labels Primary Factor, Contributing Factors and Possible Factors; do not imply proven causation from P or A alone. Where classification is unresolved, preserve the weaker supported interpretation. A priority may remain without a confirmed technical factor. Missing impact or geometry measurements do not prevent physically plausible Possible Factors. Do not force a diagnosis when no plausible direction is established.

V2-A model constraints: D-Plane describes delivery-vector geometry; Swing Geometry tangent is planar and distance assumes a circular arc; residuals require compatible independent readings; inverse bounds are conditional and can be non-unique; counterfactuals report geometric/velocity response only. No invented ball-flight, carry, apex, collision or gear-effect coefficients/predictions. Vertical launch velocity change alone does not determine carry effect. Do not translate geometry sensitivity into guaranteed strokes/distance improvement.

## 3. Output and integration boundaries

The standalone engine should expose auditable structured results for detections, official assessment references, materiality, ranking rationale, consolidations, selected priorities (0–2), impact factors (0–2 per priority), separate geometry factors, missing inputs, unresolved comparisons, evidence and model assumptions. Exact API/field names are implementation choices, not approved UI requirements. Preserve original units and shot identity. Keep technical uncertainty separate from performance eligibility. Do not expose internal complexity by redesigning the UI during V2-B.

The existing app currently uses Phase 1, 2, 3A and 3B. V2-B is standalone; V2-C will integrate one decision engine into the existing UI, not run V1 versus V2 in parallel. No AI. Do not merge/deploy or alter production analysis now. Existing regression suites must continue to pass. New V2 behavior is not required to reproduce old priority decisions during future integration.

## 4. Explicitly unresolved quantitative decisions (do not invent)

- Per-domain deviation/allowed-deviation mapping where existing standards do not define it (e.g. outcome-level distance efficiency, categorical pattern/shape mismatch, asymmetric ranges). Existing benchmarks and units remain authoritative; do not add new values.
- Cross-domain Performance Impact comparison, comparability threshold, and exact implementation of intention comparisons where context is insufficient.
- Materiality count-matrix extension for fewer/more than ten evaluable shots or missing data; any exceptional treatment of an isolated miss beyond the approved matrix.
- Numeric consolidation overlap, physical magnitude cutoffs, aggregation and re-ranking of distinct constituent outcomes.
- Numerical factor ranking, evidence promotion beyond existing V2-A rules, maximum geometry count, intervention magnitudes, and selection among ambiguous competing scenarios.
- Exact tie handling when every approved comparison remains equal; do not introduce a disguised domain priority via alphabetical order. Stable serialization is allowed but is not a priority decision.

Implement confirmed portions and isolate unresolved decisions behind explicit input contracts/statuses. Do not report missing decisions as completed production behavior. Record concrete blockers, example input/output and the minimum decision needed. Do not add product principles. Any implementation convention not already approved must be documented as such for review.

## 5. Delivery

Use latest main and a separate V2-B branch. Read the existing V2-A API documentation and current assessment implementations. Add the companion acceptance tests, keeping derived policy tests separate from unresolved end-to-end rules. Run `npm run check`; preserve existing 79 physics tests and 864 generated scenarios (baseline counts, additional tests expected). Open a PR for independent review. Report completed, blocked and deferred cases, with exact commit and CI. No merge, deployment or UI changes.
