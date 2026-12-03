import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { arcGeometry, driverContact } from "./fixtures/phase3b-evidence.mjs";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const sources = await Promise.all([...html.matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map(async ([, file]) => [file, await readFile(new URL("../public/" + file, import.meta.url), "utf8")]));

function element() {
  const classes = new Set();
  return {
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
      toggle(name, on = !classes.has(name)) { on ? classes.add(name) : classes.delete(name); },
    },
    style: {}, dataset: {}, value: "",
    innerHTML: "", textContent: "",
    setAttribute() {}, addEventListener() {}, appendChild() {}, closest() { return null; },
    querySelectorAll() { return []; },
  };
}

function browser(settings = {}) {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { ...element(), parentElement: element() });
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    createElement() {
      const node = element();
      Object.defineProperty(node, "innerHTML", { get() {
        return String(node.textContent).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
      } });
      return node;
    },
    createTreeWalker() { return { nextNode: () => false }; },
    addEventListener() {},
  };
  const context = vm.createContext({
    console, document, scrollTo() {}, addEventListener() {},
    localStorage: { getItem() { return null; }, setItem() {} },
    NodeFilter: { SHOW_TEXT: 4 },
    setTimeout(fn) { fn(); return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
    settings,
  });
  context.window = context;
  for (const [filename, source] of sources) vm.runInContext(source, context, { filename });
  vm.runInContext(`level = settings.level ?? 'mid'; hand = settings.hand ?? 'right';
    club = settings.club ?? null; mode = settings.mode ?? 'normal';
    shape = settings.shape ?? null; traj = settings.traj ?? null;`, context);
  return { context, document, analyze(csv) {
    context.csv = csv;
    return JSON.parse(vm.runInContext("JSON.stringify(window.GolfAnalysis.analyzeCsv(csv))", context));
  } };
}

const toCsv = shots => {
  const headers = [...new Set(shots.flatMap(Object.keys))];
  return [headers.join(","), ...shots.map(shot => headers.map(header => shot[header] ?? "").join(","))].join("\n");
};
const session = (count = 10, club = "7 Iron") => Array.from({ length: count }, (_, index) => ({
  shot: index + 1, club, carry: index < 5 ? 180 : 220, offline: index < 5 ? 25 : 0,
  launch_direction_deg: 0, spin_axis: 0, height_ft: 82, club_speed_mph: 80, ball_speed_mph: 115 + index / 10,
}));
const satisfactory = (count, club) => session(count, club).map(row => ({ ...row, carry: 200, offline: 0 }));

test("application CSV entry uses official checks, V2-B ranking and V2-A measurement provenance", () => {
  const app = browser();
  const arc = arcGeometry(-4, 1);
  const phase = Math.asin(Math.sin(-4 * Math.PI / 180) / Math.sin(Math.PI / 3)) * 180 / Math.PI;
  const rows = session().map(row => ({
    ...row, ...arc, face_angle_deg: 2, face_reference: "local", dynamic_loft_deg: 16,
    carry_source: "measured", spin_axis_source: "calculated_by_device", spin_axis_convention: "dplane_tilt",
    low_point_distance_convention: "target_forward_projection_positive_after_impact",
    phase, phase_convention: "from_low_point_negative_before_positive_after_within_90_degrees",
  }));
  const input = toCsv([...rows, { ...rows[0], shot: 11 }]);
  const model = app.analyze(input);
  assert.deepEqual(app.analyze(input), model);
  const originalOfficial = JSON.parse(vm.runInContext(`
    knowledge(prepareShots(parseCsv(csv)).shots, { outcomesOnly: true });
    JSON.stringify(CALC);
  `, app.context));
  const integratedOfficial = JSON.parse(JSON.stringify(model.audit.clubs.map(club => club.official),
    (key, value) => ["analysisId", "v2Csv"].includes(key) ? undefined : value));
  assert.deepEqual(integratedOfficial, originalOfficial);
  assert.equal(model.version, "2-C.1");
  assert.equal(model.decisionAuthority, "V2-B");
  assert.equal(model.shotCount, 10);
  assert.equal(model.duplicates, 1);
  assert.equal(app.context.window.Phase3A.evaluate, undefined);
  assert.equal(model.audit.assessed.priorities, undefined);
  const official = model.audit.assessed.clubs[0].assessments;
  assert.equal(official.consistency.carry.status, "FAIL");
  assert.equal(official.consistency.carry.mean, 200);
  assert.equal(official.consistency.carry.tolerance, 10);
  assert.equal(official.landingAccuracy.onTarget, 5);
  assert.equal(official.consistency.apex.status, "PASS");
  assert.deepEqual(model.priorities.map(item => item.id), ["7 Iron:carry", "7 Iron:landing"]);
  assert.deepEqual(model.cards.map(item => item.id), model.priorities.map(item => item.id));
  assert.deepEqual(model.priorities.map(item => item.rank), [1, 2]);
  assert.equal(model.audit.decision.ranking.comparisons[0].source, "YARD_EXCESS_PROXY");
  assert.match(model.clubs[0].strengths[0].en, /Flight height/);
  assert.match(model.clubs[0].strengths[0].zh, /彈道高度/);
  const first = model.audit.decision.physicsInputs[0];
  const observed = model.audit.decision.evidence.reverse.observations.find(shot => shot.shotId === first.id);
  assert.equal(first.clubCategory, "mid");
  assert.equal(first.clubFamily, "iron");
  assert.equal(first.faceReference, "local");
  assert.equal(observed.readings.swingRadius.reported.unit, "in");
  assert.equal(observed.readings.lowPointDistance.value, arc.low_point_distance_in);
  assert.equal(observed.residuals.lowPointDistance.status, "COMPARABLE");
  assert.equal(observed.residuals.spinAxis.independentEvidenceEligible, false);
});

