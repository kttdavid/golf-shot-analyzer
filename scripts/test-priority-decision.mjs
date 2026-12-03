import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { arcGeometry, driverContact, ironLow } from "./fixtures/phase3b-evidence.mjs";

const sandbox = { window: {} };
for (const script of ["physics-dplane", "physics-swing-geometry", "physics-residuals", "physics-reverse-inference",
  "physics-counterfactual", "priority-decision", "priority-csv", "priority-session"]) {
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
    const resolved = evaluateMateriality(rows(repeated(0.8, count)), { minimum: 4 });
    assert.equal(resolved.status, "EVALUATED");
    assert.equal(resolved.evaluable, count);
  }
  assert.equal(evaluateMateriality(rows([0.8, 4]), { minimum: 4 }).status, "INSUFFICIENT_COVERAGE");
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
  const resolved = decide({ ...aligned, problems: [a, { ...height, ratios: rows(major) }] });
  out(resolved, [groupId]);
  assert.equal(Array.from(resolved.priorities[0].shotIds).join(","), "1,2,3");
  assert.equal(resolved.priorities[0].materiality.level, "L3");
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
  assert.equal(unresolved.impactFactors.length, 2);
  assert.ok(unresolved.impactFactors.every(item => item.rank === null));
  assert.equal(unresolved.unrankedFactors.length, 2);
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

const element = () => ({
  classList: { add() {}, remove() {}, toggle() {} },
  style: {}, dataset: {}, setAttribute() {}, addEventListener() {}, querySelectorAll() { return []; },
});
Object.assign(sandbox, {
  document: { getElementById: element, createElement: element, querySelectorAll: () => [], addEventListener() {} },
  localStorage: { getItem() { return null; }, setItem() {} },
});
sandbox.window.addEventListener = () => {};
for (const script of ["shot-model", "phase3a", "phase3b", "app"]) {
  runInNewContext(await readFile(new URL("../public/" + script + ".js", import.meta.url), "utf8"), sandbox);
}
const fromCsv = runInNewContext(`(csv, options) => {
  level = options.level ?? 'mid'; hand = options.hand ?? 'right'; club = null;
  shape = options.shape ?? null; traj = options.height ?? null; mode = shape || traj ? 'specific' : 'normal';
  const imported = window.PriorityCsv.prepareCsv(csv, { parseCsv, prepareShots, csvField });
  knowledge(imported.shots, { outcomesOnly: true });
  const clubs = outcomeInputs(), decision = window.Phase3A.assess(clubs, outcomeSettings());
  const settings = { carryFraction: CONSISTENCY_RULES.carryFraction, landingFraction: ACCURACY_LIMITS.landingFraction,
    intent: { shape, height: { low: 'low', mid: 'medium', high: 'high' }[traj] } };
  const phase3bContexts = clubs.map(({ official, rows }) => ({
    club: official.club, clubClass: cat(official.club), wedge: radCat(official.club) === 'wedge',
    flightLimits: window.Phase3A.V1, lateralEvidence: window.Phase3A.lateralEvidence,
    startBoundary: PATTERN_LIMITS.startDegrees, curveBoundary: PATTERN_LIMITS.spinAxisDegrees,
    landingFraction: ACCURACY_LIMITS.landingFraction, strikeZone: strikeZone(official.club),
    evaluateConsistency, consistency: official.consistency, radiusReference: RADREF[radCat(official.club)], rows,
  }));
  return window.PrioritySession.decideSession({ clubs, decision, settings, handedness: hand, clubCategoryFor: radCat,
    phase3bContexts: options.skipTechnical ? [] : phase3bContexts });
}`, sandbox);
const csv = shots => {
  const keys = [...new Set(shots.flatMap(Object.keys))];
  return [keys.join(","), ...shots.map(shot => keys.map(key => shot[key] ?? "").join(","))].join("\n");
};
const auditShots = Array.from({ length: 10 }, (_, i) => ({
  shot: i + 1, club: "7 Iron", carry: i < 5 ? 180 : 220, offline: i < 5 ? 25 : 0,
  launch_direction: 0, spin_axis: 0, height_ft: 82, club_speed: 80, ball_speed: 115 + i / 10,
}));

