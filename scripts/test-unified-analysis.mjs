import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import { arcGeometry, driverContact, ironLow } from "./fixtures/phase3b-evidence.mjs";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const sources = await Promise.all([...html.matchAll(/<script src="([^"]+)"><\/script>/g)]
  .map(async ([, file]) => [file, await readFile(new URL("../public/" + file, import.meta.url), "utf8")]));
// Keep the retired selection and report contract covered without shipping it.
const legacySources = await Promise.all([
  ...["priority-benefits", "priority-decision", "priority-session", "reverse-coaching"].map(name => "../public/" + name + ".js"),
  ...["analysis-report", "player-report", "entry"].map(name => "./fixtures/legacy-unified-" + name + ".js"),
].map(async path => [path, await readFile(new URL(path, import.meta.url), "utf8")]));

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

function browser(settings = {}, { historical = true } = {}) {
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
  if (historical) for (const [filename, source] of legacySources) vm.runInContext(source, context, { filename });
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
  launch_direction_deg: 0, spin_axis: 0, height_ft: 82, club_speed_mph: 80, ball_speed_mph: (club === "Driver" ? 118 : 115) + index / 10,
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
  assert.deepEqual(model.priorities.map(item => item.memberIds),
    [["7 Iron:carry"], ["7 Iron:landing", "7 Iron:landingDirectionConsistency"]]);
  assert.deepEqual(model.cards.map(item => item.id), model.priorities.map(item => item.id));
  assert.deepEqual(model.priorities.map(item => item.rank), [1, 2]);
  assert.equal(model.audit.decision.ranking.comparisons[0].source, "YARD_EXCESS_PROXY");
  assert.match(model.clubs[0].strengths[0].en, /Flight height/);
  assert.match(model.clubs[0].strengths[0].zh, /彈道高度/);
  const first = model.audit.decision.physicsInputs[0];
  const observed = model.audit.decision.measurements.find(shot => shot.shotId === first.id);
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
  context.testFile = { name: "test.csv", type: "text/csv", text: async () => toCsv(session(10, "Driver")) };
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
  assert.equal(model.priorities[0].primaryFactor, undefined);
  assert.equal(model.priorities[0].possibleFactors, undefined);
  assert.equal(decision.physicsInputs[0].clubCategory, "wedge");
  const observed = decision.measurements[0];
  assert.equal(observed.readings.swingDirection, undefined);
  assert.equal(observed.geometryBounds.status, "FEASIBLE");
});

test("removing technical diagnosis leaves a selected outcome with the same measured priority", () => {
  const app = browser();
  for (const slower of [false, true]) {
    const rows = driverContact(slower).rows.map((row, i) => ({
      ...row, carry: i === 9 ? 215 : row.carry, ball_speed_mph: row.club_speed_mph * 1.48,
    }));
    const model = app.analyze(toCsv(rows));
    const priority = model.priorities.find(item => item.id === "Driver:carry");
    assert.ok(priority);
    assert.ok(priority.outcomes.some(outcome => outcome.values.current.en && outcome.values.goal.zh));
    for (const item of [priority, model.audit.decision.priorities.find(row => row.id === priority.id),
      model.cards.find(row => row.id === priority.id)]) {
      for (const field of ["focus", "primaryFactor", "possibleFactors", "contributingFactors", "selectedFactors", "relatedGeometry", "player"]) {
        assert.equal(item[field], undefined, field);
      }
    }
    assert.equal(app.context.window.Phase3B, undefined);
    assert.equal(model.audit.decision.technicalAssessments, undefined);
  }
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
  assert.equal(left.audit.decision.measurements[0].readings.clubPath.value, -1);
  assert.equal(right.audit.decision.measurements[0].readings.clubPath.value, 1);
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
  const satisfactoryRows = satisfactory(10, "Driver").map((row, i) => ({ ...row, ball_speed_mph: 119 + i / 10 }));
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
  const landing = model.priorities.find(item => item.memberIds.includes("Driver:landing"));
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
  const boundaryValues = boundary.priorities.find(item => item.memberIds.includes("Driver:landing")).outcomes[0].values;
  assert.match(boundaryValues.current.en, /^70% \(7 of 10/);
  assert.match(boundaryValues.note.en, /^Meets/);
});

test("technical and next-session sections retain the selected outcome and bilingual evidence", () => {
  const { context, document, analyze } = browser();
  const rows = driverContact(true).rows.map((row, index) => ({
    ...row, carry: index === 9 ? 215 : row.carry, ball_speed_mph: row.club_speed_mph * 1.48,
  }));
  analyze(toCsv(rows));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  const sections = ["weak", "bridge", "recap"].map(id => document.getElementById(id).innerHTML);
  for (const content of sections) {
    assert.match(content, /data-priority-id="Driver:carry"/);
    assert.doesNotMatch(content, /Primary Impact Factor|Contributing Factor|Possible Factor|Investigate|Not Determined|主要影響因素/);
  }
  assert.match(sections[1], /Observed performance[\s\S]*實測表現[\s\S]*carry tolerance[\s\S]*飛行距離/);
  assert.match(sections[2], /Current performance[\s\S]*Your goal/);
});

test("recorded swing geometry stays descriptive when its measurement convention is unverified", () => {
  const { context, document, analyze } = browser({ level: "low" });
  const rows = ironLow("E3").map((row, index) => ({
    ...row, carry: index === 8 ? 131 : index === 9 ? 129 : row.carry,
    low_point_distance_convention: "",
  }));
  const model = analyze(toCsv(rows));
  const observation = model.audit.decision.measurements.find(row => row.shotId.startsWith(rows[0].shot + "|"));
  assert.equal(observation.readings.lowPointDistance.reported.value, rows[0].low_point_distance_in);
  assert.equal(observation.readings.lowPointDistance.value, null);
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  assert.match(document.getElementById("measurement-cards").innerHTML, /Swing geometry measurements[\s\S]*Low point distance/);
  assert.doesNotMatch(document.getElementById("bridge").innerHTML, /Related swing geometry|Low point distance/);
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

test("ball-flight audit reuses official checks and separates apex from carry", () => {
  const app = browser();
  const stable = satisfactory(10, "7 Iron");
  const report = app.analyze(toCsv(stable.map(row => ({ ...row, launch_angle_deg: 15, spin_rate: 5000 }))));
  const { directional, heightAndDistance } = report.audit.ballFlight[0];
  const [{ official }] = report.audit.clubs;
  assert.deepEqual(directional.startLine, official.consistency.launch_dir);
  assert.deepEqual(directional.landingDirection, { consistency: official.consistency.offline, accuracy: official.accuracy });
  for (const [key, field] of [["ballSpeed", "ball_speed"], ["carryDistance", "carry"], ["apex", "apex"]]) {
    assert.deepEqual(heightAndDistance[key], official.consistency[field]);
    assert.equal(heightAndDistance[key].status, "PASS");
  }
  assert.equal(heightAndDistance.launchAngle.observedRange, 0);
  assert.equal(heightAndDistance.spinRate.observedRange, 0);
  const varied = app.analyze(toCsv(stable.map((row, i) => ({
    ...row, height_ft: i % 2 ? 65 : 85, offline: i % 2 ? -12 : 12,
    launch_direction_deg: i % 2 ? -5 : 5, ball_speed_mph: (i % 2 ? 100 : 120) + i / 10,
  })))).audit.ballFlight[0];
  assert.equal(varied.heightAndDistance.carryDistance.status, "PASS");
  assert.equal(varied.heightAndDistance.apex.status, "FAIL");
  assert.equal(varied.heightAndDistance.apex.observedRange, 20);
  assert.equal(varied.heightAndDistance.ballSpeed.status, "FAIL");
  assert.equal(varied.directional.startLine.status, "FAIL");
  assert.equal(varied.directional.landingDirection.accuracy.verdict, "fail");
});

test("launch and spin variation link same-shot delivery without using Spin Loft as a launch or RPM target", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, launch_angle_deg: i % 2 ? 12 : 20, spin_rate: i % 2 ? 4200 : 5800,
    dynamic_loft_deg: i % 2 ? 16 : 20, attack_angle_deg: i % 2 ? -4 : 0, impact_height_mm: i % 2 ? -4 : 3,
  }));
  const { heightAndDistance: { launchAngle, spinRate } } = browser().analyze(toCsv(rows)).audit.ballFlight[0];
  assert.equal(launchAngle.status, "DESCRIPTIVE");
  assert.equal(launchAngle.mean, 16);
  assert.equal(launchAngle.observedRange, 8);
  assert.equal(launchAngle.maxDeviation, 4);
  assert.equal(launchAngle.tolerance, undefined);
  assert.equal(launchAngle.samples[0].context.dynamicLoft.value, 20);
  assert.equal(launchAngle.samples[0].context.attackAngle.value, 0);
  assert.equal(launchAngle.samples[0].context.strikeHeight.value, 3);
  assert.equal(spinRate.observedRange, 1600);
  assert.equal(spinRate.unit, "rpm");
  assert.equal(spinRate.tolerance, undefined);
  assert.equal(spinRate.supportingChecks.spinLoft.status, "PASS");
  assert.equal(spinRate.supportingChecks.spinLoft.maxDeviation, 0);
  assert.equal(spinRate.samples[0].context.spinLoft.reported.provenance, "derived_by_app");
  assert.equal(spinRate.samples[0].context.clubSpeed.value, 80);
  assert.equal(spinRate.samples[0].context.strikeHeight.value, 3);
});