test("real upload and Analyze button render the unified report in the existing sections", async () => {
  const { context, document } = browser({ club: "Driver" });
  context.testFile = { name: "test.csv", type: "text/csv", text: async () => toCsv(session()) };
  await vm.runInContext(`(async () => {
    $('file').onchange({ target: { files: [testFile] } });
    await uploadQueue;
    await $('go').onclick();
  })()`, context);
  const get = id => document.getElementById(id);
  assert.ok(get("err").classList.contains("hide"), get("err").textContent);
  assert.equal(get("p2").classList.contains("hide"), false);
  assert.match(get("session-context").textContent, /Driver · 10 shots/);
  assert.match(get("sum").innerHTML, /5 of 10 measured shots landed on target/);
  assert.match(get("weak").innerHTML, /Make carry distance more repeatable/);
  assert.match(get("weak").innerHTML, /提高飛行距離的穩定度/);
  assert.match(get("recap").innerHTML, /Reduce right-side landing misses/);
  assert.match(get("cons").innerHTML, /Carry distance/);
  assert.match(get("disp").innerHTML, /<svg/);
  assert.match(get("flight").innerHTML, /<svg/);
  assert.match(get("measurement-cards").innerHTML, /Club speed/);
  assert.match(get("gl-list").innerHTML, /carry/i);
});

test("missing data remains missing and does not suppress a material carry priority", () => {
  const rows = session(11, "PW").map(({ shot, club, carry, ball_speed_mph, club_speed_mph }) => ({
    shot, club, carry: shot === 11 ? "" : carry, ball_speed_mph, club_speed_mph,
    dynamic_loft_deg: 27, attack_angle_deg: -4, club_path_deg: 1,
  }));
  const model = browser().analyze(toCsv(rows));
  const decision = model.audit.decision;
  assert.equal(model.shotCount, 11);
  assert.equal(decision.detections.find(item => item.domain === "carryConsistency").materiality.evaluable, 10);
  assert.ok(model.unresolvedAssessments.some(item => item.domain === "landingAccuracy"));
  assert.equal(model.priorities.length, 1);
  assert.equal(model.priorities[0].primaryFactor, null);
  assert.ok(model.priorities[0].possibleFactors.length > 0);
  assert.equal(decision.physicsInputs[0].clubCategory, "wedge");
  const observed = decision.evidence.reverse.observations[0];
  assert.equal(observed.readings.swingDirection, undefined);
  assert.equal(observed.geometryBounds.status, "FEASIBLE");
});

test("isolated attribution and unranked contributing factors retain the V2-B classification", () => {
  const app = browser({ level: "low" });
  const run = slower => app.analyze(toCsv(driverContact(slower).rows
    .map((row, i) => i === 9 ? { ...row, carry: 215 } : row)));
  const isolated = run(false);
  const priority = isolated.priorities.find(item => item.id === "Driver:carry");
  assert.equal(priority.primaryFactor.id, "centeredness");
  assert.equal(priority.primaryFactor.label, "PRIMARY_FACTOR");
  assert.ok(isolated.cards.find(item => item.id === priority.id).player.recommendations.some(item =>
    item.direction.en === "Improve strike location consistency"));

  const competing = run(true);
  const carry = competing.priorities.find(item => item.id === "Driver:carry");
  assert.equal(carry.primaryFactor, null);
  assert.deepEqual(carry.selectedFactors.map(item => item.id).sort(), ["centeredness", "clubSpeed"]);
  assert.ok(carry.selectedFactors.every(item => item.rank === null && item.label === "CONTRIBUTING_FACTOR"));
  assert.ok(carry.contributingFactors.every(item => item.evidence.sources.includes("PHASE_3B")));
  const card = competing.cards.find(item => item.id === carry.id);
  assert.equal(card.impact.en, "Primary Impact Factor: Not Determined");
  assert.equal(card.impact.zh, "主要影響因素：尚未確定");
  assert.equal(card.player.caveat, null);
});

