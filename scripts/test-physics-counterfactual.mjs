import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
for (const module of ["dplane", "swing-geometry", "residuals", "reverse-inference", "counterfactual"]) {
  runInNewContext(await readFile(new URL("../public/physics-" + module + ".js", import.meta.url), "utf8"), sandbox);
}
const { solve } = sandbox.window.PhysicsCounterfactual;
const approx = (value, expected) => assert.ok(Number.isFinite(value) && Math.abs(value - expected) < 1e-8, value + " != " + expected);
const reading = (value, unit = "deg", extra = {}) => ({ value, unit, provenance: "measured", independentOfInputs: true, ...extra });
const shot = (id, measurements, extra = {}) => ({ id, club: "7 Iron", clubId: "iron-7",
  handedness: "right", faceReference: "local", measurements, ...extra });
const spec = (model, field, change, extra = {}) => ({ id: "trial", shotIds: ["a"], model, change: { field, ...change }, ...extra });
const run = (shots, scenario, geometryConstraints) => solve({ shots, scenarios: [scenario], geometryConstraints });
const first = result => result.scenarios[0].variants[0].shots[0];
const one = result => first(result).branches[0];
const delivery = { clubPath: reading(0), attackAngle: reading(0), faceAngle: reading(2), dynamicLoft: reading(10) };
const direct = shot("a", delivery);
const rad = Math.PI / 180;
const AFTER = "target_forward_projection_positive_after_impact";

test("D-Plane changes one input, preserves measurements and reports nonlinear endpoint secants", () => {
  const observed = shot("a", { ...delivery, spinAxis: reading(12, "deg", { convention: "dplane_tilt" }) });
  const input = spec("dPlane", "dynamicLoft", { to: 30 }, { hold: ["faceAngle", "clubPath", "attackAngle"] });
  const snapshot = JSON.stringify({ shots: [observed], input });
  const result = run([observed], input);
  const response = one(result);
  const { plan } = result.scenarios[0];
  assert.equal(plan.changed, "dynamicLoft");
  assert.equal(Array.from(plan.fixed).join(","), "clubPath,attackAngle,faceAngle");
  assert.equal(Array.from(plan.recalculated).join(","), "spinLoft,dPlaneTilt");
  const geometricLoft = loft => Math.acos(Math.cos(loft * rad) * Math.cos(2 * rad)) / rad;
  const geometricTilt = loft => Math.atan(Math.sin(2 * rad) / Math.tan(loft * rad)) / rad;
  const { dPlaneTilt, spinLoft } = response.comparisons[0].metrics;
  approx(spinLoft.baseline, geometricLoft(10));
  approx(spinLoft.hypothetical, geometricLoft(30));
  approx(dPlaneTilt.baseline, geometricTilt(10));
  approx(dPlaneTilt.hypothetical, geometricTilt(30));
  approx(dPlaneTilt.change, geometricTilt(30) - geometricTilt(10));
  approx(dPlaneTilt.secantSensitivity.value, dPlaneTilt.change / 20);
  const mid = one(run([observed], { ...input, change: { field: "dynamicLoft", to: 20 } }));
  assert.ok(Math.abs(mid.comparisons[0].metrics.dPlaneTilt.secantSensitivity.value - dPlaneTilt.secantSensitivity.value) > 0.1);

  assert.equal(response.baseline.inputs.dynamicLoft.provenance, "measured");
  assert.equal(response.hypothetical.inputs.dynamicLoft.provenance, "hypothetical_assumption");
  assert.equal(result.observations[0].readings.spinAxis.reported.value, 12);
  assert.equal(result.observations[0].residuals.spinAxis.status, "COMPARABLE");
  approx(result.observations[0].residuals.spinAxis.residual, 12 - geometricTilt(10));
  assert.ok(!Object.hasOwn(response.hypothetical.solutions[0].values, "spinAxis"));
  assert.equal(JSON.stringify({ shots: [observed], input }), snapshot);
});

