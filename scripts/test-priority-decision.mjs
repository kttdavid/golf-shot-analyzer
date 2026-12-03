import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

const sandbox = { window: {} };
for (const script of ["physics-dplane", "physics-swing-geometry", "physics-residuals", "physics-reverse-inference",
  "physics-counterfactual", "priority-decision"]) {
  runInNewContext(await readFile(new URL("../public/" + script + ".js", import.meta.url), "utf8"), sandbox);
}
const { decide, evaluateMateriality } = sandbox.window.PriorityDecision;
const repeated = (value, count) => Array(count).fill(value);
const rows = values => values.map((ratio, index) => ({ shotId: String(index + 1), ratio }));
const out = (result, ids) => assert.equal(Array.from(result.priorities, item => item.id).join("|"), ids.join("|"));
const approx = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + " != " + b);
const minor = [0.8, ...repeated(1.2, 9)];
const major = [...repeated(0.8, 5), ...repeated(2.5, 5)];
const isolated = [...repeated(0.8, 9), 5];

for (const [id, values, counts, level, excess] of [
  ["B01", repeated(1, 10), [0, 0, 0], "L0", 0],
  ["B02", isolated, [1, 1, 1], "L1", 0.4],
  ["B03", major, [5, 5, 5], "L3", 0.75],
  ["B04", minor, [9, 0, 0], "L2", 0.18],
  ["B05", [0.3,0.5,0.6,0.4,0.8,0.5,0.6,0.3,0.4,4.5], [1, 1, 1], "L1", 0.35],
  ["B06", [0.5,0.7,0.8,0.4,0.6,1.7,1.8,2.3,2.5,3.0], [5, 5, 3], "L2", 0.63],
  ["B07", [0.8,1.1,1.2,1.1,1.3,1.2,1.4,1.2,1.3,1.4], [9, 0, 0], "L2", 0.22],
  ["B08", [...repeated(1, 7), 1.5, 2, 2.1], [3, 2, 1], "L1", 0.26],
]) {
  test(id + " cumulative counts, level and excess", () => {
    const input = rows(values);
    const result = evaluateMateriality(input);
    assert.equal(Array.from(result.counts).join(","), counts.join(","));
    assert.equal(result.level, level);
    approx(result.excess, excess);
    assert.deepEqual(result, evaluateMateriality([...input].reverse()));
  });
}

test("Q04 exhausts counts 0–10 in the three matrix columns", () => {
  const expected = ["01111111222", "01112222333", "01223333333"];
  for (const [column, ratio] of [1.25, 1.75, 2.25].entries()) {
    for (let count = 0; count <= 10; count++) {
      const result = evaluateMateriality(rows([...repeated(ratio, count), ...repeated(1, 10 - count)]));
      assert.equal(result.levels[column], "L" + expected[column][count]);
    }
  }
});

const C = "CONSISTENCY_PROBLEM", P = "PATTERN_PROBLEM";
const problem = (id, values = minor, extra = {}) => ({
  id, domain: "carryConsistency", type: C, established: true, impactEstablished: true, ratios: rows(values),
  shotIds: ["1", "2"], assessment: { verdict: "FAIL", source: "fixture_official_assessment" }, ...extra,
});
const a = problem("A"), b = problem("B", minor, { domain: "landingAccuracy" });
const compare = (a, b, impact, extra = {}) => ({ a, b, impact, ...extra });
const groupId = 'group:["A","B"]';

test("B09–B10 keep official failures and reject invalid or incomplete ratio sets", () => {
  const values = [...repeated(0, 9), 10], mean = values.reduce((sum, value) => sum + value, 0) / 10;
  const ratios = values.map((value, i) => ({ shotId: String(i + 1), deviation: Math.abs(value - mean), allowedDeviation: 2 }));
  const result = decide({ problems: [{ ...a, ratios }] });
  assert.equal(result.officialAssessments[0].assessment.verdict, "FAIL");
  assert.equal(result.detections[0].status, "MONITORING");
  approx(result.detections[0].materiality.excess, 0.35);
  out(result, []);
  for (const invalid of [{ deviation: 2, allowedDeviation: 0 }, { deviation: 2 },
    { allowedDeviation: 2 }, { deviation: -1, allowedDeviation: 2 }, { ratio: Infinity }]) {
    const invalidResult = decide({ problems: [{ ...a, ratios: [...ratios.slice(0, 9), { shotId: "10", ...invalid }] }] });
    assert.equal(invalidResult.detections[0].materiality.status, "INVALID_RATIO_INPUT");
    assert.equal(invalidResult.detections[0].materiality.level, null);
    assert.equal(invalidResult.officialAssessments[0].assessment.verdict, "FAIL");
  }
  for (const count of [9, 11]) {
    const unresolved = evaluateMateriality(rows(repeated(0.8, count)));
    assert.equal(unresolved.status, "UNSUPPORTED_COVERAGE");
    assert.equal(unresolved.excess, null);
  }
});