test("B44 derives reference ratios and the same-scope yard-excess comparator from the official pipeline", () => {
  const result = fromCsv(csv(auditShots), {});
  out(result, ["7 Iron:carry", "7 Iron:landing"]);
  const [carry, landing] = result.priorities;
  assert.equal(carry.assessment.status, "FAIL");
  assert.equal(landing.assessment.verdict, "fail");
  assert.equal(carry.materiality.level, "L3");
  assert.equal(landing.materiality.level, "L3");
  assert.ok(carry.materiality.ratios.every(row => row.ratio === 2));
  approx(carry.impactProxy.value, 10);
  approx(landing.impactProxy.value, 8);
  assert.equal(result.ranking.comparisons[0].source, "YARD_EXCESS_PROXY");
  assert.ok(result.priorities.every(item => item.impactProxy.unit === "yd"));

  const differentCoverage = fromCsv(csv(auditShots.map((row, i) => ({ ...row, offline: i ? row.offline : "" }))), {});
  out(differentCoverage, []);
  assert.equal(differentCoverage.ranking.unresolved, "UNRESOLVED_COMPARISON");
  const boundary = fromCsv(csv(auditShots.map(row => ({ ...row, carry: 64.073, offline: 3.20365 }))), {});
  assert.ok(boundary.detections.find(row => row.domain === "landingAccuracy").materiality.ratios.every(row => row.ratio === 1));
  assert.equal(boundary.detections.find(row => row.domain === "landingAccuracy").materiality.level, "L0");
});

test("B45 uses each valid denominator, honors exact percent boundaries and preserves upstream coverage", () => {
  for (const [affected, count, expected] of [[0, 20, "NONE"], [1, 3, "ISOLATED"], [2, 10, "OCCASIONAL"],
    [3, 10, "OCCASIONAL"], [3, 9, "RECURRING"], [7, 10, "RECURRING"], [7, 9, "PERSISTENT"], [14, 20, "RECURRING"],
    [15, 20, "PERSISTENT"]]) {
    const result = evaluateMateriality(rows([...repeated(3, affected), ...repeated(0, count - affected)]));
    assert.ok(result.bands.every(band => band === expected), [affected, count, expected].join(","));
  }
  const nine = fromCsv(csv(auditShots.map((row, i) => ({ ...row, carry: i ? row.carry : "" }))), {});
  const carry = nine.detections.find(row => row.domain === "carryConsistency");
  assert.equal(carry.materiality.evaluable, 9);
  assert.equal(carry.assessment.status, "FAIL");
  const sparse = fromCsv(csv(auditShots.map((row, i) => ({ ...row, carry: i < 4 ? row.carry : "", offline: "" }))), {});
  assert.equal(sparse.status, "INSUFFICIENT_EVIDENCE");
  assert.ok(sparse.unresolvedAssessments.some(row => row.id === "7 Iron:carry"));
  const satisfactory = fromCsv(csv(auditShots.map(row => ({ ...row, carry: 200, offline: 0 }))), {});
  assert.equal(satisfactory.status, "SATISFACTORY");
});

test("B46 derives aligned Landing and route evidence from the same shots before ranking", () => {
  const rows = auditShots.map((row, i) => ({ ...row, carry: 200, offline: i < 5 ? -25 : 0,
    launch_direction: i < 5 ? 2 : -2, spin_axis: i < 5 ? -4 : 4 }));
  const result = fromCsv(csv(rows), {});
  const group = result.priorities[0];
  assert.equal(group.memberIds.join(","), "7 Iron:landing,7 Iron:repeatability");
  assert.equal(group.shotIds.length, 10);
  assert.equal(group.materiality.level, "L3");
  assert.equal(group.materiality.excess, null);
  assert.equal(group.impactProxy.metric, "landing");
  assert.equal(group.members[1].materiality.level, null);
  assert.ok(result.unresolvedAssessments.some(item => item.id === "7 Iron:repeatability"));
});

