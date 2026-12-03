import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
for (const module of ["physics-dplane", "physics-swing-geometry", "physics-residuals", "physics-reverse-inference"]) {
  runInNewContext(await readFile(new URL("../public/" + module + ".js", import.meta.url), "utf8"), sandbox);
}
const { analyze } = sandbox.window.PhysicsReverseInference;
const approx = (value, expected) => assert.ok(Math.abs(value - expected) < 1e-8, value + " != " + expected);
const reading = (value, unit, extra = {}) => ({ value, unit, provenance: "measured", independentOfInputs: true, ...extra });
const degrees = (value, extra) => reading(value, "deg", extra);
const loft = value => degrees(value, { faceReference: "local", convention: "angle_between_delivery_vectors" });
const spinAxis = (value, extra) => degrees(value, { convention: "dplane_tilt", ...extra });
const attack = value => degrees(value, { convention: "impact_elevation" });
const path = value => degrees(value, { convention: "target_line_yaw" });
const shot = (id, measurements, options = {}) => ({
  id, clubId: "driver-A", clubFamily: "wood", handedness: "right", faceReference: "local",
  centeredContact: true, ...options, measurements,
});
const problem = (metric, direction = -1) => ({ id: "selected", metric, direction, shotIds: ["miss"] });
const pair = options => ({ shotId: "miss", referenceId: "reference", comparable: true, ...options });
const candidate = (result, field) => result.outcomes[0].candidates.find(item => item.factor === field);
const P = "PHYSICS_COMPATIBLE_HYPOTHESIS";
const A = "COMPARISON_SUPPORTED_ASSOCIATION";
const I = "ISOLATED_PRIMARY_FACTOR";

test("Ball data alone retains physical alternatives across launch, impact, and geometry", () => {
  const result = analyze({
    shots: [shot("miss", { carry: reading(140, "yd"), ballSpeed: reading(110, "mph"), launchAngle: degrees(8) },
      { centeredContact: null, faceReference: "unknown" })],
    problems: [problem("carry")],
  });
  assert.equal(result.outcomes[0].primaryFactor, null);
  for (const field of ["ballSpeed", "launchAngle", "spinRate", "clubSpeed", "centeredness", "dynamicLoft", "attackAngle",
    "faceAngle", "clubPath", "swingDirection", "swingPlane", "swingRadius", "lowPointDistance"]) {
    assert.equal(candidate(result, field).level, P, field);
  }
  assert.equal(candidate(result, "clubSpeed").missingByShot[0].fields[0], "clubSpeed");
  assert.equal(result.observations[0].readings.ballSpeed.level, "MEASURED_OBSERVATION");
  assert.equal(result.observations[0].inverses.length, 0);
});

test("Partial club data can support a measured association but retains competing possible factors", () => {
  const baseline = shot("reference", { clubSpeed: reading(95, "mph"), ballSpeed: reading(132, "mph") });
  const miss = shot("miss", { clubSpeed: reading(90, "mph"), ballSpeed: reading(119, "mph"), strikeOffset: reading(2, "mm") });
  const result = analyze({ shots: [baseline, miss], problems: [problem("ballSpeed")], comparisons: [pair()] });
  const speed = candidate(result, "clubSpeed");
  assert.equal(speed.level, A);
  assert.equal(speed.comparisons[0].factorDelta, -5);
  assert.equal(speed.comparisons[0].responseDelta, -13);
  assert.equal(speed.comparisons[0].predictedResponseDelta, null);
  assert.equal(speed.comparisons[0].scope, "OBSERVED_OUTCOME");
  assert.equal(candidate(result, "centeredness").level, P);
  assert.ok(candidate(result, "centeredness").missingByShot[0].fields.includes("strikeHeight"));
  assert.equal(result.outcomes[0].primaryFactor, null);

  const dependent = shot("miss", {
    clubSpeed: reading(90, "mph"), ballSpeed: reading(119, "mph", { dependsOn: ["sensorEstimate"] }),
    sensorEstimate: reading(119, "mph", { dependsOn: ["clubSpeed"] }),
  });
  const circular = analyze({ shots: [dependent, baseline], problems: [problem("ballSpeed")], comparisons: [pair()] });
  assert.equal(candidate(circular, "clubSpeed").level, P);
  assert.ok(circular.observations.find(item => item.shotId === "miss").readings.ballSpeed.dependencies.fields.includes("clubSpeed"));
});