test("B11–B15 select zero, one or two distinct eligible outcomes", () => {
  out(decide({ problems: [problem("A", repeated(1, 10))] }), []);
  assert.equal(decide({ problems: [problem("A", isolated)] }).detections[0].status, "MONITORING");
  out(decide({ problems: [problem("A", isolated), b] }), ["B"]);
  out(decide({ problems: [a] }), ["A"]);
  const c = problem("C", minor, { domain: "ballFlightRepeatability" });
  out(decide({ problems: [a, b, c], comparisons: [compare("A", "B", 1), compare("B", "C", 1), compare("A", "C", 1)] }), ["A", "B"]);
});

test("B16–B20 compare impact, materiality, intention, excess, then consistency", () => {
  const high = problem("B", major, { domain: "landingAccuracy" });
  const moreExcess = problem("B", [0.8, ...repeated(1.4, 9)], { domain: "landingAccuracy" });
  const pattern = { ...a, type: P };
  for (const [problems, fact, ids, criterion] of [
    [[a, high], compare("A", "B", 1), ["A", "B"], "PERFORMANCE_IMPACT"],
    [[a, high], compare("A", "B", 0), ["B", "A"], "MATERIALITY"],
    [[a, b], compare("A", "B", 0, { intention: -1 }), ["B", "A"], "PLAYER_INTENTION"],
    [[a, moreExcess], compare("A", "B", 0, { intention: 0, excessComparable: true }), ["B", "A"], "SEVERITY_FREQUENCY"],
    [[pattern, b], compare("A", "B", 0, { intention: 0, excessComparable: true }), ["B", "A"], "PROBLEM_TYPE"],
  ]) {
    const result = decide({ problems, comparisons: [fact] });
    out(result, ids);
    assert.equal(result.ranking.comparisons[0].criterion, criterion);
  }
});

test("B21 and B48 withhold ranking for missing impact and selection-slot ties", () => {
  const unknown = decide({ problems: [a, b] });
  assert.equal(unknown.candidates.length, 2);
  assert.equal(unknown.ranking.unresolved, "UNRESOLVED_COMPARISON");
  out(unknown, []);
  const c = problem("C");
  const tied = (a, b) => compare(a, b, 0, { intention: 0, excessComparable: true });
  const facts = [tied("A", "B"), tied("A", "C"), tied("B", "C")];
  assert.equal(decide({ problems: [a, b, c], comparisons: facts }).ranking.unresolved, "TIE_AT_SELECTION_BOUNDARY");
  const fits = decide({ problems: [a, b], comparisons: facts });
  out(fits, ["A", "B"]);
  assert.ok(fits.priorities.every(item => item.rank === null));
});

test("B22–B25 recognize explicit goals and protect Normal Shot from shape, height and technical false positives", () => {
  const shape = problem("A", minor, { domain: "shotIntentionMismatch", type: P });
  const height = problem("B", minor, { domain: "trajectoryHeight" });
  const technical = problem("C", major, { domain: "faceAngle" });
  const normal = decide({ intention: { mode: "normal" }, problems: [shape, height, technical] });
  out(normal, []);
  assert.equal(Array.from(normal.detections, row => row.status).join(","),
    "NO_EXPLICIT_INTENTION,EFFICIENCY_NOT_ESTABLISHED,NON_PERFORMANCE_METRIC");
  out(decide({ intention: { mode: "explicit" }, problems: [{
    ...shape, ratios: undefined, assessmentMateriality: { level: "L2", source: "fixture_existing_goal_assessment" },
  }] }), ["A"]);
});

