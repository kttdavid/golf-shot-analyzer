# Phase 3B evidence and QA

Issue #8 limits attribution to the priorities already selected by Phase 3A. Phase 3B takes that decision and the normalized measurements as read-only inputs. It returns the paired evidence, measured control values, competing factors, and any supported geometry for each selected priority. It has no effect on official findings or priority ranking.

## Sources and conventions

- **Golf Science Knowledge Base.pdf** supplies the six factors, the qualitative flight relationships, and context for club-specific reference ranges. Coaching reference ranges and hypotheses about swing mechanics do not determine an attribution.
- **Trackman Parameter Explanation**, supplied here as a DOCX, defines Face Angle and Dynamic Loft at the contact point, and defines Impact Height and Impact Offset on separate axes from the face centre. It describes three-dimensional Spin Loft and distinguishes instantaneous Club Path from fitted Swing Direction. The independent reviewer also cites a PDF of this title. The source available for this revision was the DOCX, alongside the separate geometric illustrations PDF.
- **Trackman_Geometric_Illustrations.pdf** illustrates the different measurement axes. The Low Point Distance page helps distinguish distance from the separate Low Point Height and Side fields. The fixture defines its own horizontal target-axis projection. Its equations do not reproduce TrackMan's internal estimator.

The evidence engine uses the normalized import units. The current CSV contract uses mph for speed, yards for carry and offline, feet for apex, degrees for angles, mm for impact coordinates, and inches for Low Point Distance and Swing Radius. Unit-qualified headers are preferable. The existing import accepts lateral feet and contextual signs such as `A/B` for Low Point and `T/H` for Impact Offset. An export with different units for a delivery field needs a supported header or conversion before comparison. Left-handed physical directions are mirrored into the existing analysis coordinates and displayed in physical directions. Toe/heel and before/after signs stay local to the shot.

Optional CSV `suspect_fields` entries can flag delivery or geometry readings for Phase 3B. A field-specific source column such as `swing_radius_source` also supports flags such as `misread`, `suspect`, or `modeled`. These flags affect evidence only. A CSV can declare `face_angle_reference=impact_location` for a local Face Angle. Comparisons involving a changing wood strike require that declaration because the measurement origin changes across the face. A local Face Angle on a different strike does not establish a common delivered face-center orientation.

## Three evidence levels

| Level | Evidence requirement |
| --- | --- |
| 1 · Observed Change | Record actual paired values for each trusted changed delivery channel. Include a single measured strike axis if its partner is missing. Observations can include differences within the baseline range and carry no attribution. |
| 2 · Supported Association | Require a resolved delivery departure beyond the observed baseline and its existing metric-specific coaching band, with sufficient coverage and a compatible, resolved same-shot flight response. Evaluate each candidate independently. Several factors can qualify when they change together. |
| 3 · Primary Impact Factor | Require two independent affected-versus-baseline pairs, a supported association, compatible face references, coverage and stable measured ranges for the other factors, and no supported competitor or contradicting matched comparison. One primary can qualify. Otherwise retain Not Determined and explain why. |

### Effect magnitude

The baseline envelope, decimal resolution, delivery magnitude and response corroboration are separate gates. The existing club and player-level Phase 2 delivery bands provide a conservative coaching screen outside the observed baseline range. Their use in this screen does not change the official verdict, estimate monitor repeatability, or establish how much a delivery variable caused the ball-flight result. An independent measured response must also depart from the corresponding baseline and agree with the club-specific relationship. Carry and apex require a measured ball-speed bridge or a linked change in launch and apex. Directional evidence requires a resolved start, spin-axis, or eligible lateral-route response.

For Club Speed the comparison uses the peer's actual Ball Speed divided by Club Speed. Multiplying by the affected Club Speed asks what Ball Speed would be at that same transfer ratio. The resulting interval reflects the readings' decimal resolution. A projected effect must exceed the measured Ball Speed baseline envelope. Primary Club Speed also requires overlap between the projection and the measured affected Ball Speed in both independent comparisons. In E2 the projection can support a partial speed contribution while strike is independently supported and the full response cannot be attributed to speed alone. This is a same-session comparison and supplies no universal transfer coefficient.

The two negative controls preserve the measurements of 108.00 → 107.98 mph or 0.00 → 0.02 mm alongside a large carry and ball-speed loss. These delivery changes cannot pass the effect gate. Their report retains the outcome and measurement difference for review. Geometry retains its own measured A/B evidence and stays outside the recommendation mechanism.

### Recommendation selection

Present the existing Phase 3A outcome first. Eligible recommendations need a supported association and an independently supported measurable improvement direction. Tie evidence is evaluated together. Rank non-provisional suggestions, independent pairs, controlled pairs, and corroborating responses before selecting up to two. There is no causal ranking based on raw numeric differences in different units. When a tied group exceeds the remaining capacity, keep its associations in Technical Analysis and use the outcome goal for the remaining focus.