test("Spin Axis direction and magnitude remain descriptive with optional V2-A comparisons", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, spin_axis: i % 2 ? 2 : 8, face_angle_deg: 1, club_path_deg: 0, face_reference: "local",
    dynamic_loft_deg: 20, attack_angle_deg: -4, impact_offset_mm: 3,
    spin_axis_source: "measured", spin_axis_convention: "dplane_tilt", spin_axis_independent_of_inputs: "true",
  }));
  const read = (app, shots) => app.analyze(toCsv(shots)).audit.ballFlight[0].directional.spinAxis;
  const axis = read(browser(), rows);
  assert.deepEqual(axis.direction.counts, { negative: 0, neutral: 0, positive: 10 });
  assert.equal(axis.magnitude.observedRange, 6);
  assert.equal(axis.supportingChecks.faceToPath.status, "PASS");
  assert.equal(axis.supportingChecks.spinLoft.status, "PASS");
  assert.equal(axis.signed.samples[0].context.strikeOffset.value, 3);
  assert.equal(axis.dPlaneComparisons.length, 10, "no reported D-Plane Tilt is required");
  const [comparison] = axis.dPlaneComparisons;
  assert.equal(comparison.frame, "physical");
  assert.equal(comparison.normalizedMeasuredValue, 8);
  assert.equal(comparison.calculated.provenance, "derived_by_app");
  const mirrored = read(browser({ hand: "left" }), rows.map(row => ({
    ...row, spin_axis: -row.spin_axis, face_angle_deg: -row.face_angle_deg,
  })));
  assert.deepEqual(mirrored.direction.counts, axis.direction.counts);
  assert.equal(mirrored.dPlaneComparisons[0].normalizedMeasuredValue, -8);
  assert.equal(mirrored.dPlaneComparisons[0].calculated.value, -comparison.calculated.value);
  const missing = read(browser(), rows.map(({ face_angle_deg, club_path_deg, dynamic_loft_deg, attack_angle_deg, ...row }) => row));
  assert.equal(missing.signed.status, "DESCRIPTIVE");
  assert.equal(missing.magnitude.observedRange, 6);
  assert.deepEqual(missing.dPlaneComparisons, []);
});

test("curve separates tracked data from the bend proxy and preserves handedness and coverage", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, launch_direction_deg: i < 4 ? 0 : 1, spin_axis: i < 4 ? -2 : 4,
    offline: i < 4 ? 0 : 8, offline_source: i === 9 ? "estimated" : "",
    curve_ft: i < 4 ? -6 - 3 * i : i === 8 ? -99 : "",
    curve_source: i < 4 ? "measured" : "", curve_reference: i < 4 ? "initial_launch_line" : "",
    suspect_fields: i === 7 ? "launch_direction_deg" : "",
  }));
  const read = (app, shots) => app.analyze(toCsv(shots)).audit.ballFlight[0].directional;
  const right = read(browser(), rows);
  const left = read(browser({ hand: "left" }), rows.map(row => ({
    ...row, launch_direction_deg: -row.launch_direction_deg, spin_axis: -row.spin_axis,
    offline: -row.offline, curve_ft: row.curve_ft === "" ? "" : -row.curve_ft,
  })));
  for (const { curveDirection, curveMagnitude, spinAxis } of [right, left]) {
    assert.deepEqual(curveDirection.DIRECT_CURVE.counts, { negative: 4, neutral: 0, positive: 0 });
    assert.equal(curveMagnitude.DIRECT_CURVE.status, "DESCRIPTIVE");
    assert.equal(curveMagnitude.DIRECT_CURVE.min, 2);
    assert.equal(curveMagnitude.DIRECT_CURVE.max, 5);
    assert.deepEqual(curveDirection.BEND_PROXY.counts, { negative: 0, neutral: 0, positive: 4 });
    assert.ok(Math.abs(curveMagnitude.BEND_PROXY.mean - (8 - 200 * Math.tan(Math.PI / 180))) < 1e-12);
    assert.ok(curveMagnitude.BEND_PROXY.samples.every(sample => sample.landingStatus === "on_target"));
    assert.deepEqual(spinAxis.direction.counts, { negative: 4, neutral: 0, positive: 6 });
    assert.deepEqual(spinAxis.dPlaneComparisons, [], "unverified Spin Axis convention is descriptive only");
  }
});

test("missing or suspect readings leave usable measurements visible without filling gaps", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, spin_axis: i === 9 ? -7 : "", spin_axis_source: "misread",
    launch_angle_deg: i < 3 ? 12 + i : "", spin_rate: i < 3 ? 5000 : "",
    suspect_fields: i === 0 ? "launch_angle_deg" : "",
    launch_direction_deg: "", offline: "",
  }));
  const audit = browser().analyze(toCsv(rows)).audit.ballFlight[0];
  const { launchAngle, spinRate, carryDistance } = audit.heightAndDistance;
  assert.equal(launchAngle.count, 2);
  assert.equal(launchAngle.mean, 13.5);
  assert.equal(launchAngle.maxDeviation, null);
  assert.equal(launchAngle.samples[0].context.attackAngle, null);
  assert.equal(launchAngle.status, "INSUFFICIENT_DATA");
  assert.equal(spinRate.count, 3);
  assert.equal(spinRate.status, "INSUFFICIENT_DATA");
  assert.equal(audit.directional.spinAxis.magnitude.count, 0);
  assert.equal(audit.directional.curveMagnitude.BEND_PROXY.count, 0);
  assert.equal(audit.directional.landingDirection.accuracy.status, "insufficient_data");
  assert.equal(carryDistance.status, "PASS");
});

test("Phase 3A distinguishes start pattern, start variation and explicit shot intention", () => {
  const base = satisfactory(10, "7 Iron");
  const right = base.map(row => ({ ...row, launch_direction_deg: 4 }));
  const kinds = model => model.performanceProblems.map(problem => problem.kind);
  const normal = browser().analyze(toCsv(right));
  assert.equal(normal.audit.assessed.clubs[0].assessments.goalMatch.status, "not_requested");
  assert.ok(!kinds(normal).some(kind => kind.startsWith("START_LINE")));
  const straight = browser({ mode: "specific", shape: "Straight" }).analyze(toCsv(right));
  assert.ok(kinds(straight).includes("START_LINE_PATTERN"));
  assert.equal(straight.performanceProblems.find(problem => problem.kind === "SHOT_SHAPE_INTENTION_MISMATCH").evidence.intention, "Straight");
  assert.ok(straight.audit.assessed.findings.some(finding => finding.dimension === "shape" && finding.type === "PATTERN_PROBLEM"));
  assert.equal(straight.audit.decision.detections.find(problem => problem.domain === "shotIntentionMismatch").materiality.level, null);
  const varied = base.map((row, i) => ({ ...row, launch_direction_deg: i % 2 ? -5 : 5 }));
  assert.ok(kinds(browser().analyze(toCsv(varied))).includes("START_LINE_INCONSISTENCY"));
  const draw = browser({ mode: "specific", shape: "Draw" }).analyze(toCsv(right.map(row => ({ ...row, spin_axis: 8 }))));
  const mismatch = draw.performanceProblems.find(problem => problem.kind === "CURVE_INTENTION_MISMATCH");
  assert.equal(mismatch.evidence.intention, "Draw");
  assert.equal(mismatch.shotIds.length, 10);
});

