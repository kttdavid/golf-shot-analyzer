# Golf Shot Analyzer — V2-B Priority Decision Specification v0.2

**Status:** Consolidated record of approved conversation decisions; reconstructed 2026-12-03. Not a previously committed or separately signed-off specification. The companion acceptance cases are derived from these decisions, not a previously approved test suite.
**Owner update:** B44–B49 decisions are incorporated below. The original supplied specification is preserved in Git at the documentation commit `217539e`.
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
| D07 | Select up to two qualified Performance Priorities. When the qualified set fits, select every qualified problem even if their order is undetermined. |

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

Frequency uses the number of valid evaluable shots for this outcome. Retain the existing minimum and coverage requirements. Apply each band independently to each of the three cumulative counts:

| Count | Band |
|---:|---|
| 0 | None |
| 1 | Isolated |
| At least 2 and at most 30% | Occasional |
| Over 30% through 70% | Recurring |
| Over 70% | Persistent |

Approved Materiality Matrix (Q04):

| Cumulative affected shots | Minor | Meaningful | Severe |
|---|---|---|---|
| 0 | L0 | L0 | L0 |
| 1 | L1 | L1 | L1 |
| Occasional | L1 | L1 | L2 |
| Recurring | L1 | L2 | L3 |
| Persistent | L2 | L3 | L3 |

L0 = No material problem; L1 = Monitoring; L2 = Meaningful problem; L3 = Major problem. L2/L3 are eligible for priority consideration, not guaranteed selection. L1 is not eligible under the approved matrix. There is no approved isolated-miss exception threshold.

Mixed severity (Q05, Cumulative Severity Evaluation):

1. Count all shots with D > 1.0 (`nMinorOrAbove`).
2. Count all shots with D > 1.5 (`nMeaningfulOrAbove`).
3. Count all shots with D > 2.0 (`nSevere`).
4. Apply the matrix using each count in its corresponding column. Take the maximum of the three levels. Do not sum levels or classify all failed shots according to the single worst shot.

Normalized Excess Score (confirmed in Q05 example and subsequent Codex instructions):

`M = sum(max(0, D_i - 1)) / N`

N is the count of valid ratios in the evaluated set; for the approved complete ten-shot examples N=10. Include within-tolerance ratios as zero excess; do not average only failing shots. This score can support magnitude/frequency comparisons when actual impact is comparable. It does not define Performance Impact or override the materiality level, isolated-miss protection, or ranking hierarchy. No universal outlier cap or new score weighting was approved.

An eligible nine- or eleven-shot set uses its own valid denominator. Compare the exact count fractions, without rounding or padding. Missing readings are excluded from a valid evaluable population, and insufficient coverage or invalid ratio inputs retain unresolved materiality and the upstream assessment.

Approved numeric adapters:
- Carry Consistency uses `abs(carry − official mean carry) / official tolerance` within the existing club and accepted-shot assessment scope.
- Landing Accuracy uses `abs(offline) / (0.05 × shot carry)` for each valid same-shot pair. Preserve signed direction separately. Offline Consistency around mean offline remains a separate official assessment.
- Preserve Goal Match and Pattern for categorical or asymmetric outcomes. Show existing quantitative deviation evidence and performance consequence separately. A categorical mismatch does not automatically create L2/L3. Where an approved quantitative mapping is unavailable, the materiality result remains unresolved.

### Step 3 — Priority Selection and Ranking

Apply selection to distinct objectives after consolidation. A problem qualifies only with L2 or L3 materiality and established performance impact. Material findings that lack impact evidence remain available for review and do not consume a slot.

- Select none when zero qualify, the sole problem when one qualifies, and both when two qualify.
- Apply the existing ranking criteria to a selected pair. When they establish an order, retain that order. When the criteria establish a genuine tie, keep equal standing. When they do not establish an order, return both with `rank: null` and `rankStatus: "UNORDERED"`. Keep the comparison order unknown and do not represent the pair as a tied tier or expose a player choice.
- When more than two qualify, use the existing V2-B comparison and selection-boundary rules. An unresolved comparison or conflict that prevents choosing among competing objectives remains unresolved. A genuine tie that crosses the boundary still offers a choice for the remaining slots.

