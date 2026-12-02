import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
runInNewContext(await readFile(new URL("../public/physics-dplane.js", import.meta.url), "utf8"), sandbox);
const { calculate } = sandbox.window.PhysicsDPlane;

const angleTolerance = 0.00001;
const vectorTolerance = 1e-12;
const delivery = (clubPath, faceAngle, attackAngle, dynamicLoft) => ({
  clubPath, faceAngle, attackAngle, dynamicLoft, faceReference: "local",
});
const measuredAxis = {
  degrees: 12,
  provenance: "measured",
  independentOfDelivery: true,
  convention: "dplane_tilt",
};
const standardDelivery = delivery(0, 2, 0, 10);
const withAxis = (axis, input = standardDelivery) => calculate({ ...input, spinAxis: axis });
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);

function approx(actual, expected, tolerance = angleTolerance) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    "Expected " + actual + " to be within " + tolerance + " of " + expected);
}

function vectorApprox(actual, expected) {
  assert.equal(actual.length, expected.length);
  expected.forEach((value, index) => approx(actual[index], value, vectorTolerance));
}

const referenceCases = [
  { input: [0, 2, 0, 10], loft: 10.196043, tilt: 11.195564 },
  { input: [0, 2, 0, 30], loft: 30.060399, tilt: 3.459189 },
  { input: [5, 2, -4, 16], loft: 20.219002, tilt: -8.349449 },
  { input: [0, 0, -4, 16], loft: 20, tilt: 0 },
];
for (const { input, loft, tilt } of referenceCases) {
  test("Reference angles " + input.join(", "), () => {
    const result = calculate(delivery(...input));
    assert.equal(result.status, "OK");
    approx(result.spinLoftDegrees, loft);
    approx(result.dPlaneTiltDegrees, tilt);
  });
}

test("The vectors are unit vectors and the signed normal is perpendicular to both", () => {
  const { clubheadVelocity: v, clubfaceNormal: n, dPlaneNormal: c } = calculate(delivery(0, 0, 0, 30));
  vectorApprox(v, [0, 1, 0]);
  vectorApprox(n, [0, Math.sqrt(3) / 2, 0.5]);
  vectorApprox(c, [1, 0, 0]);

  for (const { input } of referenceCases) {
    const result = calculate(delivery(...input));
    const { clubheadVelocity, clubfaceNormal, dPlaneNormal } = result;
    for (const vector of [clubheadVelocity, clubfaceNormal, dPlaneNormal]) {
      approx(Math.hypot(...vector), 1, vectorTolerance);
    }
    approx(dot(clubheadVelocity, dPlaneNormal), 0, vectorTolerance);
    approx(dot(clubfaceNormal, dPlaneNormal), 0, vectorTolerance);
  }
});

test("Physical mirror preserves loft, reverses tilt and transforms the normal as a cross product", () => {
  const original = calculate(delivery(5, 2, -4, 16));
  const mirrored = calculate(delivery(-5, -2, -4, 16));
  approx(mirrored.spinLoftDegrees, original.spinLoftDegrees);
  approx(mirrored.dPlaneTiltDegrees, -original.dPlaneTiltDegrees);
  for (const field of ["clubheadVelocity", "clubfaceNormal"]) {
    const [x, y, z] = original[field];
    vectorApprox(mirrored[field], [-x, y, z]);
  }
  const [x, y, z] = original.dPlaneNormal;
  vectorApprox(mirrored.dPlaneNormal, [x, -y, -z]);
});

test("Rotating both headings about the vertical axis preserves loft and tilt", () => {
  const offsetDegrees = 177;
  const original = calculate(delivery(5, 2, -4, 16));
  const rotated = calculate(delivery(5 + offsetDegrees - 360, 2 + offsetDegrees, -4, 16));
  assert.equal(rotated.status, "OK");
  approx(rotated.spinLoftDegrees, original.spinLoftDegrees);
  approx(rotated.dPlaneTiltDegrees, original.dPlaneTiltDegrees);
  const turn = offsetDegrees * Math.PI / 180;
  for (const field of ["clubheadVelocity", "clubfaceNormal", "dPlaneNormal"]) {
    const [x, y, z] = original[field];
    vectorApprox(rotated[field], [x * Math.cos(turn) + y * Math.sin(turn), y * Math.cos(turn) - x * Math.sin(turn), z]);
  }
});