test("Phase 3A separates curve direction from magnitude with tracked and estimated evidence", () => {
  const base = satisfactory(10, "7 Iron");
  const tracked = (curve, spin = () => 4) => base.map((row, i) => ({
    ...row, curve_yd: curve(i), curve_source: "measured", curve_reference: "initial_launch_line", spin_axis: spin(i),
  }));
  const detectCurve = rows => browser().analyze(toCsv(rows)).performanceProblems.filter(problem => problem.kind.startsWith("CURVE_"));
  const magnitude = detectCurve(tracked(i => i % 2 ? 3 : 17));
  assert.deepEqual(magnitude.map(problem => problem.kind), ["CURVE_MAGNITUDE_INCONSISTENCY"]);
  assert.equal(magnitude[0].evidence.comparison.method, "DIRECT_CURVE");
  const direction = detectCurve(tracked(i => i % 2 ? -15 : 15, i => i % 2 ? -4 : 4));
  assert.deepEqual(direction.map(problem => problem.kind), ["CURVE_DIRECTION_INCONSISTENCY"]);
  assert.equal(direction[0].evidence.comparison.method, "DIRECT_CURVE");
  assert.deepEqual(detectCurve(tracked(i => i % 2 ? -.1 : .1, i => i % 2 ? -.7 : .7)), []);
  const neutralToCurved = detectCurve(tracked(i => i % 2 ? -.1 : 15, i => i % 2 ? -.7 : 8));
  assert.deepEqual(neutralToCurved.map(problem => problem.kind), ["CURVE_MAGNITUDE_INCONSISTENCY"]);
  assert.deepEqual(detectCurve(tracked(i => i % 2 ? -15 : 15).slice(0, 4)), []);
  const proxyRows = base.map((row, i) => ({
    ...row, launch_direction_deg: i % 2 ? -2 : 2, spin_axis: i % 2 ? 4 : -4,
    offline: i % 2 ? 14 : -14,
  }));
  const app = browser();
  const proxy = app.analyze(toCsv(proxyRows));
  const proxyDirection = proxy.performanceProblems.find(problem => problem.kind === "CURVE_DIRECTION_INCONSISTENCY");
  assert.equal(proxyDirection.evidence.comparison.method, "BEND_PROXY");
  const mirrored = browser({ hand: "left" }).analyze(toCsv(proxyRows.map(row => ({
    ...row, launch_direction_deg: -row.launch_direction_deg, spin_axis: -row.spin_axis, offline: -row.offline,
  }))));
  assert.deepEqual(mirrored.performanceProblems.map(problem => problem.kind), proxy.performanceProblems.map(problem => problem.kind));
  assert.ok(proxy.audit.decision.detections.every(problem => !/repeatability/i.test(problem.id)));
  assert.ok(!proxy.priorities.some(problem => /repeatability/i.test(problem.title.en)));
});

test("landing accuracy and landing consistency stay independent and keep shot-level route evidence", () => {
  const base = satisfactory(10, "7 Iron");
  const report = browser({ level: "tour" }).analyze(toCsv(base.map((row, i) => ({
    ...row, offline: i % 2 ? -9 : 9, launch_direction_deg: i % 2 ? -3 : 3,
  }))));
  const audit = report.audit.ballFlight[0].directional;
  assert.equal(audit.landingDirection.accuracy.verdict, "pass");
  const spread = report.performanceProblems.find(problem => problem.kind === "LANDING_DIRECTION_INCONSISTENCY");
  assert.equal(spread.assessment.status, "FAIL");
  assert.equal(spread.evidence.shots.length, 10);
  assert.ok(spread.evidence.curveMagnitude.BEND_PROXY.count > 0);
  assert.ok(!report.performanceProblems.some(problem => problem.kind === "LANDING_DIRECTION_PATTERN"));
  const repeated = browser().analyze(toCsv(base.map(row => ({ ...row, offline: 20 }))));
  assert.ok(repeated.performanceProblems.some(problem => problem.kind === "LANDING_DIRECTION_PATTERN"));
  assert.ok(!repeated.performanceProblems.some(problem => problem.kind === "LANDING_DIRECTION_INCONSISTENCY"));
});

test("height spread is detected with stable Carry and no height intention", () => {
  const base = satisfactory(10, "7 Iron");
  const report = browser().analyze(toCsv(base.map((row, i) => ({ ...row, height_ft: i % 2 ? 66 : 86 }))));
  assert.equal(report.audit.ballFlight[0].heightAndDistance.carryDistance.status, "PASS");
  const apex = report.performanceProblems.find(problem => problem.kind === "APEX_INCONSISTENCY");
  assert.equal(apex.category, "height");
  assert.equal(apex.assessment.observedRange, 20);
  assert.equal(apex.evidence.intention, null);
  assert.equal(apex.assessment.method, "TOTAL_RANGE");
  assert.equal(apex.evidence.rangeExcessFt, 2);
  assert.equal(apex.evidence.rangeRatio, 20 / 18);
  const priorityInput = report.audit.decision.detections.find(problem => problem.domain === "apexConsistency");
  assert.equal(priorityInput.materiality.ratios, undefined);
  assert.equal(priorityInput.materiality.status, "EXISTING_ASSESSMENT");
  assert.equal(priorityInput.materiality.level, "L1");
  assert.equal(priorityInput.status, "MONITORING");
  const referenceOnly = browser().analyze(toCsv(base.map(row => ({ ...row, height_ft: 59 }))));
  assert.equal(referenceOnly.performanceProblems.find(problem => problem.kind === "APEX_TOO_LOW").evidence.referenceOnly, true);
  assert.ok(referenceOnly.performanceProblems.every(problem => problem.category === "height"));
  for (const [height, kind] of [[59, "APEX_TOO_LOW"], [119, "APEX_TOO_HIGH"]]) {
    const target = browser({ mode: "specific", traj: "mid" }).analyze(toCsv(base.map(row => ({ ...row, height_ft: height }))));
    assert.equal(target.performanceProblems.find(problem => problem.kind === kind).evidence.intention, "medium");
  }
});

test("driver energy uses paired speeds and the inclusive Smash Factor band", () => {
  const base = satisfactory(10, "Driver");
  const read = (club, balls) => browser().analyze(toCsv(base.map((row, i) => ({
    ...row, club, club_speed_mph: 80, ball_speed_mph: balls(i), launch_angle_deg: 12 + (i % 2), spin_rate_rpm: 2200 + i,
  }))));
  const low = read("Driver", () => 115.2);
  assert.equal(low.audit.decision.detected[0].driverEfficiency.energyTransfer.status, "BELOW_REFERENCE_PATTERN");
  const energy = low.performanceProblems.find(problem => problem.kind === "DRIVER_ENERGY_TRANSFER");
  assert.ok(Math.abs(energy.assessment.samples[0].ballSpeedShortfallMph - 0.8) < 1e-10);
  assert.equal(low.audit.decision.detections.find(item => item.id === "Driver:energyTransfer").materiality.level, "L2");
  assert.deepEqual(low.priorities.map(item => item.id), ["Driver:energyTransfer"]);
  for (const balls of [() => 116, () => 120]) {
    const report = read("Driver", balls);
    assert.ok(!report.performanceProblems.some(problem => problem.kind === "DRIVER_ENERGY_TRANSFER"));
  }
  assert.equal(read("7 Iron", () => 110).audit.decision.detected[0].driverEfficiency, null);
});

