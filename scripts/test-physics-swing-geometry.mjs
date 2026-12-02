import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
runInNewContext(await readFile(new URL("../public/physics-swing-geometry.js", import.meta.url), "utf8"), sandbox);
const engine = sandbox.window.PhysicsSwingGeometry;

const right = { handedness: "right", swingDirection: 0, swingPlane: 60 };
const radius = { swingRadius: 40, lengthUnit: "in" };
const approx = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance,
    "Expected " + actual + " to be within " + tolerance + " of " + expected);
};
function single(result) {
  assert.equal(result.status, "OK", JSON.stringify(result.reasonCodes));
  assert.equal(result.solutions.length, 1);
  return result.solutions[0];
}
function vector(actual, expected) {
  assert.equal(actual.length, expected.length);
  expected.forEach((value, index) => approx(actual[index], value));
}

test("Independent 60° inclined-plane reference at −30° phase", () => {
  const result = engine.forward({ ...right, ...radius, phase: -30 });
  const solution = single(result);
  assert.equal(result.provenance, "derived_by_app");
  assert.equal(result.conventions.tangentModel, "exact_inclined_plane");
  assert.equal(result.conventions.distanceModel, "constant_radius_circle_approximation");
  const root3 = Math.sqrt(3);
  vector(solution.tangent, [1 / 4, root3 / 2, -root3 / 4]);
  approx(solution.attackAngle, -25.65890627325528);
  approx(solution.clubPath, 16.102113751986018);
  vector(solution.lowPointOffset, [20 - 10 * root3, 20, 30 - 20 * root3]);
  approx(solution.lowPointDistance, 20);
  assert.equal(solution.lengthUnit, "in");
});

test("Independent vertical plane reference at 30° after low point", () => {
  const solution = single(engine.forward({ ...right, swingDirection: 90, swingPlane: 90, phase: 30, ...radius }));
  vector(solution.tangent, [Math.sqrt(3) / 2, 0, 1 / 2]);
  approx(solution.attackAngle, 30);
  approx(solution.clubPath, 90);
  approx(solution.lowPointDistance, 0);
  vector(solution.lowPointOffset, [-20, 0, 20 * Math.sqrt(3) - 40]);
});

test("Low point and before/after sign conventions survive independent unit scaling", () => {
  const atLow = single(engine.forward({ ...right, ...radius, phase: 0 }));
  vector(atLow.tangent, [0, 1, 0]);
  vector(atLow.lowPointOffset, [0, 0, 0]);
  assert.equal(atLow.attackAngle, 0);
  assert.equal(atLow.clubPath, 0);
  const afterLow = single(engine.forward({ ...right, ...radius, phase: 30 }));
  assert.ok(afterLow.attackAngle > 0 && afterLow.clubPath < 0);
  approx(afterLow.lowPointDistance, -20);
  const metric = single(engine.forward({ ...right, swingRadius: 101.6, lengthUnit: "cm", phase: 30 }));
  approx(metric.lowPointDistance, -50.8);
  vector(metric.tangent, afterLow.tangent);
  assert.equal(metric.lengthUnit, "cm");
});

test("Exact tangent needs no radius or distance", () => {
  const input = Object.freeze({ ...right, phase: -30 });
  const solution = single(engine.forward(input));
  assert.equal(solution.swingRadius, null);
  assert.equal(solution.lowPointOffset, null);
  assert.equal(solution.lowPointDistance, null);
  approx(Math.hypot(...solution.tangent), 1);
  assert.equal(input.phase, -30);
});

test("Physical and app-normalized left-handed cases mirror once", () => {
  const options = { ...right, ...radius, swingDirection: 23, phase: -31 };
  const original = single(engine.forward(options));
  const physical = single(engine.forward({ ...options, handedness: "left", swingDirection: -23 }));
  const normalized = single(engine.forward({ ...options, handedness: "left", frame: "app_normalized" }));

  for (const left of [physical, normalized]) {
    approx(left.swingDirection, -original.swingDirection);
    approx(left.clubPath, -original.clubPath);
    approx(left.attackAngle, original.attackAngle);
    const [tx, ty, tz] = original.tangent;
    vector(left.tangent, [-tx, ty, tz]);
    const [x, y, z] = original.lowPointOffset;
    vector(left.lowPointOffset, [-x, y, z]);
    approx(left.lowPointDistance, original.lowPointDistance);
  }
  const inverse = single(engine.fromClubPath({
    ...options, handedness: "left", frame: "app_normalized", clubPath: original.clubPath,
  }));
  approx(inverse.phase, original.phase);
  approx(inverse.clubPath, -original.clubPath);
});