test("Physical yaw mirrors once, and unchanged inputs have zero response with undefined secants", () => {
  const left = shot("a", delivery, { handedness: "left", frame: "app_normalized" });
  const input = spec("dPlane", "dynamicLoft", { by: 20 });
  const rightResponse = one(run([direct], input));
  const leftResponse = one(run([left], input));
  approx(leftResponse.comparisons[0].metrics.dPlaneTilt.change, -rightResponse.comparisons[0].metrics.dPlaneTilt.change);
  approx(leftResponse.comparisons[0].metrics.spinLoft.change, rightResponse.comparisons[0].metrics.spinLoft.change);
  assert.equal(leftResponse.baseline.inputs.faceAngle.value, -2);

  const unchanged = one(run([left], spec("dPlane", "faceAngle", { to: 358 })));
  assert.equal(unchanged.intervention.change, 0);
  for (const metric of Object.values(unchanged.comparisons[0].metrics)) {
    assert.equal(metric.change, 0);
    assert.equal(metric.secantSensitivity, null);
  }
  const seam = one(run([shot("a", { ...delivery, faceAngle: reading(179), clubPath: reading(178) })],
    spec("dPlane", "faceAngle", { to: -179 })));
  assert.equal(seam.intervention.change, 2);
});

test("Changing club speed scales clubhead velocity without creating a ball-flight prediction", () => {
  const faster = one(run([shot("a", { clubSpeed: reading(90, "mph"), clubPath: reading(30), attackAngle: reading(10) })],
    spec("clubheadVelocity", "clubSpeed", { by: 10 })));
  const metrics = faster.comparisons[0].metrics;
  approx(metrics.velocityRight.change, 10 * Math.cos(10 * rad) / 2);
  approx(metrics.velocityForward.hypothetical, 100 * Math.cos(10 * rad) * Math.sqrt(3) / 2);
  approx(metrics.velocityUp.secantSensitivity.value, Math.sin(10 * rad));
  assert.equal(Array.from(Object.keys(metrics)).join(","), "velocityRight,velocityForward,velocityUp");
  assert.equal(run([direct], spec("dPlane", "strikeOffset", { by: 3 })).scenarios[0].status, "UNMODELED_CHANGE");
});

const arc = {
  swingDirection: reading(0), swingPlane: reading(60), phase: reading(-30),
  swingRadius: reading(101.6, "cm"), faceAngle: reading(16), dynamicLoft: reading(18),
};
const swing = spec("swingGeometry", "swingPlane", { to: 70 }, { anchor: "phase", includeDPlane: true });

test("A fixed-phase plane intervention recomputes the tangent and can propagate it into D-Plane", () => {
  const result = run([shot("a", arc)], swing);
  const branch = one(result);
  assert.equal(first(result).status, "OK");
  assert.equal(branch.hypothetical.inputs.phase.value, -30);
  approx(branch.hypothetical.inputs.swingRadius.value, 40);
  assert.equal(branch.hypothetical.inputs.swingRadius.unit, "in");
  assert.equal(result.observations[0].readings.swingRadius.reported.unit, "cm");
  const { clubPath, attackAngle, lowPointDistance, spinLoft } = branch.comparisons[0].metrics;
  const pathFor = plane => Math.atan2(Math.cos(plane * rad) / 2, Math.sqrt(3) / 2) / rad;
  const attackFor = plane => Math.asin(-Math.sin(plane * rad) / 2) / rad;
  approx(clubPath.baseline, pathFor(60));
  approx(clubPath.hypothetical, pathFor(70));
  approx(attackAngle.hypothetical, attackFor(70));
  approx(lowPointDistance.baseline, 20);
  approx(lowPointDistance.change, 0);
  approx(spinLoft.hypothetical, Math.acos(Math.sin(attackFor(70) * rad) * Math.sin(18 * rad)
    + Math.cos(attackFor(70) * rad) * Math.cos(18 * rad) * Math.cos((16 - pathFor(70)) * rad)) / rad);

  const mirror = shot("a", arc, { handedness: "left", frame: "app_normalized" });
  const mirrored = one(run([mirror], swing)).comparisons[0].metrics;
  approx(mirrored.clubPath.change, -clubPath.change);
  approx(mirrored.attackAngle.change, attackAngle.change);
  approx(mirrored.spinLoft.change, spinLoft.change);
});