test("Paired flight outcomes evaluate the launch response using measured controls", () => {
  const controls = { launchAngle: degrees(14), spinRate: reading(2900, "rpm"), spinAxis: spinAxis(0) };
  const reference = shot("reference", { ...controls, ballSpeed: reading(140, "mph"), carry: reading(240, "yd") });
  const miss = shot("miss", { ...controls, ballSpeed: reading(128, "mph"), carry: reading(210, "yd") });
  const result = analyze({ shots: [reference, miss], problems: [problem("carry")], comparisons: [pair()] });
  assert.equal(candidate(result, "ballSpeed").level, A);
  assert.equal(candidate(result, "ballSpeed").comparisons[0].outcomeDelta, -30);
  assert.equal(candidate(result, "launchAngle").level, P);
  assert.equal(result.outcomes[0].primaryFactor, null);
});

test("Confirmed centered full delivery supports a conditional geometric response, not a cause", () => {
  const common = { clubPath: path(0), attackAngle: attack(0), dynamicLoft: degrees(10), clubSpeed: reading(100, "mph") };
  const reference = shot("reference", { ...common, faceAngle: degrees(1), spinAxis: spinAxis(6) });
  const miss = shot("miss", { ...common, faceAngle: degrees(2), spinAxis: spinAxis(13) });
  const result = analyze({ shots: [reference, miss], problems: [problem("spinAxis", 1)], comparisons: [pair({ isolationVerified: true })] });
  assert.equal(candidate(result, "faceAngle").level, A);
  assert.equal(candidate(result, "faceAngle").comparisons[0].responseDelta, 7);
  assert.ok(candidate(result, "faceAngle").comparisons[0].predictedResponseDelta > 0);
  assert.equal(result.outcomes[0].primaryFactor, null);
  assert.equal(result.observations[0].residuals.spinAxis.status, "COMPARABLE");
});

test("A controlled direct geometric example can isolate one factor within the model", () => {
  const measurements = direction => ({
    swingDirection: degrees(direction), swingPlane: degrees(60), phase: degrees(0),
    clubPath: path(direction), attackAngle: attack(0),
    swingRadius: reading(40, "in"),
    lowPointDistance: reading(0, "in", { convention: "target_forward_projection_positive_after_impact" }),
    faceAngle: degrees(0), dynamicLoft: degrees(18), launchDirection: degrees(0),
    launchAngle: degrees(12), ballSpeed: reading(130, "mph"),
  });
  const args = {
    shots: [shot("reference", measurements(0)), shot("miss", measurements(5))],
    problems: [problem("clubPath", 1)],
  };
  const association = analyze({ ...args, comparisons: [pair()] });
  assert.equal(candidate(association, "swingDirection").level, A);
  assert.equal(association.outcomes[0].primaryFactor, null);
  const controlled = analyze({ ...args, comparisons: [pair({ isolationVerified: true })] });
  assert.equal(controlled.outcomes[0].primaryFactor, "swingDirection");
  assert.equal(candidate(controlled, "swingDirection").level, I);
  approx(candidate(controlled, "swingDirection").comparisons[0].predictedResponseDelta, 5);
  assert.equal(candidate(controlled, "swingRadius").level, P);
  const inconsistent = shot("counter", { ...measurements(-5), clubPath: path(3) });
  const withCounterexample = analyze({
    shots: [...args.shots, inconsistent], problems: [{ ...args.problems[0], shotIds: ["miss", "counter"] }],
    comparisons: [pair({ isolationVerified: true }), pair({ shotId: "counter", isolationVerified: true })],
  });
  assert.equal(candidate(withCounterexample, "swingDirection").level, A);
  assert.equal(withCounterexample.outcomes[0].primaryFactor, null);
  assert.ok(candidate(withCounterexample, "swingDirection").comparisons.some(c => c.status === "COUNTEREXAMPLE"));
});

test("Wood gear-effect compatibility uses signed strike movement rather than radial closeness", () => {
  const common = { clubPath: path(0), faceAngle: degrees(0), attackAngle: attack(-2), dynamicLoft: degrees(12),
    strikeHeight: reading(0, "mm") };
  const reference = shot("reference", { ...common, strikeOffset: reading(-10, "mm"), spinAxis: spinAxis(5) },
    { centeredContact: false });
  const miss = shot("miss", { ...common, strikeOffset: reading(10, "mm"), spinAxis: spinAxis(-5) },
    { centeredContact: false });
  const result = analyze({ shots: [reference, miss], problems: [problem("spinAxis")], comparisons: [pair()] });
  assert.equal(candidate(result, "centeredness").level, A);
  const gear = candidate(result, "centeredness").comparisons[0];
  assert.equal(gear.factorMeasurement, "strikeOffset");
  assert.equal(gear.factorDelta, 20);
  assert.equal(gear.responseDelta, -10);
  assert.equal(result.outcomes[0].primaryFactor, null);
});