test("B48 exposes tied choices and remaining slots, and distinguishes deduplicated broader benefit", () => {
  const c = problem("C");
  const tied = (a, b) => compare(a, b, 0, { intention: 0, excessComparable: true });
  const decision = decide({ problems: [a, b, c], comparisons: [compare("A", "B", 1), compare("A", "C", 1), tied("B", "C")] });
  out(decision, ["A"]);
  assert.equal(decision.remainingSelectionSlots, 1);
  assert.equal(Array.from(decision.tiedCandidates, item => item.id).join(","), "B,C");
  const broader = decide({ problems: [{ ...a, benefits: ["linked", "second", "linked"] }, { ...b, benefits: ["linked"] }],
    comparisons: [tied("A", "B")] });
  out(broader, ["A", "B"]);
  assert.equal(broader.ranking.comparisons[0].criterion, "BROADER_SUPPORTED_BENEFIT");
  const duplicateEvidence = decide({ problems: [{ ...a, benefits: ["linked", "linked"] }, { ...b, benefits: ["linked"] }],
    comparisons: [tied("A", "B")] });
  assert.ok(duplicateEvidence.priorities.every(item => item.rank === null));
});

test("B49 preserves categorical mismatch, formal findings and independently observed magnitudes", () => {
  const draw = fromCsv(csv(auditShots.map((row, i) => ({ ...row, carry: 150, offline: 0, spin_axis: i < 6 ? -3 : 0 }))), { shape: "Draw" });
  const shape = draw.unresolvedAssessments.find(item => item.domain === "shotIntentionMismatch");
  assert.equal(shape.assessment.matched, 6);
  assert.equal(shape.assessment.status, "mismatch");
  assert.equal(shape.materiality.status, "UNRESOLVED_REFERENCE");
  assert.equal(shape.deviations.length, 4);
  out(draw, []);
  const height = fromCsv(csv(auditShots.map(row => ({ ...row, carry: 150, offline: 0, height_ft: 74.9 }))), { height: "mid" });
  assert.ok(height.formalFindings.some(finding => finding.type === P && finding.dimension === "height"));
  const heightIssue = height.unresolvedAssessments.find(item => item.domain === "trajectoryHeight");
  approx(heightIssue.deviations[0].adverseDeviation, 0.1);
  assert.equal(heightIssue.materiality.level, null);
  out(height, []);
});

test("B47 derives two unranked impact factors from real Phase 3B associations without an invented intervention", () => {
  // Keep the existing paired delivery changes, with two severe Carry misses
  // under the official mean-band ratio instead of only one.
  const result = fromCsv(csv(driverContact(true).rows.map((row, i) => i === 9 ? { ...row, carry: 215 } : row)), { level: "low" });
  const carry = result.priorities.find(item => item.domain === "carryConsistency");
  assert.deepEqual(Array.from(carry.focus.impactFactors, item => item.id).sort(), ["centeredness", "clubSpeed"]);
  assert.ok(carry.focus.impactFactors.every(item => item.rank === null && item.label === "CONTRIBUTING_FACTOR"));
  assert.equal(carry.focus.unrankedFactors.length, 2);
  assert.equal(result.interventionReferences.length, 0);
  const height = fromCsv(csv(ironLow("E3")), { height: "mid" });
  assert.ok(height.technicalAssessments["7 Iron:height"].geometry.some(clue => clue.field === "low_point"));
});