This changes the previous behavior for a pair such as Driver Carry Consistency versus Energy Transfer. When both qualify, they now fill both slots even though their performance impacts have no approved cross-domain comparison. Their original assessments, evidence and constituent IDs remain available.

Q03 selected C: Context-Based Performance Impact. Neither a fixed metric priority list nor sorting purely by normalized excess is approved.

Use the latest agreed layered ordering (not weighted addition):

1. Actual Performance Impact in the player's context.
2. Materiality Level.
3. Player Intention.
4. Severity × Frequency (use the approved normalized excess information as a supporting comparison when appropriate).
5. Consistency over Pattern as the tie-break when impact is comparable and other relevant comparisons do not distinguish the candidates.

The ordering refines the broad D04/D05 principles; earlier shorthand lists of severity/frequency/intention are not separate weighted schemes. Compare performance outcomes, not the number of measured technical factors or confidence in a causal explanation. Evidence strength belongs to Step 5.

For contextually comparable distance outcomes, Performance Impact uses mean positive excess in yards, `mean(max(0, deviation − allowed deviation))`, over all evaluable shots. The standalone adapter requires the same club and the same evaluated shot population for the automatic Carry/Landing comparison. Preserve the numerator, denominator, source and population for review. The yard proxy does not estimate strokes or apply to incompatible domains. When the context is incompatible, supplied approved comparisons may still apply, or the rank remains unresolved.

When the hierarchy ties, recheck approved consolidation. Consider broader measured and physically supported benefits without double-counting duplicate evidence. The standalone policy recognizes strictly broader supported coverage through a strict superset of distinct linked objectives, without any magnitude bonus. If a tier still crosses the slot boundary, return its candidates and remaining slots for coach/player selection. A tied tier that fits may be returned without internal ranks. Stable IDs serialize results and do not choose among ties.

### Step 4 — Problem Consolidation

Merge by shared improvement objective, not by proof of common causation. Merge when at least one of these applies AND there is no conflicting improvement direction:

- Two descriptions refer to the same performance problem (e.g. right-curving miss and right landing miss when they describe the same event).
- Different outcomes have an aligned, plausible improvement objective (e.g. low trajectory and insufficient carry where available launch information supports the relationship).
- Physical or shot evidence supports a common technical improvement direction.

Do not merge merely because two metrics fail together, occur on the same shots, or share a generic Possible Factor. Keep separate when improvement objectives conflict or alignment is unresolved. Evidence of causal isolation is not required to merge duplicate outcomes. Physics compatibility should consider direction, plausible physical pathway, magnitude when known, and competing factors. Missing technical data alone is not grounds to discard an outcome.

Retain constituent problem IDs, affected shot IDs, original assessments and the reason for consolidation. Do not double-count the same underlying outcome/shot merely because it has multiple descriptions. Apply selection and ranking to the distinct improvement objectives after consolidation. Use the highest available constituent Materiality Level. Preserve each constituent level, including unknown levels, and each source assessment. Preserve distinct affected shot IDs. Do not sum impact or normalized excess. Keep an individual proxy traceable to its source. When several constituent proxies disagree, the standalone group leaves the common impact comparison unresolved.

### Step 5 — Physics-Based Focus

For each selected performance priority, identify relevant technical factors using the existing V2-A physics modules and available shot observations. Evaluate Physical Relevance, Potential Impact, Evidence Strength and Improvement Alignment. Conflicting improvement direction vetoes a proposed focus for that priority. Strong evidence alone cannot make an irrelevant or low-impact technical factor a preferred focus. No fixed weights, quantitative relevance cut-offs or significance thresholds have been approved.

Six impact factors: Centeredness of Contact (impact height/offset); Club Path; Club Face (Face Angle); Attack Angle; Dynamic Loft; Club Speed. Derived supporting quantities (Face-to-Path, Spin Loft, Smash Factor) are not extra independent impact factors. Maximum two impact factors per priority; zero or one is allowed. Do not fill slots merely to reach two.