test("An independent 3D spin-loft equation retains both yaw and elevation branches", () => {
  const yaw = shot("yaw", { clubPath: path(0), attackAngle: attack(0), dynamicLoft: degrees(10), spinLoft: loft(10.196043268939809) });
  const elevation = shot("elevation", { clubPath: path(0), faceAngle: degrees(0), attackAngle: attack(0), spinLoft: loft(10) });
  const invalid = shot("bad", { clubPath: path(0), attackAngle: attack(0), dynamicLoft: degrees(10), spinLoft: loft(5) });
  const results = new Map(analyze({ shots: [yaw, elevation, invalid] }).observations.map(item => [item.shotId, item]));
  const yawResult = results.get("yaw").inverses[0];
  assert.equal(yawResult.factor, "faceAngle");
  assert.equal(yawResult.status, "MULTIPLE_SOLUTIONS");
  approx(yawResult.alternatives[0].value, -2);
  approx(yawResult.alternatives[1].value, 2);
  const pitchResult = results.get("elevation").inverses[0];
  assert.equal(pitchResult.factor, "dynamicLoft");
  approx(pitchResult.alternatives[0].value, -10);
  assert.equal(pitchResult.alternatives[0].geometryStatus, "NONSTANDARD_GEOMETRY");
  approx(pitchResult.alternatives[1].value, 10);
  assert.equal(results.get("bad").inverses[0].status, "NO_SOLUTION");
  assert.ok(!Object.hasOwn(results.get("yaw").readings, "faceAngle"));
});

test("Swing inverse reports identifiable geometry and both circular low-point phases", () => {
  const setup = { swingPlane: degrees(60), attackAngle: attack(-25.65890627325528), clubPath: path(16.102113751986018) };
  const identifiable = shot("missingDirection", setup);
  const ambiguous = shot("ambiguous", {
    swingPlane: degrees(60), swingDirection: degrees(63.43494882292201), swingRadius: reading(40, "in"),
    lowPointDistance: reading(20 * (Math.sqrt(3) - 1) / Math.sqrt(5), "in",
      { convention: "target_forward_projection_positive_after_impact" }),
  });
  const result = analyze({ shots: [identifiable, ambiguous] });
  const direction = result.observations.find(item => item.shotId === "missingDirection").inverses[0];
  assert.equal(direction.status, "OK");
  assert.equal(direction.factor, "swingDirection");
  approx(direction.alternatives[0].value, 0);
  assert.ok(direction.dependencies.fields.includes("attackAngle"));
  const arc = result.observations.find(item => item.shotId === "ambiguous").inverses[0];
  assert.equal(arc.status, "MULTIPLE_SOLUTIONS");
  approx(arc.alternatives[0].value, -60);
  approx(arc.alternatives[1].value, -30);
});

test("Contradictory launch and spin readings constrain a mechanism while retaining alternatives", () => {
  const measurements = {
    clubPath: path(0), faceAngle: degrees(4.5), attackAngle: attack(0), dynamicLoft: degrees(10),
    launchDirection: degrees(35), spinAxis: spinAxis(-15), offline: reading(30, "yd"),
  };
  const result = analyze({ shots: [shot("miss", measurements)], problems: [problem("offline", 1)] });
  const face = candidate(result, "faceAngle");
  assert.ok(face.mechanisms.find(item => item.id === "start_envelope").checks
    .some(check => check.status === "OUTSIDE_CONDITIONAL_LAUNCH_ENVELOPE"));
  assert.ok(face.mechanisms.find(item => item.id === "dplane_tilt").checks
    .some(check => check.status === "OPPOSITE_TILT_AND_SPIN_AXIS_UNDER_CENTERED_MODEL"));
  assert.equal(face.comparisons.length, 0);
  assert.equal(candidate(result, "centeredness").level, P);
  assert.equal(result.outcomes[0].primaryFactor, null);
  assert.ok(result.observations[0].residuals.spinAxis.residual < 0);
});

test("Device-derived and transitive cyclic dependencies cannot corroborate their own inputs", () => {
  const common = { clubPath: path(0), attackAngle: attack(0), dynamicLoft: degrees(10) };
  const before = shot("reference", { ...common, faceAngle: degrees(1), spinAxis: spinAxis(6) });
  for (const [axis, extra] of [
    [spinAxis(13, { provenance: "calculated_by_device" }), {}],
    [spinAxis(13, { dependsOn: ["linked"] }), { linked: degrees(13, { dependsOn: ["faceToPath", "spinAxis"] }) }],
  ]) {
    const after = shot("miss", { ...common, faceAngle: degrees(2), spinAxis: axis, ...extra });
    const result = analyze({ shots: [before, after], problems: [problem("spinAxis", 1)], comparisons: [pair()] });
    assert.equal(candidate(result, "faceAngle").level, P);
    const observed = result.observations.find(item => item.shotId === "miss");
    assert.equal(observed.residuals.spinAxis.residual, null);
    assert.ok(observed.readings.spinAxis.dependencies.fields.includes("faceAngle"));
    assert.equal(observed.readings.spinAxis.dependencies.cyclic, Object.hasOwn(extra, "linked"));
  }
});

