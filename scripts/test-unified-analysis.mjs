import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { arcGeometry, driverContact, ironLow } from "./fixtures/phase3b-evidence.mjs";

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

test("V2-C.2 fixed section order and default disclosures", () => {
  assert.deepEqual([...html.matchAll(/data-report-section="([^"]+)"/g)].map(match => match[1]),
    ["summary", "strengths", "priorities", "breakdown", "technical", "measurements", "confidence", "recap", "glossary"]);
  assert.match(html, /<details id="other-measurements" class="card report-disclosure"/);
  assert.match(html, /id="limits"[^>]*>\s*<details class="card report-disclosure"/);
  assert.match(html, /<details id="glossary" class="card report-disclosure gl"/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="sh-t"/);
});

test("height uses covered existing classes independently of the official total range", () => {
  const app = browser();
  const withHeights = heights => app.analyze(toCsv(satisfactory(10, "7 Iron").map((row, index) => ({
    ...row, height_ft: heights[index % heights.length],
  })))).clubs[0].charts.height;
  for (const [values, label] of [[[58, 65], "Low"], [[79, 80], "Mid"], [[104, 108], "High"]]) {
    const result = withHeights(values);
    assert.equal(result.label.en, label);
    assert.equal(result.result.method, "TOTAL_RANGE");
    assert.equal(result.result.status, "PASS");
  }
  const broadMid = withHeights([75, 100]);
  assert.equal(broadMid.label.en, "Mid");
  assert.equal(broadMid.result.status, "FAIL");
  assert.equal(broadMid.result.observedRange, 25);
  const adjacent = withHeights([69, 80]);
  assert.equal(adjacent.label, null);
  assert.equal(adjacent.result.status, "PASS");
  const extreme = withHeights([42, 125]);
  assert.equal(extreme.label, null);
  assert.equal(extreme.result.status, "FAIL");
  assert.equal(withHeights([80, "", "", "", ""]).result.status, "INSUFFICIENT_DATA");
});