test("driver flight efficiency needs comparable recorded launch, spin, speed and carry", () => {
  const rows = satisfactory(10, "Driver").map((row, i) => ({
    ...row, carry: i < 5 ? 200 + i : 240 + i, ball_speed_mph: 145, club_speed_mph: 100,
    launch_angle_deg: i < 5 ? 9 : 14, spin_rate_rpm: i < 5 ? 3400 : 2400,
  }));
  const read = shots => browser().analyze(toCsv(shots));
  const report = read(rows);
  const finding = report.performanceProblems.find(problem => problem.kind === "DRIVER_BALL_FLIGHT_EFFICIENCY");
  assert.equal(finding.assessment.status, "REPEATED_COMPARABLE_CARRY_SHORTFALL");
  assert.equal(finding.shotIds.length, 5);
  assert.ok(finding.assessment.comparisons.every(item => item.equalRecordedBallSpeed === 145 && item.referenceShotIds.length === 2));
  assert.ok(report.performanceProblems.some(problem => problem.kind === "CARRY_INCONSISTENCY"));
  assert.ok(finding.assessment.comparisons.every(item => item.carryShortfallYd >= 39));
  const priority = report.priorities.find(item => item.memberIds.includes("Driver:carry"));
  assert.ok(priority.memberIds.includes("Driver:distanceEfficiency"));
  assert.ok(priority.constituentProblems.some(item => item.id === finding.id));
  for (const weaker of [rows.map((row, i) => ({ ...row, ball_speed_mph: 145 + i })),
    rows.map(row => ({ ...row, launch_angle_deg: "" })), rows.map(row => ({ ...row, spin_rate_rpm: "" })),
    rows.map(row => ({ ...row, launch_angle_deg: 12, spin_rate_rpm: 2200 }))]) {
    assert.ok(!read(weaker).performanceProblems.some(problem => problem.kind === "DRIVER_BALL_FLIGHT_EFFICIENCY"));
  }
});

test("material landing misses hand off a Directional Problem without a formal pattern or Offline failure", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({ ...row, offline: i < 6 ? 5 : 22 }));
  const report = browser({ level: "mid" }).analyze(toCsv(rows));
  const { official } = report.audit.clubs[0];
  assert.equal(report.shotCount, 10);
  assert.equal(official.accuracy.rate, 0.6);
  assert.equal(official.accuracy.verdict, "fail");
  assert.deepEqual([official.consistency.offline.mean, official.consistency.offline.maxDeviation,
    official.consistency.offline.tolerance, official.consistency.offline.status], [11.8, 10.2, 12, "PASS"]);
  assert.ok(!report.audit.assessed.findings.some(item => item.dimension === "landing"));
  const [selected] = report.priorities;
  assert.deepEqual(selected.memberIds, ["7 Iron:landing"]);
  assert.equal(selected.level, "L3");
  const landing = report.performanceProblems.find(item => item.kind === "LANDING_ACCURACY");
  assert.equal(landing.category, "directional");
  assert.equal(landing.type, null);
  assert.equal(landing.shotIds.length, 4);
  assert.deepEqual(selected.constituentProblems, [landing]);
  assert.ok(landing.evidence.deviations.every(item => item.ratio === 2.2 && item.tolerance === 10));
});

test("Start Line and Offline spread have standalone official mean-band materiality paths", () => {
  const base = satisfactory(10, "7 Iron");
  const start = browser().analyze(toCsv(base.map((row, i) => ({
    ...row, launch_direction_deg: i % 2 ? 7.5 : -7.5,
  }))));
  const startInput = start.audit.decision.detections.find(item => item.domain === "startLineConsistency");
  assert.equal(startInput.assessment.tolerance, 3.75);
  assert.equal(startInput.status, "ELIGIBLE");
  assert.equal(startInput.materiality.level, "L3");
  assert.deepEqual(startInput.materiality.counts, [10, 10, 0], "exactly 2× stays on the inclusive boundary");
  assert.ok(startInput.materiality.ratios.every(item => item.ratio === 2));
  assert.deepEqual(start.priorities.map(item => item.id), ["7 Iron:startLineConsistency"]);
  assert.match(start.priorities[0].summary.en, /start line tolerance/);
  assert.equal(startInput.impactProxy, undefined, "degrees must not be compared using the yard proxy");

  const spread = browser({ level: "tour" }).analyze(toCsv(base.map((row, i) => ({ ...row, offline: i % 2 ? 9 : -9 }))));
  const spreadInput = spread.audit.decision.detections.find(item => item.domain === "landingDirectionConsistency");
  assert.equal(spread.audit.clubs[0].official.accuracy.verdict, "pass");
  assert.deepEqual(spreadInput.materiality.counts, [10, 0, 0]);
  assert.deepEqual(spread.priorities.map(item => item.id), ["7 Iron:landingDirectionConsistency"]);
  assert.match(spread.priorities[0].summary.en, /landing direction tolerance/);
});

test("one selected Directional Priority retains the shared Start Line, Curve, Landing and intention findings", () => {
  const report = browser({ mode: "specific", shape: "Straight" }).analyze(toCsv(satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, offline: i < 6 ? 5 : 30, launch_direction_deg: i < 6 ? 0 : 12, spin_axis: i < 6 ? 0 : 10,
    curve_yd: i < 6 ? 0 : 19, curve_source: "measured", curve_reference: "initial_launch_line",
  }))));
  assert.equal(report.priorities.length, 1);
  const [priority] = report.priorities;
  for (const member of ["startLineConsistency", "curveConsistency", "landing", "landingDirectionConsistency", "shape"]) {
    assert.ok(priority.memberIds.includes("7 Iron:" + member), JSON.stringify(priority.memberIds));
  }
  assert.equal(report.audit.decision.ranking.unresolved, null);
  const kinds = ["START_LINE_INCONSISTENCY", "CURVE_MAGNITUDE_INCONSISTENCY", "LANDING_ACCURACY",
    "LANDING_DIRECTION_INCONSISTENCY", "SHOT_SHAPE_INTENTION_MISMATCH"];
  for (const kind of kinds) {
    const constituent = priority.constituentProblems.find(item => item.kind === kind);
    assert.ok(constituent?.shotIds.length && constituent.assessment && constituent.evidence, kind);
    assert.deepEqual(constituent, report.performanceProblems.find(item => item.id === constituent.id));
  }
  const byKind = Object.fromEntries(priority.constituentProblems.map(item => [item.kind, item]));
  const routeGroups = record => record.evidence.comparison.wings.map(wing => wing.map(row => row.id).sort()).sort();
  assert.deepEqual(routeGroups(byKind.START_LINE_INCONSISTENCY), routeGroups(byKind.CURVE_MAGNITUDE_INCONSISTENCY));
  assert.equal(byKind.SHOT_SHAPE_INTENTION_MISMATCH.evidence.intention, "Straight");
});

test("Apex uses one Total Range ratio and inclusive materiality edges with stable Carry", () => {
  const base = satisfactory(10, "7 Iron");
  for (const [range, level] of [[18, "L0"], [18.01, "L1"], [27, "L1"], [27.01, "L2"], [36, "L2"], [36.01, "L3"]]) {
    // The longest and shortest shots alone define the range. No shots are
    // counted as repeats of the range breach.
    const report = browser().analyze(toCsv(base.map((row, i) => ({ ...row, height_ft: i === 9 ? 68 + range : 68 }))));
    assert.equal(report.audit.ballFlight[0].heightAndDistance.carryDistance.status, "PASS");
    const apex = report.audit.decision.detections.find(item => item.domain === "apexConsistency");
    if (level === "L0") {
      assert.equal(report.audit.ballFlight[0].heightAndDistance.apex.status, "PASS");
      assert.equal(apex, undefined);
      continue;
    }
    assert.equal(apex.assessment.method, "TOTAL_RANGE");
    assert.equal(apex.materiality.level, level);
    assert.equal(apex.materiality.counts, undefined);
    assert.equal(apex.materiality.ratios, undefined);
    assert.equal(report.priorities.some(item => item.id === apex.id), ["L2", "L3"].includes(level));
  }
});

test("Curve session materiality uses signed direction and absolute magnitude separately", () => {
  const base = satisfactory(10, "7 Iron");
  const read = (a, b) => browser().analyze(toCsv(base.map((row, i) => ({
    ...row, curve_yd: i < 5 ? a : b, curve_source: "measured", curve_reference: "initial_launch_line",
  }))));
  for (const [gap, level] of [[10, "L0"], [15, "L1"], [15.01, "L2"], [20, "L2"], [20.01, "L3"]]) {
    const report = read(2, 2 + gap);
    const curve = report.audit.decision.detections.find(item => item.domain === "curveConsistency");
    assert.equal(curve.materiality.level, level);
    assert.equal(curve.materiality.counts, undefined);
    assert.equal(report.priorities.some(item => item.id === curve.id), ["L2", "L3"].includes(level));
  }
  const both = read(-10, 29);
  const aspects = Object.fromEntries(both.performanceProblems.filter(item => item.kind.startsWith("CURVE_"))
    .map(item => [item.kind, item.evidence.materiality]));
  assert.equal(aspects.CURVE_DIRECTION_INCONSISTENCY.ratio, 3.9);
  assert.equal(aspects.CURVE_DIRECTION_INCONSISTENCY.level, "L3");
  assert.equal(aspects.CURVE_MAGNITUDE_INCONSISTENCY.ratio, 1.9);
  assert.equal(aspects.CURVE_MAGNITUDE_INCONSISTENCY.level, "L2");
  assert.equal(both.priorities[0].constituentProblems.length, 2);
  const equalMagnitude = read(-10, 10);
  assert.ok(!equalMagnitude.performanceProblems.some(item => item.kind === "CURVE_MAGNITUDE_INCONSISTENCY"));
});