- A directional recommendation requires a matching formal same-club Pattern finding and two independent comparisons that agree on direction. When no stable Phase 3A baseline exists, Phase 3B can use same-club shots that met the corresponding outcome for that pattern. Conclusions are confined to the observed peer range.
- Consistency language requires a relevant official Consistency finding and repeated evidence for the selected outcome. If a Pattern finding also applies, a combined recommendation requires additional variation within the affected pattern group itself in both the relevant delivery and flight response. A difference between the two groups alone gives no independent evidence for stabilizing.
- A single supported comparison, or evidence without a defensible formal direction, can appear as provisional monitoring. Missing, negligible, or unresolved evidence retains only the existing outcome goal and a comparable next-session measurement objective.

The default Player View shows recommendations, a measured reason and a next-session objective. The expanded Technical Analysis contains the underlying evidence, Primary status, competing factors, uncertainty, geometry and comparison coverage. Both views use the same decision and preserve the wording and order of the Phase 3A outcomes.

Use the Phase 3A club and baseline or the shots meeting the same shape goal. For repeatability, compare the two corroborated routes and the angular channels that met the existing Phase 3A separation rule. Either route can serve as the reference. Distinct affected shots and distinct reference shots are required for repeated support. A stable baseline field passes its existing Phase 2 benchmark on the baseline alone, with complete coverage for primary controls. A control value may differ from its selected peer and still fall within the stable session range. This range does not extend beyond observed values. Textual precision supplies a half-last-digit interval for qualifying departures and checking overlap among reported Face Angle, Club Path and Face-to-Path measurements. That interval models display rounding only. It does not estimate instrument accuracy or change the official result.

- **Strike and distance.** Preserve toe/heel and high/low independently and require both before calculating radial distance. A wood strike can support a trajectory association at stable Ball Speed when its vertical movement, measured Launch Angle and Apex are compatible, and observed Spin Rate is compatible when it changes. The test keeps both coordinates and the equal radial distance explicit. For irons, retain measured vertical changes while avoiding an assumed wood roll or gear-effect direction.
- **Direction.** Compare measured start in context of Face Angle, Club Path and available face reference. For a face-center measurement on a wood, the contact channel can supply a bulge-compatible start association. For local Face Angle, avoid assuming a face-center orientation. Compare heel/toe changes with measured Spin Axis and the flight route on woods. When comparing Face-to-Path with curvature, withhold contradictory angle channels. An estimated bend can provide a direction when Spin Axis is unavailable. An available Spin Axis that is steady or points elsewhere is kept distinct from the bend estimate.
- **Landing.** Report the projected start at carry distance, the measured Curve or an estimated lateral bend, and the measured landing coordinate. Projected start uses carry multiplied by the tangent of Launch Direction. Estimated lateral bend is the residual between landing and the start projection. These are geometric comparisons. They do not establish the aerodynamic cause.
- **Geometry.** Link Low Point, Swing Direction, Swing Plane and Swing Radius to measured same-shot delivery and flight. Level A requires two independent comparisons. Level B permits one credible pair. A radius outside the club's existing reference is withheld from the explanatory radius channel even without a source flag. This conservative credibility screen can withhold real but atypical radii. It leaves the measurements and official consistency verdict intact. A reference window or ideal arc alone cannot establish a geometry clue.

### Provisional numerical windows for professional review

These starting values describe maximum absolute affected-versus-reference differences for **control variables** in a future validation study. They are proposals requiring approval and are inactive in the engine.

| Control | Proposed review window | Validation intent |
| --- | --- | --- |
| Club Speed | ±2 mph | Test the speed control when comparing strike and delivered angles. |
| Attack Angle | ±1° | Separate vertical delivery from contact and loft in comparable clubs. |
| Dynamic Loft | ±1° | Test local loft repeatability at compatible strike positions. |
| Face Angle | ±0.5° | Compare readings measured using the same local or face-center convention. |
| Club Path | ±0.75° | Check repeatability of horizontal delivery within the same intended shot. |
| Impact Offset and Impact Height | ±2 mm per axis | Validate both coordinates independently, including equal-radius pairs. |

Characterize monitor repeatability, rounding, cross-channel dependence, and response sensitivity before activating any window. Test club class, speed range, and intended shot as separate strata. The baseline envelope is marginal per field and cannot exclude unmeasured conditions such as wind or lie. Club and player-level coaching bands are not experimentally validated impact-size cutoffs. They can conservatively withhold real effects that are smaller than the band. Real-session validation is pending. Evidence of a compatible relationship does not establish a swing cause.