test("Using Club Path as the anchor holds it fixed and recalculates Attack Angle", () => {
  const current = shot("a", { ...arc, clubPath: reading(8) });
  const result = run([current], spec("swingGeometry", "swingDirection", { to: 4 }, { anchor: "clubPath", hold: ["clubPath"] }));
  const branch = one(result);
  assert.equal(branch.hypothetical.inputs.clubPath.value, 8);
  assert.ok(!Object.hasOwn(branch.hypothetical.solutions[0].values, "clubPath"));
  const phase = Math.atan2(-Math.sin(4 * rad), Math.cos(60 * rad) * Math.cos(4 * rad));
  approx(branch.comparisons[0].metrics.attackAngle.hypothetical, Math.asin(Math.sin(60 * rad) * Math.sin(phase)) / rad);
});

test("Missing baseline permits a conditional absolute scenario and rejects an unanchored relative change", () => {
  const incomplete = shot("a", { ...delivery, dynamicLoft: null });
  const absolute = run([incomplete], spec("dPlane", "dynamicLoft", { to: 30 }));
  assert.equal(first(absolute).status, "HYPOTHETICAL_ONLY");
  assert.equal(one(absolute).intervention.baseline, null);
  assert.equal(one(absolute).hypothetical.status, "OK");
  assert.equal(one(absolute).comparisons.length, 0);
  assert.equal(first(run([incomplete], spec("dPlane", "dynamicLoft", { by: 20 }))).status, "MISSING_CHANGE_BASELINE");

  const noFace = shot("a", { clubPath: reading(0), attackAngle: reading(0), dynamicLoft: reading(10) });
  assert.equal(first(run([noFace], spec("dPlane", "dynamicLoft", { to: 30 }))).status, "INSUFFICIENT_DATA");
  const conditional = run([noFace], spec("dPlane", "dynamicLoft", { to: 30 }, { assume: { faceAngle: 2 } }));
  assert.equal(one(conditional).baseline.inputs.faceAngle.provenance, "baseline_assumption");
  assert.equal(conditional.observations[0].readings.faceAngle, undefined);
});

test("Independent Spin Loft provides competing baseline face angles and signed D-Plane responses", () => {
  const missing = shot("a", { clubPath: reading(0), attackAngle: reading(0), dynamicLoft: reading(10),
    spinLoft: reading(10.196043268939809, "deg", { faceReference: "local", convention: "angle_between_delivery_vectors" }),
  });
  const result = run([missing], spec("dPlane", "dynamicLoft", { by: 20 }));
  const response = first(result);
  assert.equal(response.status, "COMPETING_SOLUTIONS");
  assert.equal(response.branches.length, 2);
  const [left, right] = response.branches;
  approx(left.baseline.inputs.faceAngle.value, -2);
  approx(right.baseline.inputs.faceAngle.value, 2);
  assert.equal(left.baseline.inputs.faceAngle.provenance, "conditional_inverse");
  assert.ok(left.baseline.inputs.faceAngle.dependencies.fields.includes("spinLoft"));
  approx(left.comparisons[0].metrics.dPlaneTilt.change, -right.comparisons[0].metrics.dPlaneTilt.change);
  assert.equal(Object.keys(result.scenarios[0].variants[0].summary).length, 0);
  const nonIndependent = shot("a", { ...missing.measurements,
    spinLoft: { ...missing.measurements.spinLoft, dependsOn: ["faceAngle"] } });
  assert.equal(first(run([nonIndependent], spec("dPlane", "dynamicLoft", { by: 20 }))).status, "INSUFFICIENT_DATA");
});