test("Driver Energy Transfer includes all valid paired readings in the V2-B frequency matrix", () => {
  const speeds = [116, 116, 116, 116, 116, 114, 114, 112, 112, 111];
  const report = browser().analyze(toCsv(satisfactory(10, "Driver").map((row, i) => ({
    ...row, ball_speed_mph: speeds[i], spin_rate_rpm: 2300 + i,
  }))));
  const energy = report.audit.decision.detections.find(item => item.id === "Driver:energyTransfer");
  assert.equal(energy.type, null, "half the shots do not establish a persistent pattern");
  assert.deepEqual(energy.materiality.counts, [5, 3, 1]);
  assert.equal(energy.materiality.evaluable, 10);
  assert.deepEqual(energy.materiality.ratios.map(item => item.ratio).sort((a, b) => a - b),
    [1, 1, 1, 1, 1, 1.5, 1.5, 2, 2, 2.25]);
  assert.equal(energy.materiality.level, "L1");

  const recurring = browser().analyze(toCsv(satisfactory(10, "Driver").map((row, i) => ({
    ...row, ball_speed_mph: i < 5 ? 110 : 116, spin_rate_rpm: 2300 + i,
  }))));
  assert.equal(recurring.priorities[0].id, "Driver:energyTransfer");
  assert.equal(recurring.priorities[0].level, "L3");
});

test("Driver Flight Efficiency counts valid references including within-band shots and excludes unmatched rows", () => {
  const carries = [191, 190, 185, 180, 179, 200, 204, 199, 198, 198];
  const rows = satisfactory(10, "Driver").map((row, i) => ({
    ...row, carry: carries[i], club_speed_mph: 100,
    ball_speed_mph: i === 9 ? 146 : 145,
    launch_angle_deg: i < 5 ? 9 : 14, spin_rate_rpm: i < 5 ? 3400 : 2400 + i,
  }));
  // Shots 8 and 9 have the same recorded conditions as a reference shot.
  for (const index of [7, 8]) rows[index].spin_rate_rpm = rows[5].spin_rate_rpm;
  const report = browser().analyze(toCsv(rows));
  const flight = report.audit.decision.detections.find(item => item.id === "Driver:distanceEfficiency");
  assert.equal(flight.materiality.evaluable, 5);
  assert.deepEqual(flight.materiality.counts, [3, 2, 1]);
  assert.deepEqual(flight.materiality.ratios.map(item => item.ratio), [.9, 1, 1.5, 2, 2.1]);
  assert.equal(flight.materiality.level, "L2");

  const peerCarry = [198, 198.1, 198.2, 198.3, 198.4, 198.5, 198.6, 198.7, 210, 210];
  const standalone = browser().analyze(toCsv(rows.map((row, i) => ({
    ...row, ball_speed_mph: 145, carry: peerCarry[i], launch_angle_deg: i < 8 ? 10 : 15,
  }))));
  assert.equal(standalone.audit.ballFlight[0].heightAndDistance.carryDistance.status, "PASS");
  assert.deepEqual(standalone.priorities.map(item => item.id), ["Driver:distanceEfficiency"]);
  assert.equal(standalone.priorities[0].level, "L2");
});

test("Driver Carry Consistency and Energy Transfer are both selected when they fit without an order", () => {
  const rows = driverContact(false).rows.map((row, i) => ({ ...row, carry: i === 9 ? 215 : row.carry }));
  const { context, document, analyze } = browser({ level: "mid" });
  const report = analyze(toCsv(rows));
  const ids = ["Driver:carry", "Driver:energyTransfer"];
  assert.deepEqual(report.priorities.map(item => item.id), ids);
  assert.ok(report.priorities.every(item => item.rank === null && item.rankStatus === "UNORDERED"));
  assert.equal(report.audit.decision.ranking.comparisons[0].order, null);
  assert.equal(report.rankingIssue, null);
  assert.equal(report.remainingSelectionSlots, 0);
  assert.deepEqual(report.tieOptions, []);
  for (const priority of report.priorities) {
    const original = report.audit.decision.detections.find(item => item.id === priority.id);
    assert.equal(original.status, "ELIGIBLE");
    assert.equal(original.impactEstablished, true);
    assert.deepEqual(priority.constituentProblems, original.findings);
    assert.ok(priority.constituentProblems.every(item => item.shotIds.length && item.evidence && item.assessment));
  }
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  for (const section of ["weak", "bridge", "recap"]) {
    const markup = document.getElementById(section).innerHTML;
    assert.deepEqual([...markup.matchAll(/data-priority-id="([^"]+)"/g)].map(match => match[1]), ids);
    assert.match(markup, /Selected priority · order undetermined/);
    assert.match(markup, /先後順序未定/);
    assert.doesNotMatch(markup, /Equal-standing|Priority 0[12]/);
  }
  assert.equal(document.getElementById("tie-choices").hidden, true);
  const summary = document.getElementById("sum").innerHTML;
  assert.match(summary, /Two priorities are supported/);
  for (const item of report.priorities) assert.ok(summary.includes(item.title.en));

  // The lower handicap's tighter Apex range makes this the same session
  // with three qualified problems. Their selection remains undecided.
  const competing = browser({ level: "low" }).analyze(toCsv(rows));
  assert.equal(competing.audit.decision.candidates.filter(item => item.status === "ELIGIBLE" && item.impactEstablished).length, 3);
  assert.equal(competing.rankingIssue, "UNRESOLVED_COMPARISON");
  assert.deepEqual(competing.priorities, []);
});

const coachingFactors = report => report.coaching.map(item => item.factor).sort();
const witnesses = report => report.coaching.flatMap(item => item.evidence.flatMap(entry => entry.comparisons));

test("reverse coaching separates face and path effects on Start Line, including mirrored swings", () => {
  for (const [hand, mirror] of [["right", 1], ["left", -1]]) {
    for (const factor of ["faceAngle", "clubPath"]) {
      const rows = satisfactory(10, "7 Iron").map((row, i) => {
        const side = (i < 5 ? -1 : 1) * mirror;
        return { ...row, launch_direction_deg: side * 7.5,
          face_angle_deg: factor === "faceAngle" ? side * 9 : 0,
          club_path_deg: factor === "clubPath" ? side * 18 : 0,
          dynamic_lie_deg: 62, offline: "", };
      });
      const model = browser({ hand }).analyze(toCsv(rows));
      assert.deepEqual(model.priorities.map(item => item.id), ["7 Iron:startLineConsistency"]);
      assert.deepEqual(coachingFactors(model), [factor]);
      assert.ok(witnesses(model).every(item => item.readings.affected.dynamicLie.value === 62));
      assert.ok(witnesses(model).every(item => item.route === "start" && !Object.hasOwn(item.readings.affected, "spinLoft")));
    }
  }
});

test("reverse coaching corroborates same-sign and opposite-sign Driver spin residuals with strike comparisons", () => {
  for (const axis of [-4, 4]) for (const [hand, mirror] of [["right", 1], ["left", -1]]) {
    const rows = satisfactory(10, "Driver").map((row, i) => ({
      ...row, carry: 235, ball_speed_mph: 153 + i / 10, club_speed_mph: 104,
      height_ft: 82, offline: "", spin_axis: (i < 5 ? -12 : axis) * mirror,
      face_reference: "local", spin_axis_convention: "dplane_tilt", spin_axis_provenance: "measured",
      spin_axis_independent_of_inputs: "true", face_angle_deg: -2 * mirror, club_path_deg: 1.2 * mirror,
      attack_angle_deg: 2, dynamic_loft_deg: 17, impact_height_mm: i < 5 ? 4 : 5,
      impact_offset_mm: i < 5 ? 0 : -18,
      curve_yd: (i < 5 ? -28 : axis < 0 ? -5 : 14) * mirror,
      curve_source: "measured", curve_reference: "initial_launch_line",
    }));
    const model = browser({ hand }).analyze(toCsv(rows));
    assert.deepEqual(coachingFactors(model), ["centeredness"]);
    const evidence = witnesses(model).find(item => item.why === "CURVE_GEAR");
    assert.ok(evidence);
    const relevant = evidence.details.residuals.find(item => Math.abs(item.normalizedMeasuredValue) === 4);
    assert.ok(relevant.independentEvidenceEligible);
    assert.equal(Math.sign(relevant.calculated.value) === Math.sign(relevant.normalizedMeasuredValue), axis < 0);
    assert.equal(Math.sign(relevant.residual), mirror);
    assert.ok(model.coaching[0].evidence[0].findingIds.some(id => id.endsWith("CURVE_MAGNITUDE_INCONSISTENCY")));
    if (axis > 0) assert.ok(model.coaching[0].evidence[0].findingIds.some(id => id.endsWith("CURVE_DIRECTION_INCONSISTENCY")));
    const unsupported = browser({ hand }).analyze(toCsv(rows.map(row => ({ ...row, spin_axis_provenance: "calculated_by_device" }))));
    assert.deepEqual(unsupported.priorities.map(item => item.id), model.priorities.map(item => item.id));
    assert.deepEqual(unsupported.coaching, []);
  }
});

test("landing retains separate Start Line and Curve comparisons on the selected priority", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, carry: 180, face_angle_deg: i < 6 ? 0 : 5, club_path_deg: 0,
    offline: i < 6 ? 0 : 34, launch_direction_deg: i < 6 ? 0 : 4.2,
    spin_axis: i < 6 ? 0 : 13, curve_yd: i < 6 ? 0 : 21,
    curve_source: "tracked", curve_reference: "initial_launch_line",
  }));
  const model = browser().analyze(toCsv(rows));
  assert.equal(model.priorities.length, 1);
  assert.ok(model.priorities[0].memberIds.includes("7 Iron:landing"));
  const landing = witnesses(model).filter(item => item.findingId.endsWith(":LANDING_ACCURACY"));
  assert.deepEqual([...new Set(landing.map(item => item.route))].sort(), ["curve", "start"]);
  assert.equal(landing.find(item => item.route === "curve").method, "DIRECT_CURVE");
  const proxy = browser().analyze(toCsv(rows.map(row => ({ ...row, curve_yd: "" }))));
  assert.ok(witnesses(proxy).some(item => item.method === "BEND_PROXY" && item.route === "curve"));
  const missing = browser().analyze(toCsv(rows.map(row => ({ ...row, face_angle_deg: "", club_path_deg: "" }))));
  assert.deepEqual(missing.priorities.map(item => item.id), model.priorities.map(item => item.id));
  assert.deepEqual(missing.coaching, []);
});