test("App-normalized horizontal angles and Spin Axis convert to physical signs once", () => {
  const input = delivery(5, 2, -4, 16);
  const right = withAxis(measuredAxis, input);
  const normalizedRight = withAxis(measuredAxis, { ...input, frame: "app_normalized", handedness: "right" });
  approx(normalizedRight.dPlaneTiltDegrees, right.dPlaneTiltDegrees);
  approx(normalizedRight.spinAxisResidualDegrees, right.spinAxisResidualDegrees);
  const normalizedLeft = { ...input, frame: "app_normalized", handedness: "left" };
  const left = withAxis(measuredAxis, normalizedLeft);
  const physicalLeft = withAxis({ ...measuredAxis, degrees: -12 }, {
    ...delivery(-5, -2, -4, 16), handedness: "left",
  });
  approx(left.dPlaneTiltDegrees, physicalLeft.dPlaneTiltDegrees);
  approx(left.spinAxisResidualDegrees, -right.spinAxisResidualDegrees);
  approx(left.spinAxisResidualDegrees, physicalLeft.spinAxisResidualDegrees);
  assert.equal(left.spinAxisComparison.reportedDegrees, 12);
  assert.equal(left.spinAxisComparison.physicalDegrees, -12);
  const mixedFrames = withAxis({ ...measuredAxis, degrees: -12, frame: "physical" }, normalizedLeft);
  approx(mixedFrames.spinAxisResidualDegrees, left.spinAxisResidualDegrees);
});

test("Missing input remains missing, zero is valid, and bad input returns explicit reasons", () => {
  const missing = calculate({ ...standardDelivery, faceAngle: null, dynamicLoft: undefined });
  assert.equal(missing.status, "INSUFFICIENT_DATA");
  assert.equal(missing.spinLoftDegrees, null);
  assert.ok(missing.reasonCodes.includes("MISSING:faceAngle"));
  assert.ok(missing.reasonCodes.includes("MISSING:dynamicLoft"));
  assert.equal(calculate(null).status, "INSUFFICIENT_DATA");
  assert.equal(calculate(standardDelivery).status, "OK");

  for (const [field, value] of [
    ["clubPath", "2"], ["faceAngle", Infinity], ["attackAngle", NaN], ["dynamicLoft", 91],
    ["attackAngle", 1n], ["frame", "unknown"], ["faceReference", "unsupported"],
  ]) {
    const result = calculate({ ...standardDelivery, [field]: value });
    assert.equal(result.status, "INVALID_INPUT");
    assert.equal(result.dPlaneNormal, null);
    assert.equal(result.spinLoftDegrees, null);
  }
  assert.equal(calculate({ ...standardDelivery, frame: "app_normalized" }).status, "INVALID_INPUT");
});

test("Parallel, antiparallel and near-zero spin loft withhold orientation and residual", () => {
  for (const [input, status, loft, reason] of [
    [delivery(0, 0, 5, 5), "DEGENERATE_GEOMETRY", 0, "PARALLEL_INPUT_VECTORS"],
    [delivery(0, 180, 5, -5), "DEGENERATE_GEOMETRY", 180, "ANTIPARALLEL_INPUT_VECTORS"],
    [delivery(0, 0, 0, 0.0000005), "NEAR_ZERO_SPIN_LOFT", 0.0000005, "PLANE_ORIENTATION_ILL_CONDITIONED"],
  ]) {
    const result = withAxis(measuredAxis, input);
    assert.equal(result.status, status);
    approx(result.spinLoftDegrees, loft, vectorTolerance);
    assert.equal(result.dPlaneNormal, null);
    assert.equal(result.dPlaneTiltDegrees, null);
    assert.equal(result.spinAxisResidualDegrees, null);
    assert.ok(result.reasonCodes.includes(reason));
    assert.equal(result.spinAxisComparison.status, "GEOMETRY_UNAVAILABLE");
    assert.equal(result.spinAxisComparison.independentEvidenceEligible, false);
  }
  assert.equal(calculate(delivery(0, 0, 0, 0.000002)).status, "OK");
});