## Corrected synthetic scenarios

The fixture code is in [phase3b-evidence.mjs](../scripts/fixtures/phase3b-evidence.mjs). These are software QA examples with declared simplified geometry and illustrative ball readings. They are neither measured sessions nor a complete golf-physics simulator.

| Case | Fixture construction | Expected Phase 3B result |
| --- | --- | --- |
| E1 | Driver at 108 mph. Near-centered comparison shots carry 248–252 yd at about 160 mph ball speed. Shots 9 and 10 contact 20 and 18 mm toward the toe at the same 4 mm height. They carry 217 and 223 yd at 147 and 149 mph ball speed. A synthetic 305 mm bulge and a compensating delivered face-center rotation hold local Face Angle at +0.2°. | Centeredness of Contact for Carry, with two independent comparisons. Recommend improving strike location consistency. |
| E2 | E1 with Club Speed also dropping to 102.5 and 103.5 mph on the two affected shots. | Not Determined. Contact and Club Speed both support consistency recommendations. |
| E3 | A 7 Iron at 80 mph. Baseline Attack Angle −3.4°, VSP 60°, radius 39.5 in, Club Path +0.1°. Affected shots are 61 and 57 ft high with Attack Angle −6.2° and −7.0° and lower loft. Swing Direction and Low Point come from the same inclined-arc model. | Not Determined for Height and Carry. Recommend Attack Angle and Dynamic Loft consistency. Low Point Distance has Level A evidence. |
| E4 | One 53 ft, 133 yd flight with Attack Angle −7.4°, lower loft, and the linked Low Point from the model. | Not Determined for Height and Carry. Provisional monitoring of Attack Angle and Dynamic Loft. Low Point Distance has Level B evidence. |
| E5 | E4 with the affected Swing Radius reading replaced by a 4 in value declared to be a misread. | Swing Radius is withheld. Provisional monitoring remains available. The independently corroborated Low Point Distance clue stays Level B. |

The Driver bulge assumes a cylindrical profile. Center face orientation equals local angle minus the model bulge angle `asin(horizontal offset / radius)`. It is fixture provenance only and is not used by the production analyzer. The inclined circular arc solves for the direction of the horizontal plane trace from the given Club Path, Attack Angle and VSP, then projects the lowest point relative to impact onto the target axis. This preserves the model's sign and position relationships without imposing an ideal arc on actual TrackMan readings.

## Revision regression examples

- Driver vertical strike changes from 8 mm high to 8 mm low at 160 mph Ball Speed and equal radial distance. Launch changes from 13.2° to 9.3°, and spin changes from 2,300 to 3,450 rpm. The Height priority supports Contact without requiring a loss in Ball Speed.
- Driver heel/toe changes from 12 mm toe to 12 mm heel at equal radius and stable Face-to-Path. Spin Axis and the landing route move right. Adding a more rightward Face Angle yields two supported associations and leaves Primary undetermined. The mirror checks use physical directions for the left-handed presentation.
- In the noisy Driver case, baseline Club Speed spans 107.91–108.14 mph and affected speeds are 108.02 and 108.06 mph. Attack Angle, loft, Face Angle and Club Path also vary within their stable baseline ranges. Contact is still supported as Primary. Changing affected speed to 108.20 mph leaves Contact supported while Primary becomes undetermined.
- Isolated short carry with speed and contact changes, conflicting Face-to-Path sign or magnitude, incomplete strike and delivery, unavailable club data, accurate landing with two routes, suspect and unflagged 4 in Swing Radius, and reordered input all have regression coverage.

### Bilingual report comparison

E2 previously grouped Contact and Club Speed as unverified potential factors. The revised report keeps the carry priority and shows the observations and support separately.

| | English | Traditional Chinese |
| --- | --- | --- |
| Before | Primary Impact Factor: Not Determined. Potential factors, unverified: Centeredness of contact, Club speed. | 主要影響因素：尚未確定。尚未驗證的可能因素：擊球點接近桿面中心的程度、桿頭速度。 |
| Measured differences | Horizontal strike spot 0 mm → 18 mm, Club speed 108 mph → 103.5 mph, Ball speed 159.8 mph → 149 mph, Carry distance 249 yd → 223 yd. | 水平擊球點 0 毫米 → 18 毫米、桿頭速度 108 英里／小時 → 103.5 英里／小時、球速 159.8 英里／小時 → 149 英里／小時、飛行距離 249 碼 → 223 碼。 |
| Supported associations | Centeredness of contact and Club speed (Ball speed, Carry distance). | 擊球點接近桿面中心的程度、桿頭速度（球速、飛行距離）。 |
| Attribution and uncertainty | Primary Impact Factor: Not Determined. Several factors changed together. These comparisons cannot isolate their contributions. | 主要影響因素：尚未確定。多項因素同時改變，這些對照無法分辨各自的影響。 |