test("A low-point anchor preserves competing circular phases without assigning transitions", () => {
  const distance = 20 * (Math.sqrt(3) - 1) / Math.sqrt(5);
  const circular = shot("a", { swingDirection: reading(63.43494882292201), swingPlane: reading(60),
    swingRadius: reading(40, "in"), lowPointDistance: reading(distance, "in", { convention: AFTER }) });
  const trial = spec("swingGeometry", "lowPointDistance", { to: distance + 0.1 }, { anchor: "lowPointDistance" });
  const result = run([circular], trial);
  const branch = one(result);
  assert.equal(first(result).status, "COMPETING_SOLUTIONS");
  assert.equal(branch.pairing, "UNPAIRED");
  approx(branch.baseline.solutions[0].values.phase, -60);
  approx(branch.baseline.solutions[1].values.phase, -30);
  assert.equal(branch.hypothetical.solutions.length, 2);
  assert.equal(branch.comparisons.length, 0);

  const unchanged = one(run([circular], { ...trial, change: { field: "lowPointDistance", by: 0 } }));
  assert.equal(unchanged.pairing, "UNCHANGED_BRANCHES");
  assert.equal(unchanged.comparisons.length, 2);
  for (const pair of unchanged.comparisons) assert.equal(pair.metrics.phase.change, 0);
  const max = 40 * (Math.sqrt(2) - 1) / Math.sqrt(5);
  const impossible = one(run([circular], { ...trial, change: { field: "lowPointDistance", to: max + 0.01 } }));
  assert.equal(impossible.hypothetical.status, "NO_SOLUTION");
  assert.equal(impossible.hypothetical.solutions.length, 0);
});

test("Joint conditional ranges stay exact at the input and share each sampled plane across shots", () => {
  const firstShot = shot("a", { attackAngle: reading(-4), clubPath: reading(1) });
  const secondShot = shot("b", { attackAngle: reading(-6), clubPath: reading(2) });
  const geometry = { id: "shared", shotIds: ["b", "a"], hold: "swingPlane" };
  const trial = spec("swingGeometry", "swingDirection", { by: 2 },
    { anchor: "attackAngle", shotIds: ["b", "a"], geometryConstraintId: "shared" });
  const result = run([firstShot, secondShot], trial, [geometry]);
  const scenario = result.scenarios[0];
  assert.equal(scenario.conditionalDomain.boundsMethod, "EXACT_MONOTONE_PLANAR_PROJECTION");
  assert.equal(Array.from(scenario.conditionalDomain.solutions[0].heldInterval).join(","), "55,63");
  assert.equal(scenario.variants.length, 3);
  for (const variant of scenario.variants) {
    assert.equal(variant.kind, "SAMPLED_APPROXIMATION");
    assert.equal(variant.summary.clubPath.count, 2);
    approx(variant.summary.clubPath.meanChange, 2);
    for (const response of variant.shots) {
      const branch = response.branches[0];
      assert.equal(branch.baseline.inputs.swingPlane.value, variant.value);
      approx(branch.comparisons[0].metrics.clubPath.baseline, response.shotId === "a" ? 1 : 2);
      approx(branch.comparisons[0].metrics.clubPath.change, 2);
    }
  }
  assert.deepEqual(result, run([secondShot, firstShot], { ...trial, shotIds: ["a", "b"] }, [geometry]));
});

function circularTrial(hold, fixed, shots, assume) {
  const shotIds = ["a", "b"];
  const constraint = { id: "circular", shotIds, hold, fixed, value: hold === "swingRadius" ? 40 : 20,
    useClubReferences: false };
  const scenario = spec("swingGeometry", "swingDirection", { by: 2 }, {
    shotIds, anchor: "attackAngle", geometryConstraintId: constraint.id, assume,
  });
  return run(shots, scenario, [constraint]).scenarios[0];
}