test("B26–B28 merge duplicate or aligned objectives and preserve unresolved alignment", () => {
  const rightCurve = { ...a, description: "Right curve", domain: "ballFlightRepeatability" };
  const rightLanding = { ...b, description: "Right landing" };
  const duplicate = decide({ problems: [rightCurve, rightLanding], alignments: [{ a: "A", b: "B", reason: "SAME_PROBLEM" }] });
  out(duplicate, [groupId]);
  const group = duplicate.priorities[0];
  assert.equal(group.shotIds.length, 2);
  assert.equal(group.materiality.counts[0], 9);
  assert.equal(group.members[0].description, "Right curve");
  assert.equal(group.members[1].assessment.verdict, "FAIL");

  const height = { ...b, domain: "trajectoryHeight", shotIds: ["2", "3"] };
  const aligned = { problems: [a, height], alignments: [{ a: "A", b: "B", reason: "ALIGNED_OBJECTIVE" }] };
  const pending = decide(aligned);
  assert.equal(pending.candidates[0].memberIds.length, 2);
  assert.equal(pending.ranking.unresolved, "UNRESOLVED_CONSOLIDATION");
  const establishedGroup = { memberIds: ["B", "A"], materiality: { level: "L2", source: "fixture_group_assessment" }, impactEstablished: true };
  const resolved = decide({ ...aligned, groupAssessments: [establishedGroup] });
  out(resolved, [groupId]);
  assert.equal(Array.from(resolved.priorities[0].shotIds).join(","), "1,2,3");
  assert.equal(resolved.priorities[0].materiality.excess, null);
  assert.equal(decide({ ...aligned, alignments: [{ a: "A", b: "B", sharedPossibleFactor: "clubPath" }] }).candidates.length, 2);
});

const signal = (priorityId, factor, extra = {}) => ({ priorityId, factor,
  relevant: true, alignment: "aligned", potentialImpact: "supported", physicallyPossible: true, ...extra });
const prefer = (a, b, preference) => ({ priorityId: "A", a, b, preference });

test("B29–B30 veto conflicting focus and consolidate before enforcing the cap", () => {
  const c = problem("C", major);
  const conflict = decide({ problems: [a, b], alignments: [{ a: "A", b: "B", reason: "COMMON_IMPROVEMENT_DIRECTION", conflict: true }],
    comparisons: [compare("A", "B", 1)], factorContexts: [signal("A", "clubPath", { alignment: "conflicting" }),
      signal("B", "clubPath", { alignment: "conflicting" })] });
  out(conflict, ["A", "B"]);
  assert.ok(conflict.priorities.every(item => item.focus.impactFactors.length === 0));
  const consolidated = decide({ problems: [a, b, c], alignments: [{ a: "A", b: "B", reason: "SAME_PROBLEM" }],
    comparisons: [compare(groupId, "C", 1)] });
  out(consolidated, [groupId, "C"]);
});

test("B32–B36 limit supported focus preferences, retain hypotheses and keep geometry separate", () => {
  const actual = decide({ problems: [a], factorContexts: [
    signal("A", "faceAngle"), signal("A", "clubPath"), signal("A", "clubSpeed"), signal("A", "swingPlane"),
    signal("A", "attackAngle", { relevant: false }), signal("A", "spinLoft"),
  ], factorComparisons: [prefer("faceAngle", "clubPath", 1), prefer("faceAngle", "clubSpeed", 1), prefer("clubPath", "clubSpeed", 1)] });
  const focus = actual.priorities[0].focus;
  assert.equal(Array.from(focus.impactFactors, item => item.id).join(","), "faceAngle,clubPath");
  assert.equal(focus.geometryFactors[0].id, "swingPlane");
  assert.ok(focus.impactFactors.every(item => item.label === "POSSIBLE_FACTOR"));
  assert.ok(focus.possibleFactors.some(item => item.id === "clubSpeed"));
  assert.ok(!focus.possibleFactors.some(item => item.id === "attackAngle"));
  const single = decide({ problems: [a], factorContexts: [signal("A", "clubPath")] }).priorities[0].focus;
  assert.equal(single.impactFactors.length, 1);
  const unresolved = decide({ problems: [a], factorContexts: [signal("A", "clubPath"), signal("A", "faceAngle")] }).priorities[0].focus;
  assert.equal(unresolved.impactFactors.length, 0);
  assert.equal(unresolved.possibleFactors.length, 2);
});

const reading = (value, unit, extra = {}) => ({ value, unit, provenance: "measured", independentOfInputs: true, ...extra });
const shot = (id, measurements) => ({ id, club: "7 Iron", clubId: "iron-7", clubFamily: "iron",
  handedness: "right", faceReference: "local", measurements });
const carryProblem = { id: "A", metric: "carry", direction: -1, shotIds: ["1"], referenceShotIds: ["2"] };