Four upstream Swing Geometry factors: Low Point Distance, Swing Direction, Swing Plane, Swing Radius. Present related geometry separately from the two-impact-factor limit. Missing geometry can be explored with conditional inverse solutions using approved references as assumptions, not measurements or universal limits. Preserve competing explanations, missing fields, constraints, provenance and model limitations. No invented reference range or inferred value presented as measured.

Two supported impacts may both be selected without internal precedence when the available slots fit. When several compete and a supported subset cannot be determined, retain the unranked candidates. Supply one measured, trustworthy same-player, same-club peer value from an applicable existing comparison when running a directional counterfactual. Keep the selected peer and factor bounds traceable, and leave unsupported intervention values open.

Evidence semantics (internal): O = measured observation; P = physically compatible possible explanation; A = comparison-supported association; I = isolated factor under supported conditions. These are semantic categories, not a new numerical score. Respect V2-A provenance, independent-input checks, frame, handedness, face-reference conventions and residual limitations. A measured abnormality is not automatically causal. Use the supported factor labels Primary Factor, Contributing Factors and Possible Factors; do not imply proven causation from P or A alone. Where classification is unresolved, preserve the weaker supported interpretation. A priority may remain without a confirmed technical factor. Missing impact or geometry measurements do not prevent physically plausible Possible Factors. Do not force a diagnosis when no plausible direction is established.

V2-A model constraints: D-Plane describes delivery-vector geometry; Swing Geometry tangent is planar and distance assumes a circular arc; residuals require compatible independent readings; inverse bounds are conditional and can be non-unique; counterfactuals report geometric/velocity response only. No invented ball-flight, carry, apex, collision or gear-effect coefficients/predictions. Vertical launch velocity change alone does not determine carry effect. Do not translate geometry sensitivity into guaranteed strokes/distance improvement.

## 3. Output and integration boundaries

The standalone engine should expose auditable structured results for detections, official assessment references, materiality, ranking rationale, consolidations, selected priorities (0–2), impact factors (0–2 per priority), separate geometry factors, missing inputs, unresolved comparisons, evidence and model assumptions. Include tied candidates, remaining slots, unranked factors, monitoring records and assessment coverage. Distinguish satisfactory evaluated performance, insufficient evidence and unresolved selection. Exact API/field names are implementation choices, not approved UI requirements. Preserve original units and shot identity. Keep technical uncertainty separate from performance eligibility. Do not expose internal complexity by redesigning the UI during V2-B.

The existing app currently uses Phase 1, 2, 3A and 3B. V2-B is standalone; V2-C will integrate one decision engine into the existing UI, not run V1 versus V2 in parallel. No AI. Do not merge/deploy or alter production analysis now. Existing regression suites must continue to pass. New V2 behavior is not required to reproduce old priority decisions during future integration.

## 4. Quantitative limits retained after the owner update

- No new mapping from shape, asymmetric height goals, group-level repeatability or efficiency to a per-shot ratio or automatic materiality level. Preserve the existing findings.
- Incompatible impact contexts remain unranked without an approved comparison. A consolidated objective with conflicting constituent yard proxies has no combined score.
- There is no new quantitative overlap cutoff or numerical factor preference. Observationally supported benefits remain conditional, and insufficient or conflicting technical evidence can leave factors unranked.
- Intervention values require suitable observations and existing standards. No synthetic improvement magnitude, guaranteed flight effect or causal isolation is inferred by the adapter.

## 5. Delivery

Use latest main and a separate V2-B branch. Read the existing V2-A API documentation and current assessment implementations. Add the companion acceptance tests, keeping derived policy tests separate from unresolved end-to-end rules. Run `npm run check`; preserve existing 79 physics tests and 864 generated scenarios (baseline counts, additional tests expected). Open a PR for independent review. Report completed, blocked and deferred cases, with exact commit and CI. No merge, deployment or UI changes.