const circularShots = [-30, -45].map((phase, index) => {
  const down = Math.sin(phase * rad);
  return shot(index ? "b" : "a", {
    attackAngle: reading(Math.asin(Math.sin(60 * rad) * down) / rad),
    clubPath: reading(Math.atan2(-Math.cos(60 * rad) * down, Math.cos(phase * rad)) / rad),
  });
});

test("A shared radius propagates a fixed Swing Plane and solved Swing Direction", () => {
  const scenario = circularTrial("swingRadius", { swingPlane: 60 }, circularShots);
  assert.equal(scenario.status, "OK");
  for (const [index, result] of scenario.variants[0].shots.entries()) {
    const branch = result.branches[0];
    assert.equal(branch.baseline.inputs.swingPlane.provenance, "conditional_geometry");
    approx(branch.baseline.inputs.swingPlane.value, 60);
    approx(branch.baseline.inputs.swingDirection.value, 0);
    approx(branch.baseline.inputs.swingRadius.value, 40);
    approx(branch.comparisons[0].metrics.lowPointDistance.baseline, index ? 40 * Math.SQRT1_2 : 20);
    approx(branch.comparisons[0].metrics.clubPath.change, 2);
  }
});

test("A shared low point propagates a uniquely identified Swing Plane and the fixed direction", () => {
  const scenario = circularTrial("lowPointDistance", { swingDirection: 0 }, circularShots);
  assert.equal(scenario.status, "OK");
  for (const [index, result] of scenario.variants[0].shots.entries()) {
    const branch = result.branches[0];
    approx(branch.baseline.inputs.swingPlane.value, 60);
    approx(branch.baseline.inputs.swingDirection.value, 0);
    approx(branch.baseline.inputs.swingRadius.value, index ? 20 / Math.SQRT1_2 : 40);
    approx(branch.comparisons[0].metrics.lowPointDistance.baseline, 20);
  }
});

test("Circular constraints reject baseline assumptions that contradict fixed or solved angles", () => {
  for (const [hold, fixed] of [["swingRadius", { swingPlane: 60 }], ["lowPointDistance", { swingDirection: 0 }]]) {
    for (const [field, value] of [["swingPlane", 62], ["swingDirection", 1]]) {
      const scenario = circularTrial(hold, fixed, circularShots, { [field]: value });
      assert.equal(scenario.status, "CONFLICTING_ASSUMPTION");
      for (const result of scenario.variants[0].shots) {
        assert.equal(result.field, field);
        assert.equal(result.branches.length, 0);
      }
    }
  }
});

test("Declared baseline range exposes sampled variants and cannot overwrite a valid reading", () => {
  const incomplete = shot("a", { ...delivery, dynamicLoft: null });
  const trial = spec("dPlane", "dynamicLoft", { to: 30 }, { baselineRange: { field: "dynamicLoft", interval: [10, 20] } });
  const result = run([incomplete], trial).scenarios[0];
  assert.equal(result.conditionalDomain.source, "declared_baseline_assumption");
  assert.equal(result.responseBounds, null);
  assert.equal(result.variants.map(variant => variant.value).join(","), "10,15,20");
  for (const variant of result.variants) {
    assert.equal(variant.kind, "SAMPLED_APPROXIMATION");
    const branch = variant.shots[0].branches[0];
    assert.equal(branch.baseline.inputs.dynamicLoft.provenance, "baseline_range_sample");
    approx(branch.intervention.change, 30 - variant.value);
  }
  assert.equal(run([direct], trial).scenarios[0].status, "CONFLICTING_ASSUMPTION");
});

