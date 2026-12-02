# V2-A.2 Swing Geometry Engine

The Golf Science Knowledge Base (Swing Geometry), TrackMan Parameter Explanation (Club Data), recovered V2-A science specification §5, and the provisional Phase 3B arc fixture inform this standalone model. TrackMan describes Swing Direction and Swing Plane as trajectory fits across part of the swing, Swing Radius as a fitted circle over a downswing interval, and Attack Angle and Club Path as local motion at maximum compression. The engine does not reproduce those fitting algorithms or infer a swing diagnosis.

## Conventions and formulas

Use the V2-A.1 right-handed physical axes `[X target-right, Y target-forward, Z up]`. Yaw is measured from +Y toward +X. All API angles are degrees, with output azimuths in `[-180°, 180°)`. Input `frame: "physical"` is the default. With `"app_normalized"`, left-handed Swing Direction and Club Path are flipped once into physical coordinates. Handedness also determines which way the plane inclines. Attack Angle, Swing Plane, phase, and signed target-forward distance are common to both frames. All outputs are physical.

Let `d` be physical Swing Direction, `β` the Swing Plane inclination, `h` be +1 for right-handed and −1 for left-handed, and `θ` the signed tangent phase from the low-point direction. Define:

```text
u = [sin d, cos d, 0]
q = [cos d, -sin d, 0]
b = -h cos β · q + sin β · [0, 0, 1]
tangent = cos θ · u + sin θ · b
Attack Angle = atan2(tangent.z, hypot(tangent.x, tangent.y))
Club Path = atan2(tangent.x, tangent.y)
```

This tangent relation is exact within the stated inclined plane. The API constrains `0 < β ≤ 90°` and `−90° ≤ θ ≤ 90°` to the forward branch relative to `u`. A horizontal plane has no unique low point and is rejected. A vertical tangent yields a null Club Path.

With the additional constant-radius circle assumption and radius `R`:

```text
lowPointOffset = low point − impact = −R [sin θ · u + (1 − cos θ) · b]
lowPointDistance = lowPointOffset.y
```

Positive distance means the low point is target-forward of impact (After). Negative means target-back (Before). This is the signed Y projection used by the provisional fixture, with lateral and vertical components available separately. Treat this distance as a model quantity. The TrackMan definition does not establish that its exported number is identical to this projection under every convention or fit. The model does not account for variable curvature or ball and ground interaction. A caller must verify units, sign, projection and source before supplying any exported measurement to an inverse. The engine leaves measured values untouched.

## API

Load `public/physics-swing-geometry.js` explicitly to use `window.PhysicsSwingGeometry`. The production report does not load it. Every method takes an object with `handedness` (`left` or `right`) and optional `frame`.

| Method | Required numeric inputs |
|---|---|
| `forward` | `swingDirection, swingPlane, phase` |
| `fromAttackAngle` | `swingDirection, swingPlane, attackAngle` |
| `fromClubPath` | `swingDirection, swingPlane, clubPath` |
| `inferSwingDirection` | `swingPlane, attackAngle, clubPath` |
| `inferSwingPlane` | `swingDirection, attackAngle, clubPath`. Path is ignored and can be omitted at an explicitly vertical Attack Angle. |
| `fromLowPointDistance` | `swingDirection, swingPlane, swingRadius, lowPointDistance` |
| `inferSwingRadius` | `swingDirection, swingPlane, phase, lowPointDistance` |

To obtain the modeled low-point offset in a tangent method, provide optional `swingRadius`. Include a common `lengthUnit` for every call involving length (`mm`, `cm`, `m`, `in`, `ft`, or `yd`). The function does not convert it. Without a supplied or identifiable radius, length outputs are null.

Results include `status`, `reasonCodes`, `provenance`, `conventions`, and `solutions[]`. Each solution gives model inputs, the unit tangent, derived Attack Angle and Club Path, and modeled low-point outputs when supported. These are calculated results.

Attack inversion uses `sin θ = sin(Attack Angle)/sin β`. Path inversion uses the tangent’s horizontal components, with a vertical plane admitting a family of phases for its forward path. Direction inversion subtracts the tangent’s projected yaw offset. Plane inversion uses the ratio of height to handedness-adjusted lateral component and is underdetermined at a low-point tangent. Radius inversion divides the signed target projection by its per-unit-radius coefficient, which can be zero. Low-point phase inversion uses `t = tan(θ/2)`, `A = cos d`, `B = h cos β sin d`, `k = lowPointDistance/R` and solves:

```text
(k + 2 B)t² + 2 A t + k = 0,   −1 ≤ t ≤ 1
```

Inverses return an explicit no-solution or underdetermined status when appropriate. Discrete alternatives are returned in ascending phase order without selecting a preferred solution. Numerical zero and root handling use floating-point tolerances only. Existing golf benchmarks and Phase 1–3B remain separate.
