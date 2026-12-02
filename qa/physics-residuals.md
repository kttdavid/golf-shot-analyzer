# V2-A.3 Physics Residual Analysis

Load the standalone D-Plane and Swing Geometry scripts, then `public/physics-residuals.js`. Call `window.PhysicsResiduals.analyze({ handedness, frame, dPlane, swing, measurements })` once per shot. All input records are read-only. The production report and priority engine do not load this module.

- `frame` defaults to `physical` (X target-right, Y forward, Z up). Use `app_normalized` for app-normalized inputs and supply `handedness`. The swing model requires `left` or `right` in either frame. Vertical angles and signed target-forward length do not flip.
- `dPlane` takes `clubPath, faceAngle, attackAngle, dynamicLoft, faceReference`, with degree values and the face reference for both face angles. Supply the model inputs explicitly.
- `swing` takes `swingDirection, swingPlane` in degrees, optional `swingRadius, lengthUnit`, and either `phase` in degrees or an explicit `anchor` of `attackAngle`, `clubPath`, or `lowPointDistance`. The anchor comes from the corresponding verified measurement in this same call. An explicit phase can declare `phaseDependsOn` with any measurement keys already used to infer it. A reading used to establish the model or its phase cannot validate itself. The low-point anchor requires a radius and length unit. Multiple model solutions are retained with their phases; no single residual is selected from them.
- `measurements` is keyed by metric. Each reading is `{ value, unit, convention, provenance, source?, frame?, faceReference?, independentOfInputs?, dependsOn?, quality? }`. These are caller-supplied declarations. Omitted provenance is `unknown`. A caller can declare `quality: "valid"`, or flag an unreliable reading (for example `"conflicting"` or `"suspect"`) to suppress that comparison. `dependsOn` lists known direct and upstream parameter dependencies. A signed angular reading can override its frame.

| Metric | Reading convention | Calculation and comparison |
|---|---|---|
| `spinLoft` | `angle_between_delivery_vectors`, deg | D-Plane 3D angle. Match the same declared `local` or `center` face reference. Near-zero or parallel geometry still defines the angle. |
| `dPlaneTilt` | `dplane_tilt`, deg | Signed plane tilt, with matching declared face reference and standard model geometry. |
| `spinAxis` | `dplane_tilt`, deg | Compare against the calculated tilt only under the D-Plane model’s local-face, measured provenance, independent evidence and convention rules. Measured flight spin and geometric plane tilt remain separate quantities. |
| `clubPath` | `target_line_yaw`, deg | Exact swing-plane tangent under the stated model. Use the shortest signed yaw difference in `[-180°, 180°)`. A vertical tangent has no path. |
| `attackAngle` | `impact_elevation`, deg | Exact swing-plane tangent under the stated model. |
| `lowPointDistance` | `target_forward_projection_positive_after_impact` | Constant-radius approximation. Compare only when this projection and After-positive sign are verified. Convert supported declared units (`mm, cm, m, in, ft, yd`) to the model’s length unit. A generic TrackMan export label does not verify the projection. |

Each record preserves `measured` (the supplied reading and metadata), `calculated` (separate model value, unit and provenance), `normalizedMeasuredValue`, comparison `status`, signed `residual` and `residualUnit`. Residuals are measured minus calculated in the physical convention. Missing or incompatible entries carry null residuals rather than zero. Model input records, assumptions, reason codes, and candidate swing solutions sit under `models`.

A comparable reported value may have been device-calculated. Other than the stricter Spin Axis case, the numeric difference can still be shown descriptively. `independentEvidenceEligible` requires measured provenance, explicit confirmation of independence, and no declared overlap with model inputs. Eligibility indicates provenance suitability only. The module does not label discrepancies significant, attribute gear effect or another cause, or make any recommendation or priority decision.
