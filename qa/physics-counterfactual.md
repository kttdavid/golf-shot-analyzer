# V2-A.5 Counterfactual Solver

Load `physics-dplane.js`, `physics-swing-geometry.js`, `physics-residuals.js`, `physics-reverse-inference.js`, then `physics-counterfactual.js`. Call `window.PhysicsCounterfactual.solve({ shots, scenarios, geometryConstraints })`. The module stands outside the production analysis and report.

```js
const result = PhysicsCounterfactual.solve({
  shots,
  scenarios: [{
    id: 'change-plane',
    shotIds: ['s1', 's2'],
    model: 'swingGeometry',
    anchor: 'attackAngle',
    change: { field: 'swingPlane', by: 2 },
    hold: ['attackAngle'],
    includeDPlane: true,
  }],
});
```

## Inputs and physical models

Shots and readings use the [V2-A.4 contract](physics-reverse-inference.md), including provenance, conventions and declared dependencies. Horizontal readings in the app frame are converted once by V2-A.4. Intervention inputs and results use physical angles in degrees, positive yaw to target-right, speed in mph and arc distances in inches. Recorded length units are preserved in observations and converted for calculations. Low Point Distance uses the verified target-axis projection with positive values after impact.

A scenario selects one field and either an absolute `to` or a signed `by`. The selected model determines the fixed inputs and recalculated outputs. `hold` can assert any subset of fixed inputs and flags conflicting requests. `assume` supplies baseline values for missing inputs, including the changed field if needed. A conflicting value for a recorded input is rejected. The example numbers are illustrations of the API.

| Model | Inputs and fixed context | Recalculated response |
| --- | --- | --- |
| `dPlane` | Club Path, Attack Angle, Face Angle, Dynamic Loft. The shot's face reference is carried through. | 3D Spin Loft and calculated D-Plane Tilt from the existing delivery-vector model. Near-zero or degenerate geometry can leave tilt unavailable. |
| `swingGeometry` | Swing Direction, Swing Plane, optional Swing Radius and one required anchor from `phase`, `attackAngle`, `clubPath`, `lowPointDistance`. Low Point as anchor requires radius. | The remaining tangent variables and, with radius, signed Low Point Distance. The tangent is exact within the inclined plane. Distance uses a constant-radius circular approximation. |
| `clubheadVelocity` | Club Path, Attack Angle, Club Speed. | Physical clubhead velocity components `v cos(a) sin(p)`, `v cos(a) cos(p)`, and `v sin(a)`. |

On a Swing Geometry scenario, `includeDPlane: true` also propagates the solved tangent into D-Plane. Face Angle and Dynamic Loft are fixed in the physical frame unless one is the declared intervention. Shot measurement geometry stays separate from the estimated model state. Conflicting known face references withhold D-Plane results. A face reference of centre or unknown limits interpretation to the declared delivery-vector geometry. The solver does not model strike-location effects, ball speed response, gear effect or ball flight.

## Conditional scenarios and dependencies

- Missing baselines may use independently constrained V2-A.4 inverse alternatives. Alternatives carry dependencies and remain separate. If the old value is unavailable, an absolute intervention can return the hypothetical endpoint alone. A relative intervention requires a baseline.
- `baselineRange: { field, interval: [low, high] }` supplies a closed conditional domain for one missing baseline input across the requested shots. It must be declared explicitly and cannot replace a valid recorded input.
- `geometryConstraintId` links the same group of shots to a `geometryConstraints` entry in the V2-A.4 format. The existing approved references and joint model bounds are preserved. Each evaluated variant uses one common held value across the group and projects missing geometry at that value. This is an alternative to a declared baseline range.
- Bounded domains evaluate the included endpoints and midpoint as `SAMPLED_APPROXIMATION`. Those results do not bound an arbitrary nonlinear response. Unbounded joint domains are retained with an explicit unsampled status. For the affine cases of changing speed over a declared speed range or changing radius at a fixed tangent over a declared radius range, `responseBounds` gives exact propagation where both endpoints are feasible.
- Circular input ancestry and recorded inputs derived from affected variables are rejected as frozen inputs. Conditional inverses may use the recorded pre-intervention state, but cannot depend on the missing value they solve for. No historical measurement is updated to fit an assumption or a result.

## Reading the result

Each result includes original readings and the existing measured-versus-model residuals. Residuals describe the recorded shot and are never recalculated as if a hypothetical delivery had occurred. Each scenario reports the plan, conditional domain, variants and statuses. Each shot branch reports physical baseline and hypothetical inputs and solutions with source metadata, the intervention's signed change and per-metric endpoint comparisons. Yaw deltas use the shortest signed angular difference. A secant sensitivity is `change in output / change in input` with units. An unchanged intervention has zero change in its comparable calculated outputs and no secant.

When an endpoint has multiple physical solutions, the solver preserves the alternatives. It leaves transitions unpaired except for the same unchanged branches. Even unique endpoints do not establish a continuous transition. Variant summaries include the contributing shot IDs, count and min, max and mean signed changes from unambiguous comparisons. Incomplete or infeasible shots keep their explicit status. A domain, sample, difference or sensitivity describes a model response under the stated constraints. No priority, benchmark, carry or apex estimate is produced.
