# Phase 3A Revision — Ball Flight Problem Detection

Baseline `4dabd925f401a5e1b7102b2cc097f1f5947227e0`.

The existing CSV analysis emits `performanceProblems` with `directional`, `height`, or `distance` categories. Each finding has a kind, an assessment, participating shot IDs, and supporting evidence. `audit.ballFlight` retains the Phase 2 measurements. Per-club Driver comparisons and unselected findings are in `audit.decision.detected`. Existing Goal Match summaries, formal findings and shot references remain available.

| Area | Detection and supporting evidence |
| --- | --- |
| Start Line | Reuse official Mean ± Tolerance to identify inconsistency. Existing material launch separation corroborated by lateral data also contributes to the Start Line finding. Explicit Straight uses the existing neutral window and formal pattern rules. For requested Draw or Fade, Hook or Slice with the requested curve side is a start-line mismatch under the existing shape classifier. Normal Shot establishes no intended shape. |
| Curve Direction | Reuse the existing groups, required coverage and non-neutral Spin Axis signs. The paired groups must have materially separated axes and their opposite curve displacement signs must agree, using a single verified method within each comparison. With enough tracked Curve data, opposite-side groups can also qualify when each median displacement reaches the existing 5%-of-reference-carry bend threshold. Nearly straight left/right signs alone do not establish inconsistency. |
| Curve Magnitude | Compare absolute median displacement. For corroborated angular groups, require the existing Spin Axis separation and a magnitude difference at least as large as the existing bend threshold. Verified tracked data can establish magnitude variation directly when the low and high magnitude groups meet the same coverage and displacement thresholds. Tracked and estimated results remain separate. |
| Curve and shape intention | Preserve the actual explicit target, original Goal Match coverage and formal Pattern findings. Keep shape mismatch and its available start-line or curve-side breakdown. A categorical mismatch has no automatic high materiality. |
| Landing Direction | Keep the per-shot ±5% of carry corridor and repeat-side Pattern rules. Separately report an official Offline consistency failure, including sessions whose shots are on target. The related Start Line, Spin Axis, and measured or estimated Curve records are keyed to their shots. Shared shot groups establish possible alignment of objectives, not a shared cause. |
| Apex | Use the existing club/speed reference, explicit height intention and Apex range tolerance. The official maximum − minimum failure creates an Apex inconsistency finding regardless of Carry or Height Intention. For Normal Shot, a repeated meaningful excursion outside the club reference is identified as reference-only. No loss of carry or efficiency is inferred from Apex. |
| Carry | Reuse official Mean ±5% and the existing per-shot deviation ratios, coverage, excess-yard calculation and V2-B materiality. |
| Driver energy transfer | Recompute Smash Factor from the paired observed Ball Speed and Club Speed. Both ends of the existing 1.45–1.50 band are inclusive. The pattern label needs existing minimum coverage and strictly more than 70% of eligible shots below the band. Covered non-persistent shortfalls also enter materiality as observed shortfalls. Low Club Speed is not a failure by itself. Above-reference readings remain descriptive. |
| Driver ball-flight efficiency | Compare observed Carry for shots with exactly the same recorded Ball Speed and complete Launch Angle and Spin Rate. Compare to two longer peers at that speed. Each peer must differ in a launch condition and exceed the shorter shot by the existing meaningful Carry criterion. At least two shorter shots and existing session coverage establish a repeated observed shortfall. The result is relative to recorded peers, with no aerodynamic prediction, launch target, spin target or estimated yards lost. Covered observations exceeding the 5% reference band enter materiality. Without adequate comparable data, retain descriptive readings. |

Curve estimates use the existing start-to-landing displacement method. The prior aggregate repeatability measurement remains available for audit. It feeds Start Line, Curve and Landing Direction findings without a separate priority domain.

## Priority materiality and constituent handoff

Carry and Landing Accuracy keep their approved materiality and comparable yard-excess inputs. A structured `LANDING_ACCURACY` finding records usable shots outside the per-shot corridor, with their shot IDs and deviations, independently of formal Pattern and Offline Consistency. This permits a material priority even when the official Offline mean-band check passes.

An official Start Line or Offline mean-band failure supplies `abs(reading − official mean) / official tolerance` for each usable shot. The adapter reconstructs the official decimal mean from its own population and excludes unusable readings from the per-shot ratios. Existing minimum coverage and V2-B severity/frequency rules apply. No yard-excess proxy is assigned to degrees or to spread around the mean Offline. Standalone measured excess supplies evidence of impact within that dimension. Cross-domain ordering still requires comparable impact under V2-B.

Landing accuracy, Offline spread, Start Line, Curve, and intention can share a priority when the contributing records are tied to common affected shots or the same evidenced comparison route. The adapter supplies complete alignment relationships for the supported group. Each member retains its assessment, IDs and evidence in `audit.decision` and selected priorities expose the underlying records in `constituentProblems`. Independent routes remain separate. A shared grouping does not establish a common physical cause.

Repeated Driver carry shortfall is linked to Carry Consistency only if its independently validated cohort matches the shots below the official Carry band. The linked candidate keeps Carry's approved materiality and yard-excess value. Energy Transfer remains separate and records the shortfall in observed ball speed relative to the approved lower Smash Factor bound at that shot's club speed.

## Approved materiality mappings

| Finding | Ratio | Evaluation population |
| --- | --- | --- |
| Apex spread | Observed total Apex Range ÷ approved Apex Range. | One official Total Range assessment for this session. |
| Curve direction | Absolute difference between signed median displacements ÷ (5% × reference Carry). | One comparison of the detected directional groups. |
| Curve magnitude | Absolute difference between the two median absolute displacements ÷ (5% × reference Carry). | One comparison of the detected magnitude groups. |
| Driver energy transfer | 1 + max(0, 1.45 − observed Smash Factor) ÷ 0.05. | All eligible paired measured speeds, including shots inside or above the existing 1.45–1.50 band with ratio 1. |
| Driver flight efficiency | max(0, reference Carry − actual Carry) ÷ (5% × reference Carry). | Only shots at the same recorded Ball Speed with valid measured data and two distinct comparable references. The reference Carry is the shorter of the two longest peers. Valid within-band comparisons count. Reference shots cannot compare against themselves. |

Apex and Curve use the session-level bands L0 at or below 1, L1 above 1 through 1.5, L2 above 1.5 through 2, and L3 above 2. Neither Apex nor Curve uses a synthetic per-shot frequency. An Apex pass does not emit an Apex problem. When both Curve aspects are present, each retains its own ratio and materiality. The Curve candidate uses the higher result and does not add the scores together.

Driver findings use the existing V2-B Severity × Frequency Matrix. A recorded shortfall is distinct from a persistent pattern, and a covered set can contain valid comparisons at or below the allowed threshold. For both Driver measures, the ratio indicates observed performance relative to the stated reference. It is not a prediction of maximum distance or a claim about a technical cause.

The adapter retains observed performance evidence required for selection. Apex can show measured height inconsistency when usable measurements corroborate the official failing range. Tracked Curve can show changes directly, and proxy-only Curve can share an evidenced landing objective. Paired ball-speed shortfalls provide Driver energy-transfer evidence. A repeated same-speed carry shortfall provides Driver flight-efficiency evidence. The V2-B order remains unresolved when independently eligible outcomes cannot be compared under its existing policy. No cross-unit proxy, new weights, or extra priority slots are assigned.