test("measurement tiles preserve physical order and independent average and consistency states", async () => {
  const { context, document } = browser({ club: "Driver" });
  context.csv = toCsv(session(10, "Driver").map((row, i) => ({
    ...row, impact_offset_mm: -10 + i / 10, impact_height_mm: 4,
    club_speed_mph: 100 + i / 10, face_angle_deg: i % 2 ? 4 : -4,
    club_path_deg: i % 2 ? 12 : -12,
  })));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  const markup = document.getElementById("measurement-cards").innerHTML;
  const tiles = [...markup.matchAll(/<article class="measure-tile" data-overall="([^"]+)">[\s\S]*?<h5>([^<]+)<\/h5>([\s\S]*?)<\/article>/g)];
  assert.deepEqual(tiles.map(item => item[2]), ["Horizontal strike spot", "Vertical strike spot", "Club speed",
    "Face angle", "Club path", "Face to path", "Dynamic loft", "Attack angle", "Spin loft"]);
  assert.deepEqual(tiles.slice(0, 5).map(item => item[1]), ["attention", "good", "good", "fair", "attention"]);
  assert.match(tiles[0][3], /Too far toward the heel[\s\S]*measure-good">Consistency rating: Excellent/);
  assert.match(tiles[2][3], /Average target depends on the player and club/);
  assert.equal(tiles[6][1], "neutral");
});

test("poor ball-flight results can still support a specific technical or individual-shot strength", () => {
  const app = browser();
  const model = app.analyze(toCsv(session(10, "Driver").map((row, i) => ({
    ...row, offline: i === 9 ? 1 : 27, height_ft: i % 2 ? 120 : 40,
    club_speed_mph: 100 + i / 10, ball_speed_mph: 122 + i,
  }))));
  const group = model.clubs[0];
  assert.equal(group.charts.landing.accuracy.onTarget, 1);
  assert.equal(group.charts.landing.accuracy.verdict, "fail");
  assert.ok(group.strengthHighlights.some(item => item.title.en === "Club speed was repeatable"));
  assert.ok(group.strengthHighlights.some(item => item.title.en === "Shot 10 found the target area"));
  assert.ok(group.strengthHighlights.every(item => item.title.zh && item.evidence.zh));
});

test("B48 tie choices project the same technical and recap objectives without changing the engine decision", () => {
  const { context, document, analyze } = browser();
  const clubs = ["Driver", "7 Iron", "5 Hybrid"];
  const comparisons = clubs.flatMap((club, index) => clubs.slice(index + 1).map(other => ({
    a: club + ":carry", b: other + ":carry", impact: 0, intention: 0, severityFrequency: 0,
  })));
  context.comparisons = comparisons;
  vm.runInContext(`{
    const decide = window.PrioritySession.decideSession;
    window.PrioritySession = { decideSession: input => decide({ ...input, comparisons }) };
  }`, context);
  const rows = name => session(10, name).map(row => ({ ...row, offline: 0 }));
  const input = toCsv(clubs.flatMap(rows));
  const tied = analyze(input);
  assert.equal(tied.rankingIssue, "TIE_AT_SELECTION_BOUNDARY");
  assert.equal(tied.priorities.length, 0);
  assert.equal(tied.tieOptions.length, 3);
  assert.deepEqual(tied.tieOptions.map(item => item.id), tied.tiedCandidates.map(item => item.id));
  context.selectionModel = tied;
  context.choiceIds = tied.tieOptions.slice(0,2).map(item => item.id);
  const project = ids => {
    context.choiceIds = ids;
    return JSON.parse(vm.runInContext("JSON.stringify(window.PlayerReport.applyChoices(selectionModel, choiceIds))", context));
  };
  const selection = project(context.choiceIds);
  assert.equal(selection.availableSlots, 0);
  assert.ok(selection.priorities.every(item => item.rank === null && item.source === "user-choice"));
  assert.deepEqual(selection.priorities.map(item => item.id), context.choiceIds);
  assert.deepEqual(project(tied.tieOptions.map(item => item.id)).priorities, []);
  assert.deepEqual(project(["unrecognized:carry"]).priorities, []);

  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  const chooser = document.getElementById("tie-choices");
  chooser.querySelectorAll = selector => selector === "input:checked" ? selection.userChoiceIds.map(value => ({value})) : [];
  chooser.onchange();
  for (const id of ["weak","bridge","recap"]) {
    const rendered = document.getElementById(id).innerHTML;
    assert.deepEqual([...rendered.matchAll(/data-priority-id="([^"]+)"/g)].map(match => match[1]), selection.userChoiceIds);
  }
  assert.deepEqual(tied.audit.decision.priorities, []);
  const equal = analyze(toCsv(clubs.slice(0,2).flatMap(rows)));
  assert.equal(equal.tieOptions.length, 0);
  assert.equal(equal.priorities.length, 2);
  assert.ok(equal.priorities.every(item => item.rank === null));
});

test("landing technical presentation includes a related official Offline failure without changing classification", () => {
  const rows = session(10, "Driver").map((row, i) => ({
    ...row, carry: 200, offline: i < 8 ? 28 : 0,
  }));
  const model = browser().analyze(toCsv(rows));
  const landing = model.priorities.find(item => item.id.endsWith(":landing"));
  assert.deepEqual(landing.formalTypes, ["PATTERN_PROBLEM"]);
  assert.deepEqual(landing.technicalTypes, ["PATTERN_PROBLEM", "CONSISTENCY_PROBLEM"]);
  assert.equal(model.audit.assessed.clubs[0].assessments.consistency.offline.status, "FAIL");
  assert.deepEqual(model.audit.decision.priorities[0].formalTypes, ["PATTERN_PROBLEM"]);
});

test("landing overview and recap distinguish session accuracy from the per-shot corridor", () => {
  const { context, document, analyze } = browser();
  const rows = session(10, "Driver").map(row => ({ ...row, carry: 200 }));
  const model = analyze(toCsv(rows));
  const landing = model.priorities.find(item => item.id === "Driver:landing");
  assert.equal(landing.outcomes[0].values.current.en, "50% (5 of 10 shots on target)");
  assert.equal(landing.outcomes[0].values.goal.en, "≥70%");
  assert.equal(landing.outcomes[0].values.goal.zh, "≥70%");
  assert.match(landing.outcomes[0].values.note.en, /Below the landing accuracy standard/);
  assert.match(landing.outcomes[0].values.method.en, /within ±5% of its own carry distance/);
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  for (const id of ["weak", "recap"]) {
    const markup = document.getElementById(id).innerHTML;
    assert.match(markup, /Current performance[\s\S]*50% \(5 of 10 shots on target\)[\s\S]*Your goal[\s\S]*≥70%/);
    assert.match(markup, /50%（10 球中 5 球落在目標區）/);
    assert.match(markup, /<\/dl>[\s\S]*±5%/);
  }
  const boundary = analyze(toCsv(rows.map((row, index) => ({ ...row, offline: index < 3 ? 35 : 0 }))));
  assert.equal(boundary.audit.clubs[0].official.accuracy.verdict, "pass");
  const boundaryValues = boundary.priorities.find(item => item.id === "Driver:landing").outcomes[0].values;
  assert.match(boundaryValues.current.en, /^70% \(7 of 10/);
  assert.match(boundaryValues.note.en, /^Meets/);
});

test("technical cards use factor-specific readings and retain uncertainty about co-changing factors", () => {
  const { context, document, analyze } = browser({ level: "low" });
  const rows = driverContact(true).rows.map((row, index) => index === 9 ? { ...row, carry: 215 } : row);
  const model = analyze(toCsv(rows));
  const carry = model.priorities.find(item => item.id === "Driver:carry");
  assert.equal(carry.primaryFactor, null);
  assert.ok(carry.chosen.some(factor => factor.id === "clubSpeed"
    && factor.readings.some(reading => reading.spreadRelevant && !reading.positionRelevant)));
  assert.ok(carry.factorUncertainty.en.includes("each contributed") || carry.factorUncertainty.en.includes("relative effects"));
  // An imported formal label for the outcome must not hide a specific factor's measured consistency.
  context.report = model;
  vm.runInContext("report.priorities[0].technicalTypes = ['PATTERN_PROBLEM']; drawAnalysis(report)", context);
  const technical = document.getElementById("bridge").innerHTML;
  assert.match(technical, /Primary Impact Factor: Not Determined/);
  assert.match(technical, /Contributing/);
  assert.match(technical, /Club speed[\s\S]*Your consistency/);
  assert.match(technical, /each contributed|relative effects/);
  assert.match(document.getElementById("recap").innerHTML, /Focus on[\s\S]*Club speed[\s\S]*Your consistency/);
});

test("recorded swing geometry renders measured comparisons, the approved reference and consistency", () => {
  const { context, document, analyze } = browser({ level: "low" });
  const rows = ironLow("E3").map((row, index) => ({
    ...row, carry: index === 8 ? 131 : index === 9 ? 129 : row.carry,
    low_point_distance_convention: "target_forward_projection_positive_after_impact",
  }));
  const model = analyze(toCsv(rows));
  const priority = model.priorities.find(item => item.id === "7 Iron:carry");
  const lowPoint = priority?.relatedGeometry.find(item => item.id === "lowPointDistance");
  assert.ok(lowPoint?.measured.length, JSON.stringify(priority?.relatedGeometry));
  assert.ok(lowPoint.readings.some(reading => reading.average && reading.reference && reading.consistency && reading.goal));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  const technical = document.getElementById("bridge").innerHTML;
  assert.match(technical, /Related swing geometry[\s\S]*Low point distance[\s\S]*Recorded session values/);
  assert.match(technical, /Club reference[\s\S]*Your consistency[\s\S]*Low point distance and attack angle differed/);
  assert.match(technical, /A 級|B 級/);
});

test("coverage counts reported, usable, derived and withheld readings from the existing evidence pipeline", () => {
  const { context, document, analyze } = browser();
  const rows = session(10, "Driver").map((row, index) => ({
    ...row, face_angle_deg: 1.5, club_path_deg: 1,
    face_angle_source: index === 0 ? "misread" : "",
    spin_axis_convention: index < 7 ? "dplane_tilt" : "",
    low_point_distance_cm: 3.5,
    low_point_distance_convention: index < 6 ? "target_forward_projection_positive_after_impact" : "",
  }));
  const model = analyze(toCsv(rows));
  const coverage = Object.fromEntries(model.clubs[0].coverage.flat().map(field => [field.field, field]));
  assert.deepEqual(coverage.face_angle, { field: "face_angle", total: 10, available: 10, usable: 9,
    derived: 0, suspect: 1, conventionUnverified: 0 });
  assert.equal(coverage.f2p.derived, 10);
  assert.equal(coverage.spin_axis.usable, 7);
  assert.equal(coverage.spin_axis.conventionUnverified, 3);
  assert.equal(coverage.low_point.available, 10);
  assert.equal(coverage.low_point.usable, 6);
  assert.equal(coverage.low_point.conventionUnverified, 4);
  assert.equal(model.audit.clubs[0].official.consistency.face_angle.count, 10);
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  const markup = document.getElementById("report-confidence").innerHTML;
  assert.match(markup, /10\/10 available · 9 usable[\s\S]*1 suspect/);
  assert.match(markup, /4 with convention unverified/);
  assert.match(markup, /10 筆推算/);
});

test("summary acknowledges grounded strengths and gives a next step without praising incomplete evidence", () => {
  const { context, document, analyze } = browser();
  analyze(toCsv(session(10, "Driver")));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  let summary = document.getElementById("sum").innerHTML;
  assert.match(summary, /peak-height range was 0 ft[\s\S]*5 of 10 measured shots landed on target/);
  assert.match(summary, /Keep what worked here and use your next set to see if you can make carry distance more repeatable/);
  assert.match(summary, /保留這次做得好的部分/);
  analyze(toCsv([{ shot: 1, club: "Driver", carry: 200, club_speed: 100, ball_speed: 142 }]));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  summary = document.getElementById("sum").innerHTML;
  assert.match(summary, /more usable readings[\s\S]*fair comparison/);
  assert.doesNotMatch(summary, /Keep what worked/);
});