test("both handednesses keep physical signs, display the actual miss side and retain the same ranking", () => {
  const rows = session(9, "Hybrid").map(row => ({
    ...row, club_path_deg: 1, attack_angle_deg: -4, face_angle_deg: 2, dynamic_loft_deg: 16,
  }));
  const right = browser().analyze(toCsv(rows));
  const left = browser({ hand: "left" }).analyze(toCsv(rows.map(row => ({
    ...row, offline: -row.offline, club_path_deg: -row.club_path_deg, face_angle_deg: -row.face_angle_deg,
  }))));
  assert.equal(right.audit.decision.physicsInputs[0].clubCategory, "hyb");
  assert.equal(left.audit.decision.evidence.reverse.observations[0].readings.clubPath.value, -1);
  assert.equal(right.audit.decision.evidence.reverse.observations[0].readings.clubPath.value, 1);
  assert.deepEqual(left.priorities.map(({ id, rank, level }) => [id, rank, level]),
    right.priorities.map(({ id, rank, level }) => [id, rank, level]));
  assert.match(left.priorities.find(item => item.id.endsWith(":landing")).title.en, /left-side/);
  assert.match(right.priorities.find(item => item.id.endsWith(":landing")).title.en, /right-side/);
});

test("explicit Draw retains a formal categorical mismatch without inventing materiality", () => {
  const rows = satisfactory(10, "7 Iron").map(row => ({ ...row, spin_axis: 6, launch_direction_deg: -1 }));
  const model = browser({ mode: "specific", shape: "Draw" }).analyze(toCsv(rows));
  const club = model.audit.assessed.clubs[0];
  assert.equal(club.assessments.goalMatch.status, "mismatch");
  assert.ok(club.findings.some(item => item.type === "PATTERN_PROBLEM" && item.dimension === "shape"));
  assert.equal(model.priorities.length, 0);
  assert.equal(model.status, "UNRESOLVED");
  assert.ok(model.unresolvedAssessments.some(item => item.domain === "shotIntentionMismatch"));
  assert.match(model.clubs[0].shapeGoal.en, /Draw goal not met/);
  assert.match(model.clubs[0].shapeGoal.zh, /目標未達成/);
  assert.match(model.selectionMessage.en, /more evidence/);
});

test("duplicate source shot numbers across clubs remain distinct and incomparable decisions stay unresolved", () => {
  const rows = [...session(10, "7 Iron"), ...session(10, "Driver")];
  const model = browser().analyze(toCsv(rows));
  assert.equal(model.shotCount, 20);
  assert.deepEqual(model.clubs.map(item => item.club).sort(), ["7 Iron", "Driver"]);
  assert.equal(new Set(model.audit.decision.physicsInputs.map(item => item.id)).size, 20);
  assert.equal(model.audit.decision.ranking.unresolved, "UNRESOLVED_COMPARISON");
  assert.equal(model.priorities.length, 0);
  assert.equal(model.remainingSelectionSlots, 2);
});

test("a single miss can remain monitoring while insufficiency and satisfactory performance stay distinct", () => {
  const app = browser();
  const satisfactoryRows = satisfactory(10, "Driver");
  const passed = app.analyze(toCsv(satisfactoryRows));
  assert.equal(passed.status, "SATISFACTORY");
  assert.equal(passed.priorities.length, 0);
  const monitored = app.analyze(toCsv(satisfactoryRows.map((row, index) => ({ ...row, carry: index ? 200 : 150 }))));
  assert.equal(monitored.audit.assessed.clubs[0].assessments.consistency.carry.status, "FAIL");
  assert.equal(monitored.status, "MONITORING");
  assert.equal(monitored.priorities.length, 0);
  assert.ok(monitored.monitoring.some(item => item.domain === "carryConsistency"));
  const sparse = app.analyze(toCsv(satisfactoryRows.map(row => ({
    shot: row.shot, club: row.club, carry: row.carry, club_speed_mph: row.club_speed_mph, ball_speed_mph: row.ball_speed_mph,
  }))));
  assert.equal(sparse.status, "INSUFFICIENT_EVIDENCE");
  assert.match(sparse.selectionMessage.en, /More usable measurements/);
  assert.equal(sparse.priorities.length, 0);
});