test("Apex can recommend a measured focus with stable Carry and related circular geometry", () => {
  const rows = ironLow("E3").map((row, i) => ({ ...row, carry: 160, ball_speed_mph: i < 8 ? row.ball_speed_mph : 109,
    spin_rate_rpm: i < 8 ? 5500 : 4700,
    low_point_distance_convention: "target_forward_projection_positive_after_impact" }));
  const { analyze, context, document } = browser({ level: "low" });
  const model = analyze(toCsv(rows));
  assert.equal(model.audit.ballFlight[0].heightAndDistance.carryDistance.status, "PASS");
  assert.ok(model.priorities.some(item => item.id === "7 Iron:apexConsistency"));
  assert.deepEqual(coachingFactors(model), ["attackAngle", "dynamicLoft"]);
  const attack = model.coaching.find(item => item.factor === "attackAngle");
  const low = attack.evidence[0].geometry.find(item => item.field === "lowPointDistance");
  assert.ok(low);
  assert.equal(low.basis, "MODEL_COMPATIBLE");
  assert.ok(low.comparison.modeled < 0);
  assert.ok(witnesses(model).some(item => item.route === "height"
    && ["launch", "speed", "spin"].every(key => Math.abs(item.details.flightChanges?.[key]) > 0)));
  vm.runInContext("drawAnalysis(window.GolfAnalysis.analyzeCsv(csv))", context);
  assert.match(document.getElementById("bridge").innerHTML, /Related swing geometry[\s\S]*相關揮桿幾何/);
  const withoutLoft = analyze(toCsv(rows.map(row => ({ ...row, dynamic_loft_deg: "", attack_angle_deg: "" }))));
  assert.deepEqual(withoutLoft.coaching, []);
  assert.deepEqual(withoutLoft.priorities.map(item => [item.id, item.rank, item.level]), model.priorities.map(item => [item.id, item.rank, item.level]));
});

test("Carry follows measured speed variation, including a passing delivery consistency result", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, carry: i < 5 ? 185 : 215, club_speed_mph: i < 5 ? 79 : 81,
    ball_speed_mph: i < 5 ? 110 : 117, launch_angle_deg: 18, spin_rate_rpm: 5200, offline: i / 10,
  }));
  const model = browser().analyze(toCsv(rows));
  assert.equal(model.audit.clubs[0].official.consistency.club_speed.status, "PASS");
  assert.deepEqual(coachingFactors(model), ["clubSpeed"]);
  const { clubSpeedTerm, transferTerm } = witnesses(model)[0].details.breakdown;
  assert.ok(clubSpeedTerm < 0 && transferTerm < 0);
  assert.ok(Math.abs(clubSpeedTerm + transferTerm - (110 - 117)) < 1e-10);
  // Equal or stronger transfer on the short shots supports speed rather than loss of transfer.
  const matchedTransfer = browser().analyze(toCsv(rows.map(row => ({
    ...row, ball_speed_mph: row.club_speed_mph === 79 ? 114 : 116,
  }))));
  assert.deepEqual(coachingFactors(matchedTransfer), ["clubSpeed"]);
  assert.ok(witnesses(matchedTransfer).every(item => item.why === "SPEED_CARRY"));
});

test("Driver Carry and Energy Transfer share one strike recommendation and keep both outcome identities", () => {
  const rows = driverContact(false).rows.map((row, i) => ({ ...row, carry: i === 9 ? 215 : row.carry }));
  const model = browser().analyze(toCsv(rows));
  assert.deepEqual(model.priorities.map(item => item.id), ["Driver:carry", "Driver:energyTransfer"]);
  assert.deepEqual(coachingFactors(model), ["centeredness"]);
  assert.deepEqual(model.coaching[0].priorityIds, ["Driver:carry", "Driver:energyTransfer"]);
  assert.ok(witnesses(model).some(item => item.route === "energy" && item.approvedGoal[0] === 1.45));
  const transferView = model.coaching[0].views.find(view => view.priorityId === "Driver:energyTransfer");
  assert.match(transferView.goal.en, /horizontal strike spot.*\(0 mm\)/);
  assert.match(transferView.performanceGoal.en, /1\.45–1\.5/);
  const neutral = browser().analyze(toCsv(rows.map(row => ({
    ...row, impact_offset_mm: 0, impact_height_mm: 4,
  }))));
  assert.deepEqual(neutral.priorities.map(item => [item.id, item.rank, item.level]), model.priorities.map(item => [item.id, item.rank, item.level]));
  assert.deepEqual(neutral.coaching, []);
});

test("Driver flight efficiency uses the approved measured peer comparisons, not an optimal-flight target", () => {
  const rows = satisfactory(10, "Driver").map((row, i) => ({
    ...row, carry: i < 5 ? 202 + i : 242 + i, ball_speed_mph: 145, club_speed_mph: 100,
    launch_angle_deg: i < 5 ? 9 : 14, spin_rate_rpm: i < 5 ? 3400 : 2400,
    dynamic_loft_deg: i < 5 ? 11 : 17, attack_angle_deg: 2,
  }));
  const model = browser().analyze(toCsv(rows));
  assert.deepEqual(coachingFactors(model), ["dynamicLoft"]);
  const comparison = witnesses(model).find(item => item.route === "flightEfficiency");
  assert.ok(comparison);
  assert.equal(comparison.readings.affected.ballSpeed.value, comparison.readings.reference.ballSpeed.value);
  assert.equal(comparison.readings.affected.spinRate.value, 3400);
  assert.equal(comparison.readings.reference.launchAngle.value, 14);
  assert.match(model.coaching[0].views[0].goal.en, /your own reference shot/);
});