test("B47 uses the observed matched peer for a bounded counterfactual and preserves the unresolved Height goal", () => {
  const rows = ironLow("E3").map((row, i) => ({
    ...row, ...arcGeometry(-3.4, 0.1), carry: 158 + i * 0.4, dynamic_loft_deg: i < 8 ? 16 : 24.8,
    launch_angle_deg: i < 8 ? 12 : 18.7, height_ft: i < 8 ? 58 + i % 3 : 89 + i % 2,
  }));
  const result = fromCsv(csv(rows), { height: "mid" });
  const reference = result.interventionReferences[0];
  assert.equal(reference.change.field, "dynamicLoft");
  assert.equal(reference.change.to, 24.8);
  assert.ok(["9", "10"].includes(reference.referenceId.split("|")[0]));
  const model = result.evidence.counterfactual.scenarios.find(item => item.id === reference.id);
  const outputs = model.variants[0].shots[0].branches[0].hypothetical.solutions[0].values;
  assert.ok(Number.isFinite(outputs.spinLoft));
  assert.equal(outputs.apex, undefined);
  assert.equal(outputs.carry, undefined);
  assert.ok(result.unresolvedAssessments.some(item => item.domain === "trajectoryHeight"));
});

const projectionConvention = "target_forward_projection_positive_after_impact";
const phaseConvention = "from_low_point_negative_before_positive_after_within_90_degrees";

test("CSV adapter preserves complete geometry, physical left-handed readings, units and provenance", () => {
  const arc = arcGeometry(-4, 1);
  const phase = Math.asin(Math.sin(-4 * Math.PI / 180) / Math.sin(Math.PI / 3)) * 180 / Math.PI;
  const complete = auditShots.map(row => ({
    ...row, ...arc, handedness: "left", face_angle: 2, dynamic_loft: 15, face_reference: "local",
    face_to_path: 1, face_to_path_source: "calculated_by_device",
    spin_axis: 3, spin_axis_source: "calculated_by_device", spin_axis_convention: "dplane_tilt",
    spin_loft: 20, spin_loft_convention: "angle_between_delivery_vectors", spin_loft_provenance: "measured",
    spin_loft_independent_of_inputs: "true", d_plane_tilt: 4, d_plane_tilt_convention: "dplane_tilt",
    d_plane_tilt_provenance: "calculated_by_device", d_plane_tilt_depends_on: "club_path;face_angle",
    smash_factor: 1.45, smash_factor_source: "calculated_by_device", impact_offset_mm: 2, impact_height_mm: -3,
    low_point_distance_convention: projectionConvention, phase, phase_convention: phaseConvention,
  }));
  const result = fromCsv(csv(complete), { hand: "left", skipTechnical: true });
  const input = result.physicsInputs.find(shot => shot.id.startsWith("1|"));
  const observation = result.evidence.reverse.observations.find(shot => shot.shotId === input.id);
  assert.equal(input.handedness, "left");
  assert.equal(input.clubCategory, "mid");
  assert.equal(input.clubFamily, "iron");
  assert.equal(input.faceReference, "local");
  const r = observation.readings;
  assert.equal(r.clubPath.value, 1);
  assert.equal(r.offline.value, 25);
  assert.equal(r.faceToPath.value, 1);
  assert.equal(r.faceToPath.reported.provenance, "calculated_by_device");
  assert.equal(r.spinLoft.reported.provenance, "measured");
  assert.equal(r.spinLoft.independentOfInputs, true);
  assert.equal(r.dPlaneTilt.dependencies.fields.includes("clubPath"), true);
  assert.equal(r.dPlaneTilt.reported.value, 4);
  assert.equal(r.smashFactor.value, 1.45);
  assert.equal(r.strikeHeight.value, -3);
  assert.equal(r.swingRadius.reported.unit, "in");
  assert.equal(r.lowPointDistance.value, arc.low_point_distance_in);
  approx(r.phase.value, phase);
  assert.equal(observation.residuals.spinAxis.independentEvidenceEligible, false);
  assert.equal(observation.residuals.clubPath.status, "COMPARABLE");
  assert.equal(observation.residuals.lowPointDistance.status, "COMPARABLE");
});

