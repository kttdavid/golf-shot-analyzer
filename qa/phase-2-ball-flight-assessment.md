# Phase 2 Revision — Ball Flight Assessment

The CSV report exposes one entry per club in `audit.ballFlight` for later analysis. The existing official assessments, observations and priorities keep their current inputs and results. The player report and charts do not consume the new entries.

## Reused standards

| Channel | Existing reference and method |
| --- | --- |
| Start line | Official Start Direction consistency uses Mean ± Tolerance and the existing handicap-tier limit. Intended start and shot shape still use the existing shot pattern assessment. |
| Landing direction | Official Offline consistency uses Mean ± Tolerance, with the existing handicap-tier fraction of mean carry. Landing accuracy separately uses the existing per-shot corridor of ±5% of that shot's carry and the existing session coverage and pass standard. |
| Ball speed | Official consistency uses Mean ± Tolerance, with the established handicap-tier fraction of mean ball speed. |
| Carry distance | Official consistency uses Mean ± 5% of mean carry and the existing minimum coverage. |
| Apex | Official consistency compares maximum − minimum in feet to the same handicap-tier range. Existing club and club-speed apex references are unchanged. |
| Spin Axis side | Use the same inclusive neutral band (±1°) as the existing shot pattern. It is a direction classifier, not a tolerance for magnitude variation. |

Official consistency values come straight from `clubConsistency` and `ShotModel.evaluateConsistency`. The app's existing parser, `PriorityCsv` adapter and V2-A observation path supply normalized readings and provenance. This revision adds `ShotModel.assessBallFlight`, which assembles those results and uses the same numeric evaluator for descriptive statistics. The existing `Phase3A.lateralEvidence` supplies the tracked-curve or estimated-bend reading.

## Derived readings and limitations

| Channel | Assessment method, inputs and physical limits |
| --- | --- |
| Curve direction and magnitude | Keep verified tracked Curve and the existing estimated bend in separate series, both in yards. The estimate subtracts `carry × tan(start line)` from Offline, using positive carry, valid signed start line inside ±90°, and non-modeled Offline from the same shot. It measures endpoint displacement from the initial line at the carry distance, not an observed flight path. Direction is the signed result's side or zero. Magnitude is the absolute displacement. The existing landing result is attached per shot to show the outcome in context. The corridor is a landing standard, so it neither bounds Curve alone nor sets an Excessive/Insufficient Curve verdict. |
| Launch angle | Measure the session's actual Launch Angle in degrees. Pair same-shot Dynamic Loft, Attack Angle and Vertical Strike Location with their existing checks. The two delivery angles can change together while their difference stays constant. Neither their difference alone nor a handicap tolerance on one input implies a Launch Angle target. There is no approved collision model to turn the input tolerances into a universal launch tolerance. |
| Spin Axis | Describe signed axis and absolute magnitude separately. Attach same-shot Face to Path, Spin Loft and Horizontal Strike Location and their existing checks. Reuse a comparable V2-A D-Plane result when the approved delivery inputs and Spin Axis conventions support it. D-Plane calculates a signed tilt from the 3D cross product of clubhead travel and the face normal. A reported D-Plane Tilt is unnecessary. The V2-A comparison retains its physical coordinate frame and provenance. Legacy axis readings without a declared convention remain descriptive in the existing app frame. The model does not include a gear-effect term. Neither a residual nor the delivery tolerances establish an axis tolerance or cause. |
| Spin rate | Measure the session's Spin Rate in RPM and attach same-shot Spin Loft, Club Speed and Vertical Strike Location with their approved checks. These measurements give physical context but do not supply a universal degrees-to-RPM conversion. No RPM pass band is inferred. |

Descriptive continuous series report sample count, mean, minimum, maximum and total range. The existing standard four-reading minimum is used to report maximum deviation and mark coverage as descriptive. Sparse series still retain their available samples and statistics. Direction counts are available with sparse data as well. Missing and suspect readings are not imputed. Official results retain their original coverage rules. In app-normalized values, mirroring physical observations for a left-handed golfer yields the same relative direction counts. Comparable V2-A residuals retain physical direction.

## Handoff to a later phase

The owner-approved scope for future factor selection is recorded here. The table does not limit the calculation of underlying physics.

| Impact Factor | Directional | Height | Distance |
| --- | --- | --- | --- |
| Centeredness of Contact | Yes | Yes | Yes |
| Face Angle | Yes | No | Yes |
| Club Path | Yes | No | Yes |
| Dynamic Loft | No | Yes | Yes |
| Attack Angle | No | Yes | Yes |
| Club Speed | No | No | Yes |

Existing Swing Geometry remains Low Point Distance, Swing Direction, Swing Plane and Swing Radius. This revision supplies observations and supporting measurements only.

## Before and after examples

Synthetic CSV fixtures run through the production parser and report model.

| Fixture | Before | After |
| --- | --- | --- |
| Carry stays at 200 yd, Apex is 65–85 ft, mid handicap | Carry passes, Apex fails at a 20 ft range against 18 ft. | Same official results, available together in the audit. |
| Alternating Launch Angle and Spin Rate with constant app Spin Loft of 20° | Official Spin Loft consistency passes. Launch and RPM have existing outcome summaries. | Launch varies 12–20°, RPM varies 4,200–5,800, and each sample retains its own delivery readings and the same Spin Loft check. |
| Spin Axis alternates +2° and +8° | All readings stay on the same side under the existing shot classifier. | Same side counts with a separate 6° magnitude range and comparable V2-A records when the required inputs are available. |
| Four verified Curve readings and four eligible fallback readings | Existing flight-repeatability logic uses the tracked reading or the bend proxy. | Separate direction counts and magnitude ranges for each method, with the original per-shot landing result. |
