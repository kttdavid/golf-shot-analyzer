import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
for (const module of ["physics-dplane", "physics-swing-geometry", "physics-residuals"]) {
  runInNewContext(await readFile(new URL("../public/" + module + ".js", import.meta.url), "utf8"), sandbox);
}
const { analyze } = sandbox.window.PhysicsResiduals;
const conventions = {
  spinLoft: "angle_between_delivery_vectors",
  dPlaneTilt: "dplane_tilt",
  spinAxis: "dplane_tilt",
  clubPath: "target_line_yaw",
  attackAngle: "impact_elevation",
  lowPointDistance: "target_forward_projection_positive_after_impact",
};
const read = (metric, value, extra = {}) => ({
  value, unit: "deg", convention: conventions[metric], provenance: "measured",
  independentOfInputs: true, ...extra,
});
const input = {
  handedness: "right",
  dPlane: { clubPath: 0, faceAngle: 2, attackAngle: 0, dynamicLoft: 10, faceReference: "local" },
  swing: { swingDirection: 0, swingPlane: 60, phase: -30, swingRadius: 40, lengthUnit: "in" },
  measurements: {
    spinLoft: read("spinLoft", 11, { faceReference: "local" }),
    dPlaneTilt: read("dPlaneTilt", 10, { faceReference: "local" }),
    spinAxis: read("spinAxis", 13, { source: "independent optical tracking" }),
    clubPath: read("clubPath", 17.5),
    attackAngle: read("attackAngle", -27),
    lowPointDistance: read("lowPointDistance", 53.34, { unit: "cm" }),
  },
};
const replaceReading = (metric, overrides) => ({
  ...input, measurements: { ...input.measurements, [metric]: { ...input.measurements[metric], ...overrides } },
});
const approx = (actual, expected) => {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) < 1e-8,
    "Expected " + actual + " to be close to " + expected);
};

test("All six residuals use measured minus calculated in explicit units", () => {
  const result = analyze(input);
  const expected = {
    spinLoft: [10.196043268939809, 11, "deg"],
    dPlaneTilt: [11.19556434041532, 10, "deg"],
    spinAxis: [11.19556434041532, 13, "deg"],
    clubPath: [16.102113751986018, 17.5, "deg"],
    attackAngle: [-25.65890627325528, -27, "deg"],
    lowPointDistance: [20, 21, "in"],
  };
  for (const [key, [calculated, measured, unit]] of Object.entries(expected)) {
    const item = result.comparisons[key];
    assert.equal(item.status, "COMPARABLE");
    approx(item.calculated.value, calculated);
    approx(item.normalizedMeasuredValue, measured);
    approx(item.residual, measured - calculated);
    assert.equal(item.residualUnit, unit);
    assert.equal(item.calculated.provenance, "derived_by_app");
    assert.equal(item.measured.provenance, "measured");
  }
  assert.equal(result.comparisons.lowPointDistance.measured.value, 53.34);
  assert.equal(result.comparisons.lowPointDistance.measured.unit, "cm");
  assert.equal(result.comparisons.spinAxis.measured.source, "independent optical tracking");
  assert.equal(result.models.swing.conventions.distanceModel, "constant_radius_circle_approximation");
  assert.equal(result.models.dPlane.assumptions.model, "delivery_vectors_only");
  assert.equal(result.models.dPlane.inputs.clubPath, 0);
  assert.equal(result.models.swing.inputs.phase, -30);
});

test("Missing or incompatible readings preserve model values and carry explicit statuses", () => {
  const result = analyze({
    ...input, dPlane: { ...input.dPlane, dynamicLoft: null },
    measurements: { clubPath: read("clubPath", 17.5), attackAngle: null, spinLoft: input.measurements.spinLoft },
  });
  assert.ok(result.models.dPlane.reasonCodes.includes("MISSING:dynamicLoft"));
  assert.equal(result.comparisons.spinLoft.status, "MODEL_UNAVAILABLE");
  assert.equal(result.comparisons.spinLoft.measured.value, 11);
  assert.equal(result.comparisons.spinLoft.residual, null);
  assert.equal(result.comparisons.attackAngle.status, "MEASUREMENT_MISSING");
  approx(result.comparisons.attackAngle.calculated.value, -25.65890627325528);
  assert.equal(result.comparisons.attackAngle.residual, null);
  assert.equal(result.comparisons.clubPath.status, "COMPARABLE");
  assert.equal(analyze({ dPlane: null, measurements: null, swing: null }).models.swing.status, "INSUFFICIENT_DATA");
});