test("reverse coaching leaves all official decisions intact and withholds unsupported technical selections", () => {
  const rows = driverContact(false).rows.map((row, i) => ({ ...row, carry: i === 9 ? 215 : row.carry }));
  const app = browser();
  const enabled = app.analyze(toCsv(rows));
  vm.runInContext("window.ReverseCoaching = { ...window.ReverseCoaching, analyze: () => [] };", app.context);
  const without = app.analyze(toCsv(rows));
  for (const key of ["assessed", "decision", "clubs", "ballFlight"]) assert.deepEqual(enabled.audit[key], without.audit[key]);
  for (const key of ["priorities", "performanceProblems", "tieOptions", "cards", "remainingSelectionSlots"]) {
    assert.deepEqual(enabled[key], without[key]);
  }

  const { context } = browser();
  const options = [
    { priorityId: "p", club: "Driver", factor: "faceAngle", directions: [], comparisons: [], findingIds: ["a", "b"] },
    { priorityId: "p", club: "Driver", factor: "clubPath", directions: [], comparisons: [], findingIds: ["a"] },
    { priorityId: "p", club: "Driver", factor: "centeredness", directions: [], comparisons: [], findingIds: ["b"] },
  ];
  context.options = options;
  const select = () => JSON.parse(vm.runInContext("JSON.stringify(window.ReverseCoaching.selectFor([{ id: 'p' }], options))", context));
  assert.deepEqual(select().map(item => item.factor), ["faceAngle"]);
  options[1].findingIds.push("c");
  assert.deepEqual(select().map(item => item.factor), ["faceAngle", "clubPath"]);
});

test("declared circular data and conflicting face references cannot support a start recommendation", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, launch_direction_deg: i < 5 ? -8 : 8, face_angle_deg: i < 5 ? -8 : 8,
    face_angle_depends_on: "launch_direction",
  }));
  const circular = browser().analyze(toCsv(rows));
  assert.ok(circular.priorities.length);
  assert.deepEqual(circular.coaching, []);
  const conflict = browser().analyze(toCsv(rows.map(row => ({
    ...row, face_angle_depends_on: "", face_angle_reference: "center", face_reference: "local",
  }))));
  assert.deepEqual(conflict.coaching, []);
});

test("larger Club Path variation can matter even when Face Angle moves with Start Line", () => {
  for (const [hand, mirror] of [["right", 1], ["left", -1]]) {
    const rows = satisfactory(10, "7 Iron").map((row, i) => {
      const side = (i < 5 ? -1 : 1) * mirror;
      return { ...row, face_angle_deg: side * 5, club_path_deg: side * 14, launch_direction_deg: side * 8,
        face_reference: "local", centered_contact: true, offline: "" };
    });
    const model = browser({ hand }).analyze(toCsv(rows));
    assert.deepEqual(coachingFactors(model), ["clubPath", "faceAngle"]);
    assert.ok(witnesses(model).filter(item => item.field === "clubPath").every(({ details }) =>
      Math.abs(details.pathChange) > Math.abs(details.startChange) && Math.abs(details.startChange) > Math.abs(details.faceChange)));
  }
});

test("ordinary Driver CSV supports an observational strike and delivery comparison without creating a D-Plane residual", () => {
  const rows = satisfactory(10, "Driver").map((row, i) => ({
    ...row, carry: 235, ball_speed_mph: 152 + i / 10, club_speed_mph: 104, offline: "",
    spin_axis: i < 5 ? -12 : 9, face_to_path_deg: i < 5 ? -3.2 : -2.2,
    face_angle_deg: i < 5 ? -2 : -1, club_path_deg: 1.2, attack_angle_deg: 2, dynamic_loft_deg: 17,
    spin_loft_deg: i < 5 ? 15.4 : 15.2, impact_height_mm: i < 5 ? 4 : 5, impact_offset_mm: i < 5 ? 0 : -18,
    curve_yd: i < 5 ? -28 : 15, curve_source: "tracked", curve_reference: "initial_launch_line",
  }));
  const ordinary = browser().analyze(toCsv(rows));
  assert.deepEqual(coachingFactors(ordinary), ["centeredness", "faceAngle"]);
  const strike = witnesses(ordinary).find(item => item.why === "CURVE_CONTACT_OBSERVED");
  assert.equal(strike.support, "OBSERVED_RELATIONSHIP");
  assert.equal(strike.details.residuals, undefined);
  assert.ok(strike.details.contexts.every(item => item.faceToPathSource === "REPORTED"
    && item.axisSource === "REPORTED_CONTEXT_ONLY" && item.spinLoft > 0));
  assert.ok(witnesses(ordinary).every(item => item.support === "OBSERVED_RELATIONSHIP"));
  const basicCsv = browser().analyze(toCsv(rows.map(({ curve_yd, curve_source, curve_reference, ...row }) => ({
    ...row, launch_direction_deg: 0, offline: curve_yd,
  }))));
  assert.ok(witnesses(basicCsv).some(item => item.why === "CURVE_CONTACT_OBSERVED" && item.method === "BEND_PROXY"));
  const mirrored = browser({ hand: "left" }).analyze(toCsv(rows.map(row => ({ ...row,
    spin_axis: -row.spin_axis, face_to_path_deg: -row.face_to_path_deg, face_angle_deg: -row.face_angle_deg,
    club_path_deg: -row.club_path_deg, curve_yd: -row.curve_yd,
  }))));
  assert.deepEqual(coachingFactors(mirrored), coachingFactors(ordinary));

  const verified = browser().analyze(toCsv(rows.map(row => ({ ...row, face_reference: "local",
    spin_axis_provenance: "measured", spin_axis_convention: "dplane_tilt", spin_axis_independent_of_inputs: "true",
  }))));
  assert.deepEqual(coachingFactors(verified), ["centeredness", "faceAngle"]);
  assert.ok(witnesses(verified).some(item => item.why === "CURVE_GEAR" && item.support === "MEASURED_RESPONSE"));

  const unverified = browser().analyze(toCsv(rows.map(row => ({ ...row, spin_axis_convention: "incompatible", face_angle_deg: -2 }))));
  assert.ok(!coachingFactors(unverified).includes("centeredness"));
});

test("iron strike location can inform Start Line with a nonzero Club Path change within tolerance", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, launch_direction_deg: i < 5 ? 0 : 10, face_angle_deg: .4, club_path_deg: i < 5 ? 1.2 : 1.7,
    impact_offset_mm: i < 5 ? 1 : -14, impact_height_mm: 2, offline: "",
  }));
  const model = browser({ level: "low" }).analyze(toCsv(rows));
  const pathCheck = model.audit.clubs[0].official.consistency.path;
  const pathChange = Math.abs(rows[5].club_path_deg - rows[0].club_path_deg);
  assert.equal(pathCheck.status, "PASS");
  assert.ok(pathChange > 0 && pathChange < pathCheck.tolerance);
  assert.deepEqual(coachingFactors(model), ["centeredness"]);
  assert.ok(witnesses(model).every(item => item.why === "START_CONTACT" && item.support === "OBSERVED_RELATIONSHIP"));
  const missing = browser({ level: "low" }).analyze(toCsv(rows.map(row => ({ ...row, impact_offset_mm: "" }))));
  assert.deepEqual(missing.coaching, []);
});

test("observed Swing Direction supports Club Path coaching without geometry model inputs", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, face_angle_deg: 0, club_path_deg: i < 5 ? -18 : 18,
    launch_direction_deg: i < 5 ? -7.5 : 7.5, swing_direction_deg: i < 5 ? -15 : 15,
    offline: "",
  }));
  const model = browser().analyze(toCsv(rows));
  assert.equal(model.audit.clubs[0].official.consistency.swing_direction.status, "FAIL");
  assert.deepEqual(coachingFactors(model), ["clubPath"]);
  const swing = model.coaching[0].evidence[0].geometry.find(item => item.field === "swingDirection");
  assert.ok(swing);
  assert.equal(swing.impactField, "clubPath");
  assert.equal(swing.basis, "OBSERVED_TOGETHER");
  assert.equal(swing.comparison.modeled, null);
  assert.deepEqual([swing.comparison.actual, swing.comparison.peer], [15, -15]);
});