test("Nonstandard geometry retains mathematical outputs and withholds a measured comparison", () => {
  for (const [input, reason] of [
    [delivery(0, 20, 10, 5), "NON_POSITIVE_VERTICAL_DELIVERY_GAP"],
    [delivery(0, 90, 0, 5), "CLUBHEAD_NOT_MOVING_INTO_FACE_NORMAL"],
    [delivery(0, 120, 0, 5), "CLUBHEAD_NOT_MOVING_INTO_FACE_NORMAL"],
    [delivery(0, 0, 5, 90), "VERTICAL_VECTOR_HAS_NO_HORIZONTAL_DIRECTION"],
  ]) {
    const result = withAxis(measuredAxis, input);
    assert.equal(result.status, "NONSTANDARD_GEOMETRY");
    assert.ok(result.reasonCodes.includes(reason));
    assert.ok(Number.isFinite(result.spinLoftDegrees));
    assert.ok(Number.isFinite(result.dPlaneTiltDegrees));
    approx(Math.hypot(...result.dPlaneNormal), 1, vectorTolerance);
    assert.equal(result.spinAxisResidualDegrees, null);
    assert.equal(result.spinAxisComparison.independentEvidenceEligible, false);
  }
});

test("A residual is measured minus calculated, keeping readings and model results distinct", () => {
  const input = Object.freeze({ ...standardDelivery, spinAxis: Object.freeze(measuredAxis), spinLoft: 9, dPlaneTilt: 13 });
  const result = calculate(input);
  assert.equal(result.provenance.geometry, "derived_by_app");
  assert.equal(result.provenance.spinAxisResidual, "derived_by_app");
  assert.equal(result.spinAxisComparison.status, "COMPARABLE");
  assert.equal(result.spinAxisComparison.provenance, "measured");
  assert.equal(result.spinAxisComparison.independentEvidenceEligible, true);
  approx(result.spinAxisResidualDegrees, 12 - 11.195564);
  approx(result.spinLoftDegrees, 10.196043);
  assert.equal(input.spinLoft, 9);
  assert.equal(input.dPlaneTilt, 13);
  assert.equal(input.spinAxis.degrees, 12);

  const zero = withAxis({ ...measuredAxis, degrees: 0 }, delivery(0, 0, -4, 16));
  assert.equal(zero.spinAxisResidualDegrees, 0);
});

test("Device-calculated, app-derived, and unknown Spin Axis cannot corroborate the model", () => {
  for (const provenance of ["calculated_by_device", "derived_by_app", "unknown", undefined]) {
    const result = withAxis({ ...measuredAxis, provenance });
    assert.equal(result.spinAxisComparison.status, "NON_INDEPENDENT_PROVENANCE");
    assert.equal(result.spinAxisComparison.independentEvidenceEligible, false);
    assert.equal(result.spinAxisComparison.reportedDegrees, 12);
    assert.equal(result.spinAxisResidualDegrees, null);
    assert.equal(result.provenance.spinAxisResidual, null);
  }
});

test("Residual requires confirmed independence, a comparable convention, and a local face normal", () => {
  for (const [axis, status] of [
    [undefined, "NOT_PROVIDED"],
    [{ ...measuredAxis, degrees: NaN }, "INVALID_READING"],
    [{ ...measuredAxis, degrees: 95 }, "INVALID_READING"],
    [{ ...measuredAxis, independentOfDelivery: false }, "INDEPENDENCE_UNCONFIRMED"],
    [{ ...measuredAxis, convention: undefined }, "INCOMPATIBLE_CONVENTION"],
    [{ ...measuredAxis, frame: "app_normalized" }, "INCOMPATIBLE_CONVENTION"],
  ]) {
    const result = withAxis(axis);
    assert.equal(result.spinAxisComparison.status, status);
    assert.equal(result.spinAxisComparison.independentEvidenceEligible, false);
    assert.equal(result.spinAxisResidualDegrees, null);
  }

  for (const faceReference of ["center", "unknown", "conflicting", null, undefined]) {
    const result = withAxis(measuredAxis, { ...standardDelivery, faceReference });
    assert.equal(result.assumptions.faceReference, faceReference ?? "unknown");
    assert.equal(result.status, "OK", "The vector geometry itself remains computable");
    approx(result.spinLoftDegrees, 10.196043);
    assert.equal(result.spinAxisComparison.status, "LOCAL_FACE_REFERENCE_UNCONFIRMED");
    assert.equal(result.spinAxisComparison.independentEvidenceEligible, false);
    assert.equal(result.spinAxisResidualDegrees, null);
  }
});