test("Left-handed app normalization mirrors signs without changing magnitude or lifting a level", () => {
  const measurements = {
    clubPath: path(0), faceAngle: degrees(2), attackAngle: attack(0), dynamicLoft: degrees(10),
    spinAxis: spinAxis(13),
  };
  const right = analyze({ shots: [shot("miss", measurements)] }).observations[0];
  const left = analyze({ shots: [shot("miss", measurements, { frame: "app_normalized", handedness: "left" })] }).observations[0];
  approx(right.residuals.spinAxis.residual, -left.residuals.spinAxis.residual);
  assert.equal(left.readings.spinAxis.reported.value, 13);
  assert.equal(left.readings.spinAxis.value, -13);
});

test("Missing geometry and priorities stay independent, including input order", () => {
  const first = shot("miss", { carry: reading(141, "yd") });
  const second = shot("reference", { carry: reading(180, "yd") });
  const priorities = Object.freeze([Object.freeze({ outcome: "carry" })]);
  const args = { shots: [first, second], problems: [problem("carry")], comparisons: [pair()] };
  const before = JSON.stringify(args);
  const result = analyze({ ...args, priorities });
  assert.deepEqual(result, analyze({ ...args, shots: [...args.shots].reverse() }));
  assert.equal(JSON.stringify(args), before);
  assert.ok(!Object.hasOwn(result, "priorities"));
  assert.equal(priorities.length, 1);
  assert.equal(candidate(result, "swingPlane").level, P);
  assert.equal(result.outcomes[0].primaryFactor, null);
});

const relevance = (result, factor, id) => candidate(result, factor).mechanisms.find(item => item.id === id).relevance;
const carryContext = { launchAngle: degrees(14), ballSpeed: reading(140, "mph"), carry: reading(235, "yd"),
  attackAngle: attack(1), dynamicLoft: degrees(17) };

test("Equal short carry distinguishes lower launch from lower ball speed using session references", () => {
  const reference = shot("reference", carryContext);
  const solve = overrides => analyze({
    shots: [reference, shot("miss", { ...carryContext, carry: reading(210, "yd"), ...overrides })],
    problems: [problem("carry")],
  });
  const lowLaunch = solve({ launchAngle: degrees(8), dynamicLoft: degrees(11) });
  const lowSpeed = solve({ ballSpeed: reading(120, "mph") });
  for (const [result, changed, unchanged, status] of [
    [lowLaunch, "launchAngle", "ballSpeed", "LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED"],
    [lowSpeed, "ballSpeed", "launchAngle", "DATA_SUPPORTED_RELEVANCE"],
  ]) {
    const observed = relevance(result, changed, "flight_transport").observations[0];
    assert.equal(observed.status, status);
    assert.equal(observed.source, "SESSION_OUTCOME_REFERENCE");
    assert.equal(observed.outcomeDelta, -25);
    assert.equal(observed.sensitivity.unit, "mph");
    assert.ok(observed.sensitivity.verticalDelta < 0);
    assert.equal(relevance(result, unchanged, "flight_transport").observations[0].status, "CHANNEL_UNCHANGED");
    assert.equal(candidate(result, changed).level, P);
    assert.equal(result.outcomes[0].primaryFactor, null);
  }
  approx(relevance(lowLaunch, "launchAngle", "flight_transport").observations[0].sensitivity.verticalDelta,
    140 * (Math.sin(8 * Math.PI / 180) - Math.sin(14 * Math.PI / 180)));
  const loftResponse = relevance(lowLaunch, "dynamicLoft", "vertical_launch").observations[0];
  assert.equal(loftResponse.status, "LOCAL_LAUNCH_RESPONSE_RELEVANCE");
  assert.equal(loftResponse.scope, "LOCAL_LAUNCH_RESPONSE_ONLY");
  assert.equal(relevance(lowSpeed, "dynamicLoft", "vertical_launch").observations[0].status, "CHANNEL_UNCHANGED");
  assert.equal(relevance(lowSpeed, "clubSpeed", "speed_transfer").observations[0].status, "RELEVANT_CHANNEL_FACTOR_UNMEASURED");
});