test("Unverified low-point projection, units, and sign are not guessed", () => {
  for (const changes of [{ convention: undefined }, { convention: "distance_along_arc" }, { convention: "positive_before" }]) {
    const distance = analyze(replaceReading("lowPointDistance", changes)).comparisons.lowPointDistance;
    assert.equal(distance.status, "INCOMPATIBLE_CONVENTION");
    assert.equal(distance.residual, null);
    approx(distance.calculated.value, 20);
  }
  const distance = analyze(replaceReading("lowPointDistance", { unit: "unknown" })).comparisons.lowPointDistance;
  assert.equal(distance.status, "INCOMPATIBLE_UNIT");
  const noRadius = analyze({ ...input, swing: { ...input.swing, swingRadius: null, lengthUnit: null } });
  assert.equal(noRadius.comparisons.lowPointDistance.residual, null);
  assert.equal(noRadius.comparisons.clubPath.status, "COMPARABLE");
  assert.equal(analyze(replaceReading("attackAngle", { unit: "rad" })).comparisons.attackAngle.status, "INCOMPATIBLE_UNIT");
});

test("Generic residuals distinguish descriptive device values from independent measurements", () => {
  const calculated = analyze(replaceReading("spinLoft", {
    provenance: "calculated_by_device", dependsOn: ["dynamicLoft", "attackAngle"],
  })).comparisons.spinLoft;
  approx(calculated.residual, 11 - 10.196043268939809);
  assert.equal(calculated.measured.provenance, "calculated_by_device");
  assert.equal(calculated.independentEvidenceEligible, false);
  const unknown = analyze(replaceReading("clubPath", { provenance: undefined })).comparisons.clubPath;
  assert.equal(unknown.status, "COMPARABLE");
  assert.equal(unknown.measured.provenance, "unknown");
  assert.equal(unknown.independentEvidenceEligible, false);
  assert.equal(analyze(input).comparisons.spinAxis.independentEvidenceEligible, true);
});

test("Spin Axis rejects device-derived, unknown, and circular comparisons", () => {
  for (const provenance of ["calculated_by_device", "derived_by_app", "unknown"]) {
    const axis = analyze(replaceReading("spinAxis", { provenance })).comparisons.spinAxis;
    assert.equal(axis.status, "NON_INDEPENDENT_PROVENANCE");
    assert.equal(axis.residual, null);
    assert.equal(axis.measured.value, 13);
  }
  for (const dependsOn of [["faceAngle"], ["faceToPath", "spinLoft"]]) {
    const axis = analyze(replaceReading("spinAxis", { dependsOn })).comparisons.spinAxis;
    assert.equal(axis.status, "INDEPENDENCE_UNCONFIRMED");
    assert.equal(axis.residual, null);
    assert.equal(axis.independentEvidenceEligible, false);
  }
});

test("Face reference compatibility keeps distinct measurements apart", () => {
  const center = analyze({ ...input, dPlane: { ...input.dPlane, faceReference: "center" } }).comparisons;
  assert.equal(center.spinLoft.status, "FACE_REFERENCE_UNCONFIRMED_OR_MISMATCHED");
  assert.equal(center.dPlaneTilt.residual, null);
  assert.equal(center.spinAxis.status, "LOCAL_FACE_REFERENCE_UNCONFIRMED");
  const matchingCenter = analyze({
    ...replaceReading("spinLoft", { faceReference: "center" }),
    dPlane: { ...input.dPlane, faceReference: "center" },
  }).comparisons;
  assert.equal(matchingCenter.spinLoft.status, "COMPARABLE");
  assert.equal(matchingCenter.spinAxis.residual, null);
});

test("Handedness flips signed horizontal residuals exactly once", () => {
  const right = analyze({ ...input, frame: "app_normalized" }).comparisons;
  const leftInput = { ...input, frame: "app_normalized", handedness: "left" };
  const left = analyze(leftInput).comparisons;
  for (const metric of ["clubPath", "dPlaneTilt", "spinAxis"]) {
    approx(left[metric].residual, -right[metric].residual);
    assert.equal(left[metric].measured.value, right[metric].measured.value);
  }
  for (const metric of ["spinLoft", "attackAngle", "lowPointDistance"]) {
    approx(left[metric].residual, right[metric].residual);
  }
  const physicalMeasurement = analyze({
    ...leftInput, measurements: { clubPath: read("clubPath", -17.5, { frame: "physical" }) },
  }).comparisons.clubPath;
  approx(physicalMeasurement.residual, left.clubPath.residual);
});

test("Club Path uses shortest signed yaw across the wrap boundary", () => {
  const result = analyze({
    ...input, swing: { ...input.swing, phase: 0, swingDirection: 179 },
    measurements: { clubPath: read("clubPath", -179) },
  });
  approx(result.comparisons.clubPath.residual, 2);
  const reverse = analyze({
    ...input, swing: { ...input.swing, phase: 0, swingDirection: -179 },
    measurements: { clubPath: read("clubPath", 179) },
  });
  approx(reverse.comparisons.clubPath.residual, -2);
});

