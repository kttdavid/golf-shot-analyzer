import assert from "node:assert/strict";
import { arcGeometry, driverContact, ironLow } from "./fixtures/phase3b-evidence.mjs";

export function testPhase3b(vm, context) {
  const runInApp = vm.runInContext(`(input,settings)=>{
    level='low';hand=settings.hand;club=settings.club;mode=settings.shape||settings.height?'specific':'normal';
    shape=settings.shape;traj=settings.height;
    const {shots}=prepareShots(parseCsv(input));
    knowledge(shots,{outcomesOnly:true});
    const decision=phase3aDecision();
    const before=JSON.stringify(decision);
    const evidence=phase3bEvidence(decision);
    if(JSON.stringify(decision)!==before)throw Error('Evidence mutated the Phase 3A decision');
    const legacy=window.Phase3AReport.buildReport(decision,hand);
    const report=window.Phase3AReport.buildReport(decision,hand,evidence);
    drawPhase3A(decision);
    return JSON.parse(JSON.stringify({decision,evidence,legacy,report,html:$('weak').innerHTML}));
  }`, context);
  const csv = rows => {
    const columns = [...new Set(rows.flatMap(Object.keys))];
    return [columns.join(","), ...rows.map(row => columns.map(key => row[key] ?? "").join(","))].join("\n");
  };
  const run = (rows, settings = {}) => runInApp(csv(rows), { hand: "right", club: null, shape: null, height: null, ...settings });
  const selected = (result, dimension) => result.decision.priorities.find(item => item.dimension === dimension);
  const evidence = (result, dimension = "carry") => {
    const priority = selected(result, dimension);
    assert.ok(priority, "Expected selected " + dimension + " priority");
    return result.evidence[priority.id];
  };
  const assertFactor = (result, dimension, expected) => assert.equal(evidence(result, dimension).primary?.factor ?? null, expected);
  const geometry = (result, field, dimension = "carry") => evidence(result, dimension).geometry.find(item => item.field === field);
  const changed = (rows, edit) => rows.map((row, i) => ({ ...row, ...edit(row, i) }));
  const ids = result => result.decision.priorities.map(item => item.id);
  const verifyReport = result => {
    assert.deepEqual(Object.keys(result.evidence), ids(result), "One evidence result per selected Phase 3A priority");
    for (const { id, title, impact, impactDetails } of result.report.cards) {
      const old = result.legacy.cards.find(card => card.id === id);
      assert.deepEqual(title, old.title);
      assert.ok(result.html.includes(impact.en) && result.html.includes(impact.zh));
      for (const item of impactDetails) assert.ok(result.html.includes(item.en) && result.html.includes(item.zh));
    }
    assert.doesNotMatch(result.html, /practice plan|swing correction|drill/i);
  };
  const e1Fixture = driverContact();
  const e1 = run(e1Fixture.rows);
  assertFactor(e1, "carry", "contact");
  assert.deepEqual(evidence(e1).potential, []);
  const contact = evidence(e1).primary.isolated;
  assert.deepEqual(contact.map(item => item.affectedShot), [9, 10].sort((a, b) => String(a).localeCompare(String(b))));
  assert.equal(new Set(contact.map(item => item.baselineId)).size, 2);
  assert.match(e1.html, /Centeredness of contact/);
  assert.match(e1.html, /擊球點接近桿面中心的程度/);
  for (const entry of e1Fixture.provenance) {
    const row = e1Fixture.rows[entry.shot - 1];
    const angleAtStrike = entry.centreFaceDeg + Math.asin(row.impact_offset_mm / entry.modelRadiusMm) * 180 / Math.PI;
    assert.ok(Math.abs(angleAtStrike - row.face_angle_deg) < 1e-12);
  }
  const e2Fixture = driverContact(true);
  const e2 = run(e2Fixture.rows);
  assertFactor(e2, "carry", null);
  assert.deepEqual(evidence(e2).potential, ["contact", "club_speed"]);
  assert.match(e2.html, /Potential factors, unverified/);

  const e3Rows = ironLow("E3"), e4Rows = ironLow("E4"), e5Rows = ironLow("E5");
  const e3 = run(e3Rows, { height: "mid" });
  const e4 = run(e4Rows, { height: "mid" });
  const e5 = run(e5Rows, { height: "mid" });
  for (const [result, expected] of [[e3, "A"], [e4, "B"], [e5, "B"]]) {
    assertFactor(result, "carry", null);
    assert.deepEqual(evidence(result).potential, ["aoa", "dyn_loft"]);
    const low = geometry(result, "low_point");
    assert.equal(low?.level, expected);
    assert.equal(low.comparisons.length, expected === "A" ? 2 : 1);
    assert.equal(geometry(result, "swing_radius"), undefined);
    assert.match(result.html, expected === "A" ? /A 級 · 重複觀察/ : /B 級 · 單球初步線索/);
  }
  // Verify the independently stated projection of path and horizontal low point for the fixture.
  const radians = angle => angle * Math.PI / 180;
  for (const row of [...e3Rows, ...e4Rows]) {
    const vsp = radians(row.swing_plane_deg);
    const sinPhase = Math.sin(radians(row.attack_angle_deg)) / Math.sin(vsp);
    const cosPhase = Math.sqrt(1 - sinPhase ** 2);
    const sd = radians(row.swing_direction_deg);
    const calculatedPath = (sd + Math.atan2(-Math.cos(vsp) * sinPhase, cosPhase)) * 180 / Math.PI;
    const calculatedLow = -row.swing_radius_in * (sinPhase * Math.cos(sd) + (1 - cosPhase) * Math.cos(vsp) * Math.sin(sd));
    assert.ok(Math.abs(calculatedPath - row.club_path_deg) < .0001);
    assert.ok(Math.abs(calculatedLow - row.low_point_distance_in) < .0001);
  }
  for (const result of [e1, e2, e3, e4, e5]) verifyReport(result);

  const missingContact = changed(e1Fixture.rows, () => ({ impact_height_mm: null }));
  const missingStrike = run(missingContact);
  assertFactor(missingStrike, "carry", null);
  assert.ok(!evidence(missingStrike).potential.includes("contact"));
  const ballOnly = run(e1Fixture.rows.map(({ shot, club, carry, offline, height_ft, ball_speed_mph, launch_angle_deg }) => ({
    shot, club, carry, offline, height_ft, ball_speed_mph, launch_angle_deg,
  })));
  assertFactor(ballOnly, "carry", null);
  assert.deepEqual(evidence(ballOnly).potential, []);
  assertFactor(run(changed(e1Fixture.rows, () => ({ face_angle_reference: null }))), "carry", null);
  assertFactor(run(changed(e1Fixture.rows, (row, i) => ({ suspect_fields: i === 9 ? "club_speed_mph" : "" }))), "carry", null);
  const reused = changed(e1Fixture.rows, (row, i) => ({ club_speed_mph: i > 0 && i < 8 ? 108.5 : 108 }));
  assertFactor(run(reused), "carry", null);

  const conflict = changed(e4Rows, (row, i) => i === 9 ? { swing_direction_deg: 9, low_point_distance_in: -8 } : {});
  assert.equal(geometry(run(conflict, { height: "mid" }), "low_point"), undefined);
  const signedMismatch = changed(e4Rows, (row, i) => i === 9 ? { swing_direction_deg: 9 } : {});
  assert.equal(geometry(run(signedMismatch, { height: "mid" }), "low_point"), undefined);
  const unrelated = changed(e4Rows, (row, i) => i === 9 ? { low_point_distance_in: e4Rows[0].low_point_distance_in } : {});
  assert.equal(geometry(run(unrelated), "low_point"), undefined);
  const radiusOnly = changed(e4Rows, (row, i) => i === 9 ? { ...arcGeometry(-3.4, .1), swing_radius_in: 4 } : {});
  assert.equal(geometry(run(radiusOnly), "swing_radius"), undefined);
  const unmarkedRadius = run(changed(e5Rows, () => ({ swing_radius_source: null })), { height: "mid" });
  assert.equal(geometry(unmarkedRadius, "swing_radius"), undefined, "Uncontrolled Low Point changes cannot corroborate radius");
  assert.equal(geometry(unmarkedRadius, "low_point")?.level, "B");

  const equivalentUnits = changed(e3Rows, row => ({
    offline: null, offline_ft: row.offline * 3, low_point_distance_in: row.low_point_distance_in + " A",
    impact_offset_mm: row.impact_offset_mm + " T",
  }));
  assert.deepEqual(run(equivalentUnits, { height: "mid" }).evidence, e3.evidence);
  const mirroredFields = ["launch_direction_deg", "spin_axis_deg", "offline", "face_angle_deg", "club_path_deg", "swing_direction_deg"];
  const mirrored = changed(e3Rows, row => Object.fromEntries(mirroredFields.map(field => [field, -row[field]])));
  assert.deepEqual(run(mirrored.reverse(), { height: "mid", hand: "left" }).evidence, e3.evidence);
  assert.deepEqual(run([...e1Fixture.rows].reverse()).evidence, e1.evidence);

  const speedOnly = changed(e2Fixture.rows, () => ({ impact_offset_mm: 0 }));
  assertFactor(run(speedOnly), "carry", "club_speed");
  const loftOnly = changed(e3Rows, () => arcGeometry(-3.4, .1));
  assertFactor(run(loftOnly), "carry", "dyn_loft");
  const attackOnly = changed(e3Rows, () => ({ dynamic_loft_deg: 24.8 }));
  assertFactor(run(attackOnly), "carry", "aoa");

  // Hold the model's horizontal Low Point fixed while isolating a geometry change.
  function fixedLowPoint(vsp, radius) {
    let descending = -20, shallow = 0;
    for (let i = 0; i < 30; i++) {
      const attack = (descending + shallow) / 2;
      if (arcGeometry(attack, .1, vsp, radius).low_point_distance_in > 5.8) descending = attack;
      else shallow = attack;
    }
    return { ...arcGeometry(shallow, .1, vsp, radius), low_point_distance_in: 5.8 };
  }
  const planeClue = run(changed(e3Rows, (row, i) => fixedLowPoint(i < 8 ? 48 : 69, 51.2)));
  assert.equal(geometry(planeClue, "swing_plane")?.level, "A");
  assert.equal(geometry(planeClue, "swing_radius"), undefined);
  const radiusClue = run(changed(e3Rows, (row, i) => fixedLowPoint(60, i < 8 ? 51.2 : 39)));
  assert.equal(geometry(radiusClue, "swing_radius")?.level, "A");
  assert.equal(geometry(radiusClue, "swing_plane"), undefined);

  const directionBase = changed(e1Fixture.rows, (row, i) => ({
    carry: 247 + i, offline: 0, height_ft: 101, ball_speed_mph: 160,
    impact_offset_mm: 0, spin_axis_deg: .2, launch_direction_deg: 0, face_angle_deg: .2, club_path_deg: .1,
    ...arcGeometry(2, .1, 49, 54),
  }));
  const faceOnly = changed(directionBase, (row, i) => i < 8 ? {} : ({
    face_angle_deg: 4.5, launch_direction_deg: 3.6, spin_axis_deg: 7, offline: 27,
  }));
  assertFactor(run(faceOnly), "landing", "face_angle");
  const pathOnly = changed(directionBase, (row, i) => i < 8 ? {} : ({
    ...arcGeometry(2, -6, 49, 54), launch_direction_deg: -.6, spin_axis_deg: 15, offline: 23,
  }));
  const pathResult = run(pathOnly);
  assertFactor(pathResult, "landing", "path");
  assert.equal(geometry(pathResult, "swing_dir", "landing").level, "A");
  const pathsConflict = changed(pathOnly, (row, i) => i < 8 ? {} : ({ face_to_path_deg: -6 }));
  assertFactor(run(pathsConflict), "landing", null);
  const outlyingControls = changed(directionBase, row => ({
    club: "PW", launch_direction_deg: row.shot > 8 ? 3.6 : 0, offline: row.shot > 8 ? 27 : 0,
    face_angle_deg: row.shot > 8 ? 4.5 : .2,
  }));
  assertFactor(run(outlyingControls), "landing", null);

  const routes = Array.from({ length: 10 }, (_, i) => ({
    shot: i + 1, club: "Driver", carry: 246 + i, club_speed: 105, height_ft: 102,
    offline: i < 5 ? -4 : 4, launch_dir: i < 5 ? 1.8 : -1.8, spin_axis: i < 5 ? -8.5 : 8.5,
  }));
  const repeat = run(routes);
  assertFactor(repeat, "repeatability", null);
  assert.deepEqual(evidence(repeat, "repeatability").geometry, []);
  assert.equal(repeat.decision.clubs[0].assessments.landingAccuracy.onTarget, 10);

  const spinRoutes = changed(directionBase, (row, i) => ({
    offline: i < 5 ? 5 : -6, launch_direction_deg: i < 5 ? .7 : 1.6,
    spin_axis_deg: i < 5 ? 1.2 : -10, face_angle_deg: i < 5 ? .2 : 1.2,
  }));
  assertFactor(run(spinRoutes), "repeatability", null);
  const wrongCurve = changed(directionBase, (row, i) => ({
    ...arcGeometry(2, 4, 49, 54),
    launch_direction_deg: i < 6 ? 2 : 1.6, spin_axis_deg: i < 6 ? -6 : 6,
    face_angle_deg: i < 6 ? 1 : .6,
  }));
  assertFactor(run(wrongCurve, { shape: "Draw" }), "shape", null);

  const eResults = [e1, e2, e3, e4, e5].map((result, index) => ({
    case: "E" + (index + 1), priorities: result.decision.priorities.map(({ dimension, id }) => ({
      dimension, factor: result.evidence[id].primary?.factor ?? "Not Determined",
      potential: result.evidence[id].potential,
      geometry: result.evidence[id].geometry.map(({ field, level, comparisons }) => ({
        field, level, pairs: comparisons.map(({ baselineShot, affectedShot }) => [baselineShot, affectedShot]),
      })),
    })),
  }));
  console.log("Phase 3B synthetic QA", JSON.stringify(eResults));
  console.log("Phase 3B E1 before/after", JSON.stringify({
    before: e1.legacy.cards[0].impact, after: e1.report.cards[0].impact, examples: e1.report.cards[0].impactDetails,
  }));
}