test("Mixed strike conditions and session patterns retain competing measured changes", () => {
  const reference = shot("reference", carryContext);
  const args = {
    shots: [reference, shot("both", { ...carryContext, carry: reading(205, "yd"), ballSpeed: reading(122, "mph"),
      launchAngle: degrees(9), dynamicLoft: degrees(12) }),
    shot("angle", { ...carryContext, carry: reading(210, "yd"), launchAngle: degrees(8), dynamicLoft: degrees(11) })],
    problems: [{ ...problem("carry"), shotIds: ["both", "angle"], referenceShotIds: ["reference"] }],
  };
  const result = analyze(args);
  assert.equal(candidate(result, "launchAngle").relevance.counts.LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED, 2);
  assert.equal(candidate(result, "ballSpeed").relevance.counts.DATA_SUPPORTED_RELEVANCE, 1);
  assert.equal(candidate(result, "ballSpeed").relevance.counts.CHANNEL_UNCHANGED, 1);
  assert.equal(result.outcomes[0].primaryFactor, null);
  assert.deepEqual(result, analyze({ ...args, shots: [...args.shots].reverse() }));
});

test("Entirely missing geometry uses approved club ranges without filling in measurements", () => {
  const observed = analyze({
    shots: [shot("miss", { attackAngle: attack(-4), clubPath: path(1), carry: reading(213, "yd") }, { club: "7 Iron" })],
    problems: [problem("carry")],
  });
  const geometry = observed.observations[0].geometryScenarios;
  assert.equal(geometry.status, "CONDITIONAL_REFERENCE_SCENARIOS");
  assert.equal(geometry.references.source, "existing_report_club_references");
  assert.equal(JSON.stringify(geometry.references.plane), "[55,63]");
  assert.equal(JSON.stringify(geometry.references.radius), "[38,40.5]");
  assert.equal(geometry.scenarios.length, 6);
  assert.equal(geometry.boundsMethod, "SAMPLED_APPROXIMATION");
  assert.equal(new Set(geometry.scenarios.map(s => s.solutions[0].swingDirection)).size, 3);
  for (const scenario of geometry.scenarios) {
    assert.equal(scenario.boundsMethod, "SAMPLED_APPROXIMATION");
    approx(scenario.solutions[0].attackAngle, -4);
    approx(scenario.solutions[0].clubPath, 1);
    assert.ok(scenario.dependencies.fields.includes("attackAngle"));
  }
  assert.ok(!Object.hasOwn(observed.observations[0].readings, "swingPlane"));
  assert.equal(candidate(observed, "swingPlane").relevance.status, "CONDITIONAL_MODEL_ONLY");
  assert.equal(candidate(observed, "swingPlane").level, P);

  const ballOnly = analyze({ shots: [shot("miss", { carry: reading(200, "yd") }, { clubCategory: "drv" })] });
  const driver = ballOnly.observations[0].geometryScenarios;
  assert.equal(JSON.stringify(driver.references.lowPoint), "[-4,0]");
  assert.ok(driver.scenarios.some(s => s.solutions[0]?.lowPointDistance < 0));
  assert.ok(driver.scenarios.every(s => s.dependencies.fields.length === 0));
  assert.equal(analyze({ shots: [shot("miss", {}, { clubCategory: "hyb" })] })
    .observations[0].geometryScenarios.status, "REFERENCE_LIMITS_ONLY");
});

test("Partial centered delivery constrains a missing angle and actual benchmark deviations stay descriptive", () => {
  const result = analyze({
    shots: [shot("miss", { clubPath: path(0), launchDirection: degrees(3), offline: reading(12, "yd"),
      attackAngle: attack(-3) }, { club: "Driver" })],
    problems: [problem("offline", 1)],
  });
  const face = relevance(result, "faceAngle", "start_envelope").constraints[0];
  assert.equal(face.status, "CONDITIONAL_INTERVAL");
  assert.equal(JSON.stringify(face.relativeInterval), "[3,6]");
  assert.equal(result.observations[0].readings.faceAngle, undefined);
  const attackReference = relevance(result, "attackAngle", "dplane_tilt").constraints
    .find(item => item.model === "approved_club_reference");
  assert.equal(attackReference.status, "BELOW_REFERENCE");
  assert.equal(attackReference.deviationFromRange, -3);
  assert.equal(candidate(result, "attackAngle").level, P);
});

test("A circular outcome estimate cannot establish data-supported relevance", () => {
  const result = analyze({
    shots: [shot("reference", carryContext), shot("miss", { ...carryContext, ballSpeed: reading(120, "mph"),
      carry: reading(210, "yd", { dependsOn: ["velocityEstimate"] }),
      velocityEstimate: reading(120, "mph", { dependsOn: ["ballSpeed"] }) })],
    problems: [problem("carry")],
  });
  const evidence = relevance(result, "ballSpeed", "flight_transport").observations[0];
  assert.equal(evidence.status, "DESCRIPTIVE_ONLY");
  assert.ok(evidence.dependencies.affected.fields.includes("ballSpeed"));
  assert.equal(candidate(result, "ballSpeed").level, P);
});