test("CSV adapter preserves unknown conventions as reported and never invents missing geometry", () => {
  const sparse = auditShots.map(row => ({ ...row, club: "Driver", attack_angle_deg: 2, club_path_deg: 1,
    face_angle_deg: 1, dynamic_loft_deg: 12, spin_axis: 2, low_point_distance_cm: "5A", phase: 4 }));
  const result = fromCsv(csv(sparse), { skipTechnical: true });
  const first = result.evidence.reverse.observations.find(row => row.shotId.startsWith("1|"));
  const readings = first.readings;
  assert.equal(first.assumptions.clubFamily, "wood");
  assert.equal(first.approvedReferences.category, "drv");
  assert.equal(first.geometryBounds.status, "FEASIBLE");
  assert.equal(readings.swingPlane, undefined);
  assert.equal(readings.swingDirection, undefined);
  assert.equal(readings.lowPointDistance.reported.unit, "cm");
  assert.equal(readings.lowPointDistance.reported.value, 5);
  assert.equal(readings.lowPointDistance.value, null);
  assert.equal(readings.lowPointDistance.reported.quality, "UNVERIFIED_CONVENTION");
  assert.equal(first.residuals.lowPointDistance.independentEvidenceEligible, false);
  assert.equal(readings.spinAxis.reported.provenance, "unknown");
  assert.equal(readings.spinAxis.value, null);
  assert.equal(readings.phase.value, null);
  assert.equal(readings.spinLoft.reported.provenance, "derived_by_app");
  assert.equal(readings.spinLoft.reported.convention, "vertical_loft_minus_attack");
  assert.equal(readings.faceToPath.reported.provenance, "derived_by_app");
  assert.equal(readings.smashFactor.reported.provenance, "derived_by_app");
  const wedge = fromCsv(csv(sparse.map(row => ({ ...row, club: "PW" }))), { skipTechnical: true });
  assert.equal(wedge.physicsInputs[0].clubCategory, "wedge");
  assert.equal(wedge.physicsInputs[0].clubFamily, "wedge");
});

test("CSV to focus uses independent V2-A relevance and competing constrained geometry without Phase 3B attribution", () => {
  const input = auditShots.map((row, i) => ({
    ...row, ball_speed: i < 5 ? 100 + i / 10 : 120 + i / 10, club_speed: i < 5 ? 74 : 88,
    attack_angle_deg: -4, club_path_deg: 1, swing_plane_deg: 60,
    carry_source: "measured", carry_independent_of_inputs: "true",
    ball_speed_provenance: "measured", ball_speed_independent_of_inputs: "true",
    club_speed_provenance: "measured", club_speed_independent_of_inputs: "true",
  }));
  const result = fromCsv(csv(input), { skipTechnical: true });
  const carry = result.priorities.find(priority => priority.domain === "carryConsistency");
  assert.deepEqual(Object.keys(result.technicalAssessments), []);
  const speed = carry.focus.evidenceLedPossibleFactors.find(item => item.id === "clubSpeed");
  assert.equal(speed.label, "POSSIBLE_FACTOR");
  assert.equal(speed.physics.dataSupported, true);
  assert.ok(speed.physics.observations.some(item => item.status === "DATA_SUPPORTED_RELEVANCE" && item.referenceId));
  assert.equal(carry.focus.primaryFactor, null);
  assert.equal(carry.focus.contributingFactors.length, 0);
  assert.equal(carry.focus.impactFactors.length, 0);
  assert.ok(carry.focus.possibleFactors.some(item => item.id === "centeredness"));
  assert.ok(carry.focus.launchEvidence.find(item => item.id === "ballSpeed").dataSupported);
  const direction = carry.focus.geometryFactors.find(item => item.id === "swingDirection");
  assert.ok(direction.physics.conditional.some(item => item.method === "inferSwingDirection" && item.alternatives.length === 1));
  assert.equal(result.evidence.reverse.observations[0].readings.swingDirection, undefined);
});