test("Forward and tangent inverses agree across planes, headings, hands and phases", () => {
  for (const handedness of ["right", "left"]) {
    for (const swingDirection of [-179, -21, 0, 44, 179]) {
      for (const swingPlane of [20, 60, 89]) {
        for (const phase of [-75, -22, 0, 41, 80]) {
          const setup = { handedness, swingDirection, swingPlane, ...radius };
          const original = single(engine.forward({ ...setup, phase }));
          const { attackAngle, clubPath } = original;
          for (const inverse of [
            engine.fromAttackAngle({ ...setup, attackAngle }),
            engine.fromClubPath({ ...setup, clubPath }),
            engine.inferSwingDirection({ handedness, swingPlane, attackAngle, clubPath }),
          ]) {
            const found = single(inverse);
            approx(found.phase, phase);
            approx(found.swingDirection, swingDirection);
            approx(found.clubPath, clubPath);
            vector(found.tangent, original.tangent);
          }
          const plane = engine.inferSwingPlane({ handedness, swingDirection, attackAngle, clubPath });
          if (phase === 0) assert.equal(plane.status, "UNDERDETERMINED");
          else approx(single(plane).swingPlane, swingPlane);
        }
      }
    }
  }
});

test("Known radius and low-point projection round-trip without choosing an arbitrary root", () => {
  for (const handedness of ["right", "left"]) {
    for (const swingDirection of [-81, 0, 37, 129, 180]) {
      for (const phase of [-90, -42, 0, 28, 90]) {
        const setup = { ...right, ...radius, handedness, swingDirection };
        const original = single(engine.forward({ ...setup, phase }));
        const inverse = engine.fromLowPointDistance({ ...setup, lowPointDistance: original.lowPointDistance });
        assert.ok(["OK", "MULTIPLE_SOLUTIONS"].includes(inverse.status), JSON.stringify({ setup, phase, inverse }));
        assert.ok(inverse.solutions.some(solution => Math.abs(solution.phase - phase) < 1e-8));
        for (const solution of inverse.solutions) approx(solution.lowPointDistance, original.lowPointDistance);
      }
    }
  }
});

test("Same signed low-point distance identifies two different phases and delivery vectors", () => {
  // cos(d) = sin(d)/2 = 1/sqrt(5) makes -60° and -30° symmetric about the maximum.
  const setup = { ...right, ...radius, swingDirection: 63.43494882292201 };
  const distance = 20 * (Math.sqrt(3) - 1) / Math.sqrt(5);
  const result = engine.fromLowPointDistance({ ...setup, lowPointDistance: distance });
  assert.equal(result.status, "MULTIPLE_SOLUTIONS");
  assert.equal(result.solutions.length, 2);
  approx(result.solutions[0].phase, -60);
  approx(result.solutions[1].phase, -30);
  assert.ok(result.solutions[0].attackAngle < result.solutions[1].attackAngle);
  const maximum = 40 * (Math.sqrt(2) - 1) / Math.sqrt(5);
  approx(single(engine.fromLowPointDistance({ ...setup, lowPointDistance: maximum })).phase, -45);
  assert.equal(engine.fromLowPointDistance({ ...setup, lowPointDistance: maximum + 0.0001 }).status, "NO_SOLUTION");
});