| Layer | English | Traditional Chinese |
| --- | --- | --- |
| E2 Player View | Improve strike location consistency. Improve club speed consistency. | 提高擊球位置的一致性。提高桿頭速度的一致性。 |
| E2 Technical Analysis | Primary Impact Factor: Not Determined. Several factors changed together. These comparisons cannot isolate their contributions. | 主要影響因素：尚未確定。多項因素同時改變，這些對照無法分辨各自的影響。 |

## Patterns with few or zero on-goal shots

Relative analysis prefers trusted shots that met the same goal. Coverage is evaluated separately for each factor: two distinct affected shots and two distinct on-goal peers must form two disjoint pairs with the factor and relevant ball-flight channels present on the same shots. For example, Dynamic Loft needs Launch Angle and Apex, and complete strike coordinates cannot fill a gap in those readings. Coverage is separate from evidence that the effect is material or physically compatible. A complete comparison with a contradictory response keeps that contradiction.

If a formal Phase 3A Pattern lacks that coverage for a factor, Phase 3B keeps eligible on-goal peers for that factor and can supplement them with closer misses. It prefers the largest resolved gap that meets the existing Phase 3A meaningful-deviation scale and leaves enough comparable pairs. Identical or resolution-overlapping outcomes do not create a better group. Technical Analysis labels which factors use closer misses, even when other factors use the successful shots. Target-guided comparisons cannot establish Primary.

If no comparison supports a factor, the report still gives a directional flight objective where an approved goal exists. Apex uses the existing club and Club Speed table, indexed at the recorded speed, with measured Ball Speed shown as separate context. A more favorable launch and apex group must have comparable measured Ball Speed before attributing the difference to a delivery variable other than speed. Start uses the selected straight-shot goal and its existing ±0.5° start band. Landing uses the carry-adjusted corridor. These outcome references do not define ideal Dynamic Loft, Attack Angle, Face Angle or Club Path.

A narrowly scoped no-peer recommendation can guide face direction for an existing formal straight-start pattern. The evaluated misses must have reliable Face Angle, Path, Launch Direction and complete strikes within the existing club strike reference. Launch must be meaningfully off the intended start, face and start must point to the same side, and the measured path must be inside the intended start band. The path condition limits competing explanations and supplies no universal ideal Club Path. The recommendation has no numeric Face Angle target. Draw and Fade intentions do not inherit this straight-start rule.

### Directional magnitude screen

The supplied TrackMan parameter explanation places launch closer to the local Face Angle than the club path under the usual horizontal relationship. The screening range extends from the face to the midpoint between face and path. That midpoint is the equal-distance boundary and supplies no fixed response coefficient. Reported decimal intervals expand the candidate envelope so plausible rounding can overlap. The screen is used for known non-wedge clubs when local face orientation is declared or the strike is known to be within the existing reference and the source does not declare a conflicting face convention. It withholds strong directional attribution for a measured start outside that envelope. With missing inputs or face-center readings on an off-center strike, the local start mechanism remains unverified. Independent, measured curvature evidence can still be assessed where it is compatible.

The +4.5° face and +0.1° path with a +35° measured start fixture remains a measured conflict and gets a flight objective. It receives no supported directional association, Primary, or factor recommendation. The same interpretation holds when mirrored.

| Session | Reference and recommendation type |
| --- | --- |
| Eight low misses, two successful height shots | Comparison-supported Dynamic Loft direction, using the on-goal shots. |
| Four shots at 45 ft, four at 63 ft, two at 90 ft with centered strike and missing Dynamic Loft or Launch Angle | Target-guided Dynamic Loft increase. The comparison uses four disjoint 45 ft versus 63 ft pairs. Primary stays Not Determined. |
| On-goal comparison coverage exists, but the evidence supports no factor | The approved directional ball-flight objective remains visible in both languages. |
| Nine low misses, one successful height shot | Provisional monitoring when the single comparison supports it, with no Primary. |
| Ten low misses, with meaningful better/worse groups | Target-guided Dynamic Loft direction where resolved launch and apex move with loft at comparable Ball Speed. The better shots remain misses. |
| Ten low misses with no meaningful variation or missing delivery | Ball-flight-only. Raise apex toward the existing 75 ft lower edge at 80 mph in the 7-Iron fixture. |
| Ten meaningful right starts with a compatible straight-shot context | Target-guided face direction. Objective is the existing straight start band, with no numeric face target and no Primary. |

No new numeric comparison window or instrument-accuracy setting is activated. A launch outside the model's applicability can leave a real relationship unresolved. The source envelope, rounding treatment, and use of empirical closer misses require real-session validation alongside the previous proposed windows.