const rad = Math.PI / 180;
const yawOffset = (angle, plane) => Math.asin(Math.tan(angle * rad) / Math.tan(plane * rad)) / rad;
const intervalMatches = (actual, expected) => {
  assert.equal(actual.length, expected.length);
  expected.forEach((value, index) => approx(actual[index], value));
};
const iron = (id, measurements, options = {}) => shot(id, measurements, {
  club: "7 Iron", clubId: "iron-7", clubFamily: "iron", ...options,
});
const geometryResult = (shots, spec) => analyze({ shots, geometryConstraints: [spec] }).geometryConstraints[0];

test("A common unmeasured Swing Plane gives exact continuous direction and variation bounds", () => {
  const first = iron("a", { attackAngle: attack(-4), clubPath: path(1) });
  const second = iron("b", { attackAngle: attack(-6), clubPath: path(2) });
  const spec = { id: "common-plane", hold: "swingPlane", shotIds: ["b", "a"] };
  const result = geometryResult([second, first], spec);
  assert.deepEqual(result, geometryResult([first, second], { ...spec, shotIds: ["a", "b"] }));
  assert.equal(result.status, "FEASIBLE");
  assert.equal(result.classification, "CONDITIONAL_MODEL_ONLY");
  assert.equal(result.boundsMethod, "EXACT_MONOTONE_PLANAR_PROJECTION");
  const { heldInterval, projections, variation } = result.solutions[0];
  intervalMatches(heldInterval, [55, 63]);
  intervalMatches(projections[0].swingDirection, [1 + yawOffset(-4, 55), 1 + yawOffset(-4, 63)]);
  intervalMatches(projections[1].swingDirection, [2 + yawOffset(-6, 55), 2 + yawOffset(-6, 63)]);
  const delta = plane => 1 + yawOffset(-6, plane) - yawOffset(-4, plane);
  intervalMatches(variation[0].interval, [delta(55), delta(63)]);
  assert.ok(delta(57.37) > variation[0].interval[0] && delta(57.37) < variation[0].interval[1]);
  assert.ok(projections.every(projection => projection.referencePlaneApplied));
  assert.ok(projections.every(projection => projection.dependencies.fields.includes("attackAngle")));

  const mirror = [first, second].map(item => ({ ...item, handedness: "left", frame: "app_normalized" }));
  const mirrored = geometryResult(mirror, spec).solutions[0];
  intervalMatches(mirrored.heldInterval, heldInterval);
  intervalMatches(mirrored.projections[0].swingDirection, [...projections[0].swingDirection].reverse().map(n => -n));
  intervalMatches(mirrored.variation[0].interval, [...variation[0].interval].reverse().map(n => -n));
});

test("Partial geometry pins a shared value and can solve missing Club Path", () => {
  const first = iron("a", { attackAngle: attack(-4), clubPath: path(1), swingPlane: degrees(60) });
  const second = iron("b", { attackAngle: attack(-6), swingDirection: degrees(2) });
  const spec = { hold: "swingPlane", shotIds: ["a", "b"] };
  const result = analyze({ shots: [first, second], geometryConstraints: [spec] });
  const group = result.geometryConstraints[0].solutions[0];
  intervalMatches(group.heldInterval, [60, 60]);
  intervalMatches(group.projections[1].clubPath, [2 - yawOffset(-6, 60), 2 - yawOffset(-6, 60)]);
  assert.equal(result.observations[1].readings.clubPath, undefined);
  assert.equal(result.observations[1].geometryScenarios, null);
  assert.equal(result.observations[1].geometryBounds.status, "FEASIBLE");
  assert.equal(geometryResult([first, second], { ...spec, value: 58 }).status, "MEASUREMENTS_CONFLICT_WITH_HELD_VALUE");

  const anchored = iron("anchor", {
    attackAngle: attack(-4), clubPath: path(1), swingDirection: degrees(1 + yawOffset(-4, 50)),
  });
  const single = analyze({ shots: [anchored] }).observations[0].geometryBounds.solutions[0];
  intervalMatches(single.heldInterval, [50, 50]);
  assert.equal(single.projections[0].referencePlaneApplied, false);

  const missingAttack = iron("b", { clubPath: path(2 - yawOffset(-6, 60)), swingDirection: degrees(2) });
  const withAssumption = analyze({ shots: [first, missingAttack], geometryConstraints: [{ ...spec, value: 60 }] });
  const projected = withAssumption.geometryConstraints[0].solutions[0].projections[1];
  approx(projected.conditionalAttackAngle, -6);
  assert.equal(withAssumption.observations[1].readings.attackAngle, undefined);
  assert.deepEqual(Array.from(projected.dependencies.fields), ["clubPath", "swingDirection"]);
});