test("Affine speed and radius responses give exact conditional bounds over the full input interval", () => {
  const velocityTrial = spec("clubheadVelocity", "clubSpeed", { to: 100 }, {
    baselineRange: { field: "clubSpeed", interval: [80, 90] },
  });
  const velocity = run([shot("a", { clubPath: reading(0), attackAngle: reading(0) })], velocityTrial).scenarios[0];
  assert.equal(velocity.responseBounds.method, "EXACT_AFFINE_IN_BASELINE_INPUT");
  const forward = velocity.responseBounds.shots[0].metrics.velocityForward;
  assert.equal(Array.from(forward.baseline).join(","), "80,90");
  assert.equal(Array.from(forward.change).join(","), "10,20");

  const radiusTrial = spec("swingGeometry", "swingRadius", { by: 2 }, {
    anchor: "phase", baselineRange: { field: "swingRadius", interval: [38, 42] },
  });
  const radius = run([shot("a", { ...arc, swingRadius: null })], radiusTrial).scenarios[0];
  const distance = radius.responseBounds.shots[0].metrics.lowPointDistance;
  approx(distance.baseline[0], 19);
  approx(distance.hypothetical[1], 22);
  distance.change.forEach(value => approx(value, 1));
});

test("Conflicting constraints, infeasible angles and circular frozen inputs are explicit", () => {
  assert.equal(run([direct], spec("dPlane", "faceAngle", { by: 1 }, { hold: ["faceAngle"] })).scenarios[0].status,
    "CONFLICTING_CONSTRAINTS");
  assert.equal(first(run([direct], spec("dPlane", "faceAngle", { by: 1 }, { assume: { clubPath: 4 } }))).status,
    "CONFLICTING_ASSUMPTION");
  assert.equal(run([shot("a", arc)], { ...swing, hold: ["attackAngle"] }).scenarios[0].status, "CONFLICTING_CONSTRAINTS");
  const physicallyIncompatible = one(run([shot("a", { ...arc, attackAngle: reading(-35) })],
    spec("swingGeometry", "swingPlane", { to: 30 }, { anchor: "attackAngle" })));
  assert.equal(physicallyIncompatible.hypothetical.status, "NO_SOLUTION");

  const dependent = shot("a", { ...delivery, faceAngle: reading(2, "deg",
    { provenance: "derived_by_app", dependsOn: ["estimate"] }), estimate: reading(2, "in", { dependsOn: ["clubPath"] }) });
  const response = first(run([dependent], spec("dPlane", "clubPath", { by: 1 })));
  assert.equal(response.status, "DEPENDENT_INPUTS");
  assert.ok(response.dependencies.fields.includes("clubPath"));
  const cycle = shot("a", { ...arc, phase: reading(-30, "deg", { dependsOn: ["angleEstimate"] }),
    angleEstimate: reading(20, "in", { dependsOn: ["phase"] }) });
  assert.equal(first(run([cycle], swing)).status, "DEPENDENT_INPUTS");

  const incompatibleFace = shot("a", { ...delivery, faceAngle: reading(2, "deg", { faceReference: "center" }) });
  assert.equal(first(run([incompatibleFace], spec("dPlane", "dynamicLoft", { by: 10 }))).status,
    "CONFLICTING_FACE_REFERENCE");
});

test("Batch summaries show exactly which shots contributed and retain infeasible members", () => {
  const shots = [shot("a", { clubSpeed: reading(90, "mph"), clubPath: reading(0), attackAngle: reading(0) }),
    shot("b", { clubSpeed: reading(95, "mph"), clubPath: reading(0), attackAngle: reading(0) }),
    shot("c", { clubSpeed: reading(97, "mph"), clubPath: reading(0) })];
  const result = run(shots, spec("clubheadVelocity", "clubSpeed", { to: 100 }, { shotIds: ["a", "c", "b"] })).scenarios[0];
  assert.equal(result.status, "PARTIAL_RESPONSE");
  const variant = result.variants[0];
  assert.equal(variant.shots[2].status, "INSUFFICIENT_DATA");
  const summary = variant.summary.velocityForward;
  assert.equal(Array.from(summary.shotIds).join(","), "a,b");
  approx(summary.minChange, 5);
  approx(summary.maxChange, 10);
  approx(summary.meanChange, 7.5);
});