test("Phase anchors allow cross-parameter comparisons and withhold self-comparisons", () => {
  for (const anchor of ["attackAngle", "clubPath", "lowPointDistance"]) {
    const result = analyze({ ...input, swing: { ...input.swing, phase: null, anchor } });
    assert.equal(result.models.swing.status, "OK");
    assert.equal(result.comparisons[anchor].status, "MEASUREMENT_USED_BY_MODEL");
    assert.equal(result.comparisons[anchor].residual, null);
    const other = anchor === "clubPath" ? "attackAngle" : "clubPath";
    assert.equal(result.comparisons[other].status, "COMPARABLE");
  }
  const dependent = analyze({
    ...input, swing: { ...input.swing, phaseDependsOn: ["attackAngle"] },
  }).comparisons;
  assert.equal(dependent.attackAngle.status, "MEASUREMENT_USED_BY_MODEL");
  assert.equal(dependent.clubPath.status, "COMPARABLE");

  const anchored = { ...input, swing: { ...input.swing, phase: null, anchor: "clubPath", swingDirection: 9 } };
  const right = analyze(anchored).comparisons;
  const left = analyze({ ...anchored, handedness: "left", frame: "app_normalized" }).comparisons;
  approx(right.attackAngle.residual, left.attackAngle.residual);
  assert.equal(left.clubPath.status, "MEASUREMENT_USED_BY_MODEL");
});

test("Missing anchors and multiple solutions are retained without choosing a residual", () => {
  const swing = { ...input.swing, phase: null, anchor: "lowPointDistance" };
  const missing = analyze({ ...input, swing, measurements: { clubPath: input.measurements.clubPath } });
  assert.equal(missing.models.swing.status, "ANCHOR_UNAVAILABLE");
  assert.ok(missing.models.swing.reasonCodes.includes("MEASUREMENT_MISSING"));
  assert.equal(missing.comparisons.clubPath.residual, null);
  const noPlane = analyze({ ...input, swing: { ...swing, swingPlane: null } });
  assert.equal(noPlane.models.swing.status, "INSUFFICIENT_DATA");
  assert.equal(noPlane.comparisons.lowPointDistance.status, "MODEL_UNAVAILABLE");

  const ambiguous = analyze({
    ...input, swing: { ...swing, swingDirection: 63.43494882292201 },
    measurements: {
      ...input.measurements,
      lowPointDistance: read("lowPointDistance", 20 * (Math.sqrt(3) - 1) / Math.sqrt(5), { unit: "in" }),
    },
  });
  assert.equal(ambiguous.models.swing.status, "MULTIPLE_SOLUTIONS");
  assert.equal(ambiguous.comparisons.clubPath.status, "AMBIGUOUS_MODEL");
  assert.equal(ambiguous.comparisons.clubPath.residual, null);
  approx(ambiguous.models.swing.solutions[0].phase, -60);
  approx(ambiguous.models.swing.solutions[1].phase, -30);
  assert.equal(ambiguous.comparisons.spinAxis.status, "COMPARABLE");
});

test("Contradictory numbers remain signed differences, and flagged readings are withheld", () => {
  const result = analyze(replaceReading("spinAxis", { value: -45 }));
  assert.equal(result.comparisons.spinAxis.status, "COMPARABLE");
  approx(result.comparisons.spinAxis.residual, -56.19556434041532);
  assert.ok(!Object.hasOwn(result.comparisons.spinAxis, "significant"));
  assert.ok(!Object.hasOwn(result.comparisons.spinAxis, "cause"));
  const suspect = analyze(replaceReading("clubPath", { quality: "conflicting" }));
  assert.equal(suspect.comparisons.clubPath.status, "MEASUREMENT_UNRELIABLE");
  assert.equal(suspect.comparisons.clubPath.residual, null);
  assert.equal(suspect.comparisons.attackAngle.status, "COMPARABLE");
});

test("Parallel D-Plane vectors still define 3D Spin Loft, with no defined tilt", () => {
  const result = analyze({ ...input, dPlane: { ...input.dPlane, faceAngle: 0, dynamicLoft: 0 } });
  assert.equal(result.models.dPlane.status, "DEGENERATE_GEOMETRY");
  assert.equal(result.comparisons.spinLoft.calculated.value, 0);
  assert.equal(result.comparisons.spinLoft.residual, 11);
  assert.equal(result.comparisons.dPlaneTilt.residual, null);
  assert.equal(result.comparisons.spinAxis.residual, null);
});

test("Input readings and existing priorities are independent of this comparison", () => {
  const priorities = Object.freeze([Object.freeze({ outcome: "carry" })]);
  const before = JSON.stringify(input);
  assert.deepEqual(analyze({ ...input, priorities }), analyze(input));
  assert.equal(JSON.stringify(input), before);
  assert.deepEqual(priorities, [{ outcome: "carry" }]);
  assert.ok(!Object.hasOwn(analyze(input), "priorities"));
});