test("A competing common Swing Direction yields different feasible plane ranges, including the yaw seam", () => {
  const baseline = 5;
  const a = iron("a", { attackAngle: attack(-4), clubPath: path(baseline - yawOffset(-4, 58)) });
  const b = iron("b", { attackAngle: attack(-6), clubPath: path(baseline - yawOffset(-6, 61)) });
  const shotIds = ["a", "b"];
  const result = analyze({ shots: [a, b], geometryConstraints: [
    { id: "direction", hold: "swingDirection", shotIds, range: [4.95, 5.05] },
    { id: "plane", hold: "swingPlane", shotIds },
  ] });
  const [direction, plane] = result.geometryConstraints;
  assert.equal(direction.status, "FEASIBLE");
  assert.equal(plane.status, "FEASIBLE");
  intervalMatches(direction.solutions[0].heldInterval, [4.95, 5.05]);
  const independentPlane = (attack, path, dir) =>
    Math.atan(Math.abs(Math.tan(attack * rad) / Math.sin((dir - path) * rad))) / rad;
  for (const [index, current, nominal] of [[0, a, 58], [1, b, 61]]) {
    const { attackAngle, clubPath } = current.measurements;
    const range = direction.solutions[0].projections[index].swingPlane;
    intervalMatches(range, [4.95, 5.05].map(dir => independentPlane(attackAngle.value, clubPath.value, dir)));
    assert.ok(range[0] < nominal && nominal < range[1]);
  }
  const pinned = geometryResult([a, b], { hold: "swingDirection", shotIds, value: 5 });
  intervalMatches(pinned.solutions[0].projections[0].swingPlane, [58, 58]);
  intervalMatches(pinned.solutions[0].projections[1].swingPlane, [61, 61]);

  const seam = [179, -179].map((value, index) => iron(String(index), {
    attackAngle: attack(index ? -4 : 4), clubPath: path(value),
  }));
  const crosses = geometryResult(seam, {
    hold: "swingDirection", shotIds: ["0", "1"], range: [179, 181], useClubReferences: false,
  });
  assert.equal(crosses.status, "FEASIBLE");
  assert.equal(crosses.solutions.length, 2);
  intervalMatches(crosses.solutions[0].heldInterval, [-180, -179]);
  intervalMatches(crosses.solutions[1].heldInterval, [179, 180]);
});

const lowPoint = (value, unit = "in", extra = {}) => reading(value, unit, {
  convention: "target_forward_projection_positive_after_impact", ...extra,
});
const arcShot = (id, phase, measurements = {}) => {
  // Independent unit-circle construction on a 60° plane at zero yaw.
  const tangent = [-Math.cos(60 * rad) * Math.sin(phase * rad), Math.cos(phase * rad), Math.sin(60 * rad) * Math.sin(phase * rad)];
  return iron(id, {
    attackAngle: attack(Math.asin(tangent[2]) / rad),
    clubPath: path(Math.atan2(tangent[0], tangent[1]) / rad),
    ...measurements,
  });
};

test("A fixed tangent supports exact shared radius and low-point intervals in signed units", () => {
  const a = arcShot("a", -30, { lowPointDistance: lowPoint(50.8, "cm") });
  const b = arcShot("b", 30);
  const spec = { hold: "swingRadius", shotIds: ["a", "b"], fixed: { swingPlane: 60 } };
  const measured = geometryResult([a, b], spec);
  assert.equal(measured.status, "FEASIBLE");
  assert.equal(measured.boundsMethod, "EXACT_LINEAR_PROJECTION_UNDER_CIRCULAR_MODEL");
  intervalMatches(measured.solutions[0].heldInterval, [40, 40]);
  intervalMatches(measured.solutions[0].projections[1].lowPointDistance, [-20, -20]);
  assert.ok(measured.solutions[0].projections[0].dependencies.fields.includes("lowPointDistance"));

  const bothMissing = geometryResult([arcShot("a", -30), b], { ...spec, range: [38, 42], useClubReferences: false });
  const solved = bothMissing.solutions[0];
  intervalMatches(solved.heldInterval, [38, 42]);
  intervalMatches(solved.projections[0].lowPointDistance, [19, 21]);
  intervalMatches(solved.projections[1].lowPointDistance, [-21, -19]);
  intervalMatches(solved.variation[0].interval, [-42, -38]);
  const sharedLow = { ...spec, hold: "lowPointDistance", useClubReferences: false };
  const alternate = geometryResult([arcShot("a", -30), arcShot("b", -45)], { ...sharedLow, range: [18, 21] });
  const radii = alternate.solutions[0].projections;
  intervalMatches(radii[0].swingRadius, [36, 42]);
  intervalMatches(radii[1].swingRadius, [18 / Math.SQRT1_2, 21 / Math.SQRT1_2]);
  assert.equal(geometryResult([arcShot("a", -30), b], sharedLow).status, "NO_FEASIBLE_SOLUTION");
  assert.equal(geometryResult([a, b], { ...spec, fixed: {}, useClubReferences: false }).status, "CIRCULAR_BOUNDS_REQUIRE_FIXED_PLANE");

  const open = geometryResult([arcShot("a", -30), b], { ...spec, useClubReferences: false }).solutions[0];
  assert.equal(JSON.stringify(open.heldInterval), "[0,null]");
  assert.equal(open.lowerHeldEndpointIncluded, false);
  assert.equal(open.upperHeldEndpointIncluded, false);
  assert.equal(geometryResult([a, b], { ...spec, range: [-10, -1] }).status, "NO_FEASIBLE_SOLUTION");
});