test("B33 and B35 preserve a supported association and veto it when explicitly irrelevant", () => {
  const shots = [shot("1", { clubSpeed: reading(90, "mph"), ballSpeed: reading(119, "mph") }),
    shot("2", { clubSpeed: reading(95, "mph"), ballSpeed: reading(132, "mph") })];
  const physics = { shots, problems: [{ ...carryProblem, metric: "ballSpeed" }],
    comparisons: [{ shotId: "1", referenceId: "2", comparable: true }] };
  const inputs = { problems: [{ ...a, domain: "distanceEfficiency" }], physics };
  const supported = decide({ ...inputs, factorContexts: [signal("A", "clubSpeed")] }).priorities[0].focus;
  assert.equal(supported.impactFactors.length, 1);
  assert.equal(supported.impactFactors[0].label, "CONTRIBUTING_FACTOR");
  const scoped = decide({ ...inputs, factorContexts: [signal("A", "clubSpeed", { relevant: false }), signal("A", "centeredness")] })
    .priorities[0].focus;
  assert.equal(scoped.evaluated.find(item => item.id === "clubSpeed").evidence[0].level, "COMPARISON_SUPPORTED_ASSOCIATION");
  assert.equal(scoped.impactFactors.length, 1);
  assert.equal(scoped.impactFactors[0].id, "centeredness");
  assert.equal(scoped.impactFactors[0].label, "POSSIBLE_FACTOR");
});

test("B31, B37–B39 and B42 preserve eligibility and use actual physics provenance and missing geometry", () => {
  const shots = [shot("1", { carry: reading(130, "yd"), attackAngle: reading(-4, "deg"), clubPath: reading(1, "deg") }),
    shot("2", { carry: reading(160, "yd") })];
  const physics = { shots, problems: [carryProblem], comparisons: [{ shotId: "1", referenceId: "2", comparable: true }] };
  const full = decide({ problems: [a], physics });
  const ballOnly = decide({ problems: [a], physics: { ...physics, shots: shots.map(item => shot(item.id, { carry: item.measurements.carry })) } });
  out(full, ["A"]);
  out(ballOnly, ["A"]);
  assert.equal(full.evidence.reverse.observations[0].geometryBounds.status, "FEASIBLE");
  assert.equal(full.evidence.reverse.observations[0].readings.swingPlane, undefined);
  assert.equal(full.evidence.reverse.observations[0].geometryScenarios.scenarios[0].dependencies.cyclic, false);
  assert.ok(ballOnly.priorities[0].focus.possibleFactors.length);
  assert.equal(ballOnly.priorities[0].focus.impactFactors.length, 0);
  const circular = shot("1", { ...shots[0].measurements, clubPath: reading(1, "deg", {
    provenance: "derived_by_app", dependsOn: ["swingDirection"],
  }) });
  const linked = decide({ problems: [a], physics: { ...physics, shots: [circular, shots[1]] } });
  out(linked, ["A"]);
  assert.equal(linked.evidence.reverse.observations[0].geometryBounds.status, "DEPENDENT_INPUTS");
  assert.ok(linked.priorities[0].focus.possibleFactors.every(item => item.label === "POSSIBLE_FACTOR"));
  assert.deepEqual(full, decide({ problems: [{ ...a, shotIds: ["2", "1"], ratios: [...a.ratios].reverse() }],
    physics: { ...physics, shots: [...shots].reverse() } }));
});

test("B40–B41 keep counterfactual outputs and incompatible references separate from performance selection", () => {
  const shots = [shot("1", { carry: reading(130, "yd"), clubPath: reading(0, "deg"),
    attackAngle: reading(0, "deg"), faceAngle: reading(2, "deg"),
    dynamicLoft: reading(10, "deg"), clubSpeed: reading(90, "mph") })];
  const scenarios = [{ id: "loft", shotIds: ["1"], model: "dPlane", change: { field: "dynamicLoft", by: 10 } }];
  const physics = { shots, problems: [carryProblem], scenarios };
  const valid = decide({ problems: [a], physics });
  const metrics = valid.evidence.counterfactual.scenarios[0].variants[0].shots[0].branches[0].comparisons[0].metrics;
  assert.ok(metrics.spinLoft.change > 0);
  assert.equal(metrics.carry, undefined);
  assert.equal(metrics.apex, undefined);
  const invalidShots = [shot("1", { ...shots[0].measurements, faceAngle: reading(2, "deg", { faceReference: "center" }) })];
  const invalid = decide({ problems: [a], physics: { ...physics, shots: invalidShots } });
  out(invalid, ["A"]);
  assert.equal(invalid.evidence.counterfactual.scenarios[0].status, "CONFLICTING_FACE_REFERENCE");
  assert.equal(invalid.priorities[0].focus.impactFactors.length, 0);
});