test("three relevant factors can be distinguished by measured support when all launch readings vary", () => {
  const rows = satisfactory(10, "7 Iron").map((row, i) => ({
    ...row, carry: i < 5 ? 140 : 170, club_speed_mph: i < 5 ? 79 : 81,
    ball_speed_mph: i < 5 ? 105 : 115, launch_angle_deg: i < 5 ? 16 : 19,
    spin_rate_rpm: i < 5 ? 6200 : 5000, dynamic_loft_deg: i < 5 ? 21 : 23,
    attack_angle_deg: i < 5 ? -8 : -3, face_angle_deg: 0, club_path_deg: 0,
    face_reference: "local", offline: i / 10,
  }));
  const model = browser().analyze(toCsv(rows));
  assert.deepEqual(model.audit.coachingOptions.map(item => item.factor).sort(), ["attackAngle", "clubSpeed", "dynamicLoft"]);
  assert.deepEqual(coachingFactors(model), ["attackAngle", "clubSpeed"]);
  const speed = witnesses(model).find(item => item.why === "SPEED_CARRY");
  assert.ok(["launch", "speed", "spin"].every(field => speed.details.flightChanges[field] !== 0));
  const attack = witnesses(model).find(item => item.why === "SPIN_LOFT");
  assert.equal(attack.support, "MEASURED_RESPONSE");
  assert.equal(model.coachingBoundaries.length, 0);
});

test("an irreducible three-factor tie leaves a bilingual observation alongside the outcome", () => {
  const { context } = browser();
  context.options = ["faceAngle", "clubPath", "centeredness"].map(factor => ({
    club: "Driver", factor, priorityId: "p", comparisons: [], directions: [], findingIds: ["a"],
  }));
  const projected = JSON.parse(vm.runInContext("JSON.stringify(window.AnalysisReport.coachingFor([{ id: 'p' }], options))", context));
  assert.deepEqual(projected.coaching, []);
  const [boundary] = projected.coachingBoundaries;
  assert.deepEqual(boundary.factors, ["centeredness", "clubPath", "faceAngle"]);
  assert.equal(boundary.availableSlots, 2);
  assert.match(boundary.context.en, /Comparable evidence/);
  assert.match(boundary.context.zh, /證據相近/);
});

const production = settings => browser(settings, { historical: false });

test("production directly coaches a measured low-point pattern and strike consistency with good flight", async () => {
  const rows = satisfactory(9, "8 Iron").map((row, i) => ({
    ...row, carry: 145 + i / 10, height_ft: 80, attack_angle_deg: -5,
    low_point_distance: i % 2 ? .6 : .4, impact_offset_mm: i < 6 ? [-20, -4, 0, 3, 5, 18][i] : "",
    impact_height_mm: i < 6 ? [-25, -4, 0, 3, 6, 8][i] : "",
  }));
  const { analyze, context, document } = production();
  const model = analyze(toCsv(rows));
  assert.equal(context.PriorityDecision, undefined);
  assert.equal(context.ReverseCoaching, undefined);
  assert.deepEqual(model.focus.map(item => item.key), ["low_point", "contact"]);
  const group = model.clubs[0];
  assert.equal(group.technical.low_point.pattern, "OUTSIDE_REFERENCE");
  assert.equal(group.technical.low_point.consistency.status, "PASS");
  assert.equal(group.technical.impact_offset.pattern, "WITHIN_REFERENCE");
  assert.equal(group.technical.impact_offset.consistency.status, "FAIL");
  assert.match(model.focus[0].goal.en, /3–6\.5 in after the ball/);
  assert.match(model.focus[1].goal.en, /±10\.6 mm/);
  assert.match(model.focus[1].why.en, /6\/9/);
  assert.equal(group.charts.landing.accuracy.verdict, "pass");

  context.testFile = { name: "direct-focus.csv", type: "text/csv", text: async () => toCsv(rows) };
  await vm.runInContext("(async()=>{ $('file').onchange({target:{files:[testFile]}}); await uploadQueue; await $('go').onclick(); })()", context);
  const get = id => document.getElementById(id);
  assert.ok(get("err").classList.contains("hide"), get("err").textContent);
  assert.equal(get("p2").classList.contains("hide"), false);
  assert.match(get("weak").innerHTML, /data-focus="low_point"[\s\S]*data-focus="contact"/);
  assert.match(get("weak").innerHTML, /Current performance[\s\S]*Your goal/);
  assert.doesNotMatch(get("weak").innerHTML, /Priority 01|L[0-3]|unresolved/i);
  const cards = get("measurement-cards").innerHTML;
  assert.equal((cards.match(/class="measure-row"/g) ?? []).length, 3);
  assert.equal((cards.match(/class="measure-tile"/g) ?? []).length, 9);
  assert.match(cards,/Swing geometry measurements/);
  assert.equal(get("other-measurements").open,true);
  assert.match(get("disp").innerHTML, /<svg/);
  assert.match(get("flight").innerHTML, /<svg/);
});

test("production uses one focus for a single improvement or to maintain a good result", () => {
  const app = production();
  const rows = satisfactory(9, "7 Iron");
  const steady = app.analyze(toCsv(rows));
  assert.equal(steady.focus.length, 1);
  assert.match(steady.focus[0].title.en, /Maintain landing accuracy/);
  assert.equal(steady.focus[0].key, "landing");
  const varying = app.analyze(toCsv(rows.map((shot, i) => ({...shot, carry:i<4?162:198}))));
  assert.deepEqual(varying.focus.map(item=>item.key), ["carry"]);
  const insufficient = app.analyze(toCsv(rows.slice(0,2)));
  assert.deepEqual(insufficient.focus, []);
  assert.match(insufficient.notReady.en, /enough usable readings/);
});

test("production respects explicit intent, excludes suspect technical readings and preserves official checks", () => {
  const rows = satisfactory(10, "PW").map((row,i)=>({...row, spin_axis:6,launch_direction_deg:-1,
    low_point_distance: i === 0 ? 99 : 4, suspect_fields: i === 0 ? "low_point_distance" : "",
    impact_offset_mm:i<3?25:"", impact_height_mm:i<3?-25:""}));
  const app = production({mode:"specific",shape:"Draw"});
  const model = app.analyze(toCsv(rows));
  assert.equal(model.focus[0].key,"shape");
  const group = model.clubs[0];
  assert.equal(group.technical.low_point.pattern,"WITHIN_REFERENCE");
  assert.equal(group.technical.low_point.consistency.mean,4);
  assert.equal(group.technical.impact_offset.consistency.status,"INSUFFICIENT_DATA");
  assert.equal(model.audit.clubs[0].official.consistency.low_point.status,"FAIL");
  assert.equal(model.focus.some(item=>["low_point","contact"].includes(item.key)),false);
});

test("production CSV regression fixtures each get a measured focus and keep frozen assessments", async () => {
  const fixtures = [
    ["../9-iron-11-shots.csv"],["../shot-data-10-shots.csv","8 Iron"],
    ["./fixtures/7-iron-11-shots-6106-6116.csv","7 Iron"],["./fixtures/8-iron-10-shots.csv"],
    ["./fixtures/golf_5_hybrid_10_shots.csv"],["./fixtures/golf_8_iron_10_shots.csv"],
    ["./fixtures/golf_driver_10_shots.csv"],["./fixtures/unknown-club-11-shots.csv","PW"],
  ];
  for (const [file,club] of fixtures) {
    const csv = await readFile(new URL(file,import.meta.url),"utf8");
    const app = production({club});
    const model = app.analyze(csv);
    const old = browser({club}).analyze(csv);
    assert.deepEqual(model.audit.assessed,old.audit.assessed,file);
    assert.deepEqual(model.audit.ballFlight,old.audit.ballFlight,file);
    assert.deepEqual(model.audit.measurements,old.audit.decision.measurements,file);
    assert.ok(model.focus.length>=1&&model.focus.length<=2,file);
    assert.ok(model.focus.every(item=>["title","why","current","goal"].every(key=>item[key]?.en&&item[key]?.zh)),file);
    assert.deepEqual(app.analyze(csv).focus,model.focus,file);
  }
});