test("Constrained geometry rejects circular inputs, mixed context and contradictory geometry", () => {
  const spec = { hold: "swingPlane", shotIds: ["a", "b"] };
  const circular = iron("a", { attackAngle: attack(-4), clubPath: degrees(1, {
    provenance: "derived_by_app", dependsOn: ["swingDirection"],
  }) });
  const good = iron("b", { attackAngle: attack(-4), clubPath: path(1) });
  const dependent = geometryResult([circular, good], spec);
  assert.equal(dependent.status, "DEPENDENT_INPUTS");
  assert.ok(dependent.inputs[0].dependencies.fields.includes("swingDirection"));
  const bad = iron("a", { attackAngle: attack(-4), clubPath: path(1), swingDirection: degrees(4) });
  assert.equal(geometryResult([bad, good], spec).status, "NO_FEASIBLE_SOLUTION");
  assert.equal(geometryResult([circular, { ...good, handedness: "left" }], spec).status, "MIXED_SHOT_CONTEXT");
  assert.equal(geometryResult([iron("a", {}), good], spec).status, "INSUFFICIENT_DATA");

  const derived = arcShot("a", -30, { lowPointDistance: lowPoint(20, "in", { dependsOn: ["swingRadius"] }) });
  assert.equal(geometryResult([derived, arcShot("b", -25)], {
    ...spec, hold: "swingRadius", fixed: { swingPlane: 60 },
  }).status, "DEPENDENT_INPUTS");
});

test("Swing Direction derived from Club Path cannot reconstruct the missing Club Path", () => {
  const derived = iron("a", {
    attackAngle: attack(-4), swingPlane: degrees(60),
    swingDirection: degrees(2, { provenance: "derived_by_app", dependsOn: ["clubPath"] }),
  });
  const reference = iron("b", { attackAngle: attack(-6), clubPath: path(1) });
  const result = analyze({ shots: [derived, reference], geometryConstraints: [
    { hold: "swingPlane", shotIds: ["a", "b"] },
  ] });
  const { readings, geometryBounds } = result.observations[0];
  assert.equal(readings.clubPath, undefined);
  for (const bounds of [geometryBounds, result.geometryConstraints[0]]) {
    assert.equal(bounds.status, "DEPENDENT_INPUTS");
    assert.equal(bounds.solutions.length, 0);
    assert.ok(bounds.inputs[0].dependencies.fields.includes("clubPath"));
  }
});

test("Lower upward velocity does not imply shorter measured carry", () => {
  const args = {
    shots: [shot("reference", { ...carryContext, carry: reading(215, "yd") }),
      shot("miss", { ...carryContext, launchAngle: degrees(10), ballSpeed: reading(150, "mph"),
        dynamicLoft: degrees(13), carry: reading(232, "yd") })],
    problems: [problem("carry", 1)], comparisons: [pair()],
  };
  const result = analyze(args);
  assert.ok(150 * Math.sin(10 * rad) < 140 * Math.sin(14 * rad));
  const launch = relevance(result, "launchAngle", "flight_transport").observations[0];
  assert.equal(launch.outcomeDelta, 17);
  assert.ok(launch.sensitivity.verticalDelta < 0);
  assert.ok(launch.sensitivity.horizontalDelta > 0);
  assert.equal(launch.status, "LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED");
  assert.equal(launch.scope, "LAUNCH_VECTOR_ONLY");
  assert.equal(candidate(result, "launchAngle").level, P);
  assert.equal(result.outcomes[0].primaryFactor, null);
});