test("CSV to focus retains competing inverse branches when Phase 3B cannot support an association", () => {
  const spinLoft = Math.acos(Math.cos(10 * Math.PI / 180) * Math.cos(2 * Math.PI / 180)) * 180 / Math.PI;
  const input = auditShots.map((row, i) => {
    const { club_speed, ...withoutClubSpeed } = row;
    return { ...withoutClubSpeed, ball_speed: i < 5 ? 100 + i / 10 : 120 + i / 10,
      attack_angle_deg: 0, club_path_deg: 0, dynamic_loft_deg: 10, face_reference: "local",
      spin_loft: spinLoft, spin_loft_provenance: "measured", spin_loft_independent_of_inputs: "true",
      spin_loft_convention: "angle_between_delivery_vectors",
      carry_source: "measured", carry_independent_of_inputs: "true",
      ball_speed_provenance: "measured", ball_speed_independent_of_inputs: "true",
    };
  });
  const result = fromCsv(csv(input), {});
  assert.equal(result.technicalAssessments["7 Iron:carry"].supported.length, 0);
  const carry = result.priorities.find(priority => priority.domain === "carryConsistency");
  const face = carry.focus.evidenceLedPossibleFactors.find(item => item.id === "faceAngle");
  const alternative = face.physics.conditional.find(item => item.method === "inverse3DSpinLoft");
  assert.equal(face.label, "POSSIBLE_FACTOR");
  assert.equal(alternative.status, "MULTIPLE_SOLUTIONS");
  approx(alternative.alternatives[0].value, -2);
  approx(alternative.alternatives[1].value, 2);
  assert.equal(carry.focus.primaryFactor, null);
  assert.equal(carry.focus.contributingFactors.length, 0);
  assert.equal(result.evidence.reverse.observations[0].readings.faceAngle, undefined);
});

test("A V2-A direct comparison can contribute without Phase 3B and an unsupported possibility remains separate", () => {
  const shots = [shot("1", { clubSpeed: reading(90, "mph"), ballSpeed: reading(119, "mph") }),
    shot("2", { clubSpeed: reading(95, "mph"), ballSpeed: reading(132, "mph") })];
  const result = decide({ problems: [{ ...a, domain: "distanceEfficiency" }],
    physics: { shots, problems: [{ ...carryProblem, metric: "ballSpeed" }],
      comparisons: [{ shotId: "1", referenceId: "2", comparable: true }] } });
  const focus = result.priorities[0].focus;
  assert.equal(focus.primaryFactor, null);
  assert.equal(focus.contributingFactors[0].id, "clubSpeed");
  assert.equal(focus.impactFactors[0].label, "CONTRIBUTING_FACTOR");
  assert.ok(focus.possibleFactors.some(item => item.id === "centeredness"));
});

test("Conflicting duplicate CSV provenance is retained without lending independent support", () => {
  const first = { ...auditShots[0], shot: 100, spin_axis: 7, spin_axis_provenance: "measured",
    spin_axis_independent_of_inputs: "yes", spin_axis_convention: "dplane_tilt" };
  const duplicate = { ...first, shot: 101, spin_axis_provenance: "calculated_by_device" };
  const result = fromCsv(csv([...auditShots, first, duplicate]), { skipTechnical: true });
  const input = result.physicsInputs.find(shot => shot.id.startsWith("100|")).measurements.spinAxis;
  assert.equal(input.quality, "CONFLICTING_DUPLICATE_METADATA");
  assert.equal(input.independentOfInputs, false);
  assert.equal(input.alternatives.length, 2);
  assert.equal(result.physicsInputs.some(shot => shot.id.startsWith("101|")), false);
});