test("Low-point inversion handles zero and the linear half-angle case", () => {
  approx(single(engine.fromLowPointDistance({ ...right, ...radius, lowPointDistance: 0 })).phase, 0);
  // Perpendicular heading with a vertical plane projects every phase to zero.
  const setup = { ...right, ...radius, swingDirection: 90, swingPlane: 90 };
  assert.equal(engine.fromLowPointDistance({ ...setup, lowPointDistance: 0 }).status, "UNDERDETERMINED");
  assert.equal(engine.fromLowPointDistance({ ...setup, lowPointDistance: 1 }).status, "NO_SOLUTION");
  // d=45°, β=60°, h=+1 and k=-2B imply the quadratic term vanishes.
  const linear = engine.fromLowPointDistance({
    ...right, ...radius, swingDirection: 45, lowPointDistance: -40 / Math.sqrt(2),
  });
  approx(single(linear).phase, 53.13010235415598);
});

test("Radius inverse returns only finite positive radii supported by the projection", () => {
  const result = single(engine.inferSwingRadius({ ...right, phase: -30, lowPointDistance: 20, lengthUnit: "in" }));
  approx(result.swingRadius, 40);
  approx(result.lowPointDistance, 20);
  for (const lowPointDistance of [0, -20]) {
    assert.equal(engine.inferSwingRadius({ ...right, phase: -30, lowPointDistance, lengthUnit: "in" }).status, "NO_SOLUTION");
  }
  assert.equal(engine.inferSwingRadius({ ...right, phase: 0, lowPointDistance: 0, lengthUnit: "in" }).status, "UNDERDETERMINED");
  assert.equal(engine.inferSwingRadius({ ...right, phase: 0, lowPointDistance: 2, lengthUnit: "in" }).status, "NO_SOLUTION");
});

test("Vertical tangents, vertical plane, limits and incompatible geometry are explicit", () => {
  const vertical = single(engine.forward({ ...right, swingPlane: 90, phase: -90 }));
  assert.equal(vertical.clubPath, null);
  assert.equal(vertical.clubPathStatus, "UNDEFINED_VERTICAL_TANGENT");
  assert.equal(vertical.attackAngle, -90);
  assert.equal(single(engine.inferSwingPlane({ ...right, attackAngle: -90 })).swingPlane, 90);
  assert.equal(engine.fromClubPath({ ...right, swingPlane: 90, clubPath: 0 }).status, "UNDERDETERMINED");
  assert.equal(engine.fromClubPath({ ...right, swingPlane: 90, clubPath: 1 }).status, "NO_SOLUTION");
  assert.equal(engine.inferSwingDirection({ ...right, swingPlane: 90, attackAngle: -90, clubPath: 0 }).status, "UNDERDETERMINED");
  assert.equal(engine.fromAttackAngle({ ...right, attackAngle: 61 }).status, "NO_SOLUTION");
  assert.equal(engine.fromClubPath({ ...right, clubPath: 91 }).status, "NO_SOLUTION");
  assert.equal(engine.inferSwingPlane({ ...right, attackAngle: 5, clubPath: 10 }).status, "NO_SOLUTION");
  assert.equal(engine.forward({ ...right, swingPlane: 0, phase: 0 }).status, "DEGENERATE_GEOMETRY");
  approx(single(engine.fromClubPath({ ...right, clubPath: 90 })).phase, -90);
  approx(single(engine.fromAttackAngle({ ...right, attackAngle: 60 })).phase, 90);
});

test("Unknown measurements, unsupported units and invalid ranges are never filled in", () => {
  assert.equal(engine.forward(null).status, "INSUFFICIENT_DATA");
  assert.ok(engine.forward({ ...right }).reasonCodes.includes("MISSING:phase"));
  assert.ok(engine.forward({ ...right, phase: 5, swingRadius: 40 }).reasonCodes.includes("MISSING:lengthUnit"));
  assert.ok(engine.fromLowPointDistance({ ...right, ...radius }).reasonCodes.includes("MISSING:lowPointDistance"));
  for (const invalid of [
    { phase: 95 }, { swingPlane: -1 }, { swingPlane: 91 }, { handedness: "unknown" },
    { ...radius, swingRadius: -1 }, { ...radius, lengthUnit: "guess" }, { swingDirection: "0" },
  ]) {
    const result = engine.forward({ ...right, phase: 0, ...invalid });
    assert.equal(result.status, "INVALID_INPUT");
    assert.equal(result.solutions.length, 0);
  }
});
