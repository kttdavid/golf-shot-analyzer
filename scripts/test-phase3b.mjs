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
    const beforeEvidence=JSON.stringify(evidence);
    if(JSON.stringify(decision)!==before)throw Error('Evidence mutated the Phase 3A decision');
    const legacy=window.Phase3AReport.buildReport(decision,hand);
    const report=phase3aReport(decision,evidence);
    drawPhase3A(decision);
    if(JSON.stringify(decision)!==before || JSON.stringify(evidence)!==beforeEvidence)throw Error('Report mutated scientific decisions');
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
  const recommendations = (result, dimension = "carry") => evidence(result, dimension).recommendations
    .map(({ factor, direction, consistency, provisional }) => ({ factor, direction, consistency, provisional }));
  const geometry = (result, field, dimension = "carry") => evidence(result, dimension).geometry.find(item => item.field === field);
  const changed = (rows, edit) => rows.map((row, i) => ({ ...row, ...edit(row, i) }));
  const ids = result => result.decision.priorities.map(item => item.id);
  const verifyReport = result => {
    assert.deepEqual(Object.keys(result.evidence), ids(result), "One evidence result per selected Phase 3A priority");
    assert.equal((result.html.match(/data-report-en="Your Ball Flight"/g) ?? []).length, ids(result).length);
    for (const { id, title, player, impact, impactDetails, impactRelationships, impactNotes } of result.report.cards) {
      const old = result.legacy.cards.find(card => card.id === id);
      assert.deepEqual(title, old.title);
      assert.ok(result.html.includes(impact.en) && result.html.includes(impact.zh));
      for (const item of [...impactDetails, ...impactRelationships, ...impactNotes]) {
        assert.ok(result.html.includes(item.en) && result.html.includes(item.zh), item.en);
      }
      assert.ok(player.measurements.length >= 1 && player.measurements.length <= 2);
      const copy = [player.flight, ...player.measurements, player.nextGoal,
        ...[...player.recommendations, ...player.monitoring].flatMap(item => [item.label, item.direction])];
      for (const item of copy) assert.ok(result.html.includes(item.en) && result.html.includes(item.zh));
    }
    assert.match(result.html, /<details class="more-impact"><summary>.*Technical analysis/);
    assert.doesNotMatch(result.html.split("<details")[0], /Primary Impact Factor|Not Determined/);
    assert.doesNotMatch(result.html, /practice plan|swing correction|drill/i);
  };
  const e1Fixture = driverContact();
  const e1 = run(e1Fixture.rows);
  assertFactor(e1, "carry", "contact");
  assert.deepEqual(evidence(e1).supported, ["contact"]);
  const contact = evidence(e1).primary.isolated;
  assert.deepEqual(contact.map(item => item.affectedShot), [9, 10].sort((a, b) => String(a).localeCompare(String(b))));
  assert.equal(new Set(contact.map(item => item.baselineId)).size, 2);
  assert.deepEqual(recommendations(e1), [{ factor: "contact", direction: "STABILIZE", consistency: true, provisional: false }]);
  assert.match(e1.html, /Improve strike location consistency/);
  assert.match(e1.html, /提高擊球位置的一致性/);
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
  assert.deepEqual(evidence(e2).supported, ["contact", "club_speed"]);
  assert.equal(evidence(e2).uncertainty, "COMPETING_FACTORS");
  assert.match(e2.html, /Evidence-Supported Relationships/);
  assert.match(e2.html, /moved together in the same comparison/);
  assert.match(e2.html, /在同一組對照/);
  assert.deepEqual(new Set(recommendations(e2).map(item => item.factor)), new Set(["contact", "club_speed"]));
  const alternateResponse = structuredClone(e2.evidence);
  const speed = alternateResponse[e2.decision.priorities[0].id].factors.find(item => item.factor === "club_speed");
  for (const comparison of speed.comparisons) {
    comparison.responses = ["launch_dir"];
  }
  const makeReport = vm.runInContext("(decision, evidence) => phase3aReport(decision, evidence)", context);
  const otherChannels = makeReport(e2.decision, alternateResponse).cards[0];
  assert.ok(otherChannels.impactNotes.some(item => item.en.includes("different ball-flight responses")));
  assert.ok(otherChannels.impactNotes.every(item => !item.en.includes("moved together")));

  const e3Rows = ironLow("E3"), e4Rows = ironLow("E4"), e5Rows = ironLow("E5");
  const e3 = run(e3Rows, { height: "mid" });
  const e4 = run(e4Rows, { height: "mid" });
  const e5 = run(e5Rows, { height: "mid" });
  for (const [result, expected] of [[e3, "A"], [e4, "B"], [e5, "B"]]) {
    assertFactor(result, "carry", null);
    assert.deepEqual(evidence(result).supported, ["aoa", "dyn_loft"]);
    const low = geometry(result, "low_point");
    assert.equal(low?.level, expected);
    assert.equal(low.comparisons.length, expected === "A" ? 2 : 1);
    assert.equal(geometry(result, "swing_radius"), undefined);
    assert.match(result.html, expected === "A" ? /A 級 · 重複觀察/ : /B 級 · 單球初步線索/);
    assert.deepEqual(new Set(recommendations(result, "height").map(item => item.factor)), new Set(["aoa", "dyn_loft"]));
    assert.ok(recommendations(result, "height").every(item => expected === "A"
      ? item.direction === "STABILIZE" && !item.provisional : item.direction === "MONITOR" && item.provisional));
  }
  assert.equal(e3.decision.findings.some(item => item.type === "PATTERN_PROBLEM" && item.dimension === "height"), false);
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
  assert.ok(!evidence(missingStrike).supported.includes("contact"));
  assert.ok(evidence(missingStrike).factors.find(item => item.factor === "contact").observed.length > 0);
  assert.doesNotMatch(missingStrike.html, /Vertical strike spot/);
  const ballOnly = run(e1Fixture.rows.map(({ shot, club, carry, offline, height_ft, ball_speed_mph, launch_angle_deg }) => ({
    shot, club, carry, offline, height_ft, ball_speed_mph, launch_angle_deg,
  })));
  assertFactor(ballOnly, "carry", null);
  assert.deepEqual(evidence(ballOnly).supported, []);
  assert.deepEqual(recommendations(ballOnly), []);
  assert.match(ballOnly.html, /Keep each measured carry within ±5%/);
  verifyReport(ballOnly);
  const lowDriver = run(changed(e1Fixture.rows, (row, i) => ({
    height_ft: 12 + i % 2, club_speed_mph: 100, dynamic_loft_deg: null, attack_angle_deg: null,
    impact_offset_mm: null, impact_height_mm: null, ball_speed_mph: null,
  })));
  assertFactor(lowDriver, "carry", null);
  const lowDriverPlayer = lowDriver.report.cards.find(card => card.id === selected(lowDriver, "carry").id).player;
  assert.equal(lowDriverPlayer.recommendations.length, 0);
  assert.match(lowDriverPlayer.nextGoal.en, /within ±5%.*club-speed height reference.*87 ft/);
  assert.match(lowDriverPlayer.nextGoal.zh, /高度參考.*87 呎/);
  verifyReport(lowDriver);
  assertFactor(run(changed(e1Fixture.rows, () => ({ face_angle_reference: null }))), "carry", null);
  assertFactor(run(changed(e1Fixture.rows, (row, i) => ({ suspect_fields: i === 9 ? "club_speed_mph" : "" }))), "carry", null);
  const reused = changed(e1Fixture.rows, (row, i) => ({ club_speed_source: i > 0 && i < 8 ? "suspect" : "" }));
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

  const unexplainedSpeedLoss = changed(e2Fixture.rows, () => ({ impact_offset_mm: 0 }));
  const speedOnly = changed(unexplainedSpeedLoss, (row, i) => i < 8 ? {} : ({
    ball_speed_mph: i === 8 ? 151.9 : 153.3,
  }));
  assertFactor(run(unexplainedSpeedLoss), "carry", null);
  assert.equal(evidence(run(unexplainedSpeedLoss)).uncertainty, "UNEXPLAINED_SPEED_RESPONSE");
  assertFactor(run(speedOnly), "carry", "club_speed");
  const loftOnly = changed(e3Rows, () => arcGeometry(-3.4, .1));
  assertFactor(run(loftOnly), "carry", "dyn_loft");
  const attackOnly = changed(e3Rows, () => ({ dynamic_loft_deg: 24.8 }));
  assertFactor(run(attackOnly), "carry", "aoa");

  const lowPattern = changed(ironLow("E3"), (row, i) => ({
    ...arcGeometry(-3.4, .1), carry: 158 + i * .4, dynamic_loft_deg: i < 8 ? 16 : 24.8,
    launch_angle_deg: i < 8 ? 12 : 18.7, height_ft: i < 8 ? 58 + i % 3 : 89 + i % 2,
  }));
  const directionalPattern = run(lowPattern, { height: "mid" });
  assert.ok(directionalPattern.decision.findings.some(item => item.type === "PATTERN_PROBLEM" && item.dimension === "height"));
  assert.deepEqual(recommendations(directionalPattern, "height"), [{ factor: "dyn_loft", direction: "INCREASE",
    consistency: false, provisional: false }]);
  assert.match(directionalPattern.html, /Increase dynamic loft/);
  assert.match(directionalPattern.html, /提高動態仰角/);
  assert.equal(evidence(directionalPattern, "height").coverage.successful, 2);
  assert.equal(evidence(directionalPattern, "height").recommendations[0].kind, "COMPARISON_SUPPORTED");
  const broadPattern = changed(lowPattern, (row, i) => i >= 8 ? {} : ({
    dynamic_loft_deg: 10 + i, launch_angle_deg: 7 + i, height_ft: 43 + i * 3,
  }));
  const combined = run(broadPattern, { height: "mid" });
  assert.deepEqual(recommendations(combined, "height"), [{ factor: "dyn_loft", direction: "INCREASE",
    consistency: true, provisional: false }]);
  assert.match(combined.html, /Increase dynamic loft and improve its consistency/);
  assert.match(combined.html, /提高動態仰角，並提高一致性/);
  const unexplainedLow = run(changed(lowPattern, () => ({ dynamic_loft_deg: null, attack_angle_deg: null })), { height: "mid" });
  assert.deepEqual(recommendations(unexplainedLow, "height"), []);
  assert.equal(evidence(unexplainedLow, "height").method, "RELATIVE");
  assert.match(unexplainedLow.html, /raise apex toward the lower edge.*75 ft at the recorded club speeds/);
  assert.match(unexplainedLow.html, /彈道最高點提高至接近所選高度區間的下限/);
  verifyReport(unexplainedLow);

  // The two successful shots have usable strike data but lack the readings needed
  // to compare loft. Closer misses can inform loft without establishing Primary.
  const completeHeightPeers = changed(lowPattern, (row, i) => ({
    club_speed_mph: 80, ball_speed_mph: 113, impact_offset_mm: 0, impact_height_mm: 0,
    height_ft: i < 4 ? 45 : i < 8 ? 63 : 90,
    launch_angle_deg: i < 4 ? 8 : i < 8 ? 14 : 18.7,
    dynamic_loft_deg: i < 4 ? 10 : i < 8 ? 19 : 24.8,
  }));
  const completeHeight = run(completeHeightPeers, { height: "mid" });
  assert.deepEqual(evidence(completeHeight, "height").supported, ["dyn_loft"]);
  assert.equal(evidence(completeHeight, "height").factors.find(item => item.factor === "dyn_loft").comparisons.length, 2);
  assert.equal(evidence(completeHeight, "height").recommendations[0].kind, "COMPARISON_SUPPORTED");
  verifyReport(completeHeight);
  for (const missing of ["dynamic_loft_deg", "launch_angle_deg"]) {
    const rows = changed(completeHeightPeers, (row, i) => i < 8 ? {} : { [missing]: null });
    const partial = run(rows, { height: "mid" });
    const height = evidence(partial, "height");
    assert.deepEqual(partial.decision.priorities, completeHeight.decision.priorities);
    assert.deepEqual(partial.decision.findings.filter(item => item.dimension === "height" || item.dimension === "apex"),
      completeHeight.decision.findings.filter(item => item.dimension === "height" || item.dimension === "apex"));
    assert.deepEqual(height.supported, ["dyn_loft"]);
    assert.equal(height.primary, null);
    assert.equal(height.recommendations[0].kind, "TARGET_GUIDED");
    assert.equal(height.recommendations[0].direction, "INCREASE");
    const loft = height.factors.find(item => item.factor === "dyn_loft");
    assert.deepEqual(loft.isolated, []);
    assert.equal(loft.comparisons.length, 4);
    assert.equal(new Set(loft.comparisons.map(item => item.baselineId)).size, 4);
    assert.ok(loft.comparisons.every(item => item.affectedShot <= 4 && item.baselineShot >= 5 && item.baselineShot <= 8));
    assert.match(partial.html, /Target-guided.*closer shots that still missed the goal/);
    assert.match(partial.html, /依球路目標判斷。.*較接近目標但仍未達標/);
    assert.deepEqual(run([...rows].reverse(), { height: "mid" }).evidence, partial.evidence);
    verifyReport(partial);
  }
  const exactNoOnGoal = changed(completeHeightPeers, (row, i) => i < 8 ? {} : ({
    height_ft: 63, launch_angle_deg: 14, dynamic_loft_deg: 19,
  }));
  const exactNoOnGoalResult = evidence(run(exactNoOnGoal, { height: "mid" }), "height");
  assert.equal(exactNoOnGoalResult.primary, null);
  assert.equal(exactNoOnGoalResult.coverage.successful, 0);
  assert.equal(exactNoOnGoalResult.recommendations[0].kind, "TARGET_GUIDED");
  assert.equal(exactNoOnGoalResult.recommendations[0].direction, "INCREASE");

  const mixedReferences = run(changed(completeHeightPeers, (row, i) => i < 8 ? {} : ({
    height_ft: 95, club_speed_mph: 85, ball_speed_mph: 120, dynamic_loft_deg: null,
  })), { height: "mid" });
  const mixedHeight = evidence(mixedReferences, "height");
  assert.equal(mixedHeight.method, "MIXED");
  assert.equal(mixedHeight.primary, null);
  assert.deepEqual(mixedHeight.recommendations.map(({ factor, kind }) => [factor, kind]), [
    ["dyn_loft", "TARGET_GUIDED"], ["club_speed", "COMPARISON_SUPPORTED"],
  ]);
  assert.match(mixedReferences.html, /Dynamic loft · Target-guided/);
  assert.match(mixedReferences.html, /Club speed · Comparison-supported/);
  verifyReport(mixedReferences);
  console.log("Phase 3B coverage QA: partial loft and launch references, complete references, mixed methods, no on-goal shots, and bilingual outcome-only fallback passed.");

  const oneOnGoal = changed(lowPattern, (row, i) => i !== 8 ? {} : ({
    height_ft: 59, launch_angle_deg: 12, dynamic_loft_deg: 16,
  }));
  const oneReference = run(oneOnGoal, { height: "mid" });
  assert.equal(evidence(oneReference, "height").coverage.successful, 1);
  assert.equal(evidence(oneReference, "height").method, "TARGET_GUIDED");
  assertFactor(oneReference, "height", null);
  assert.equal(evidence(oneReference, "height").recommendations[0]?.kind, "PRELIMINARY");
  verifyReport(oneReference);

  const noOnGoal = changed(lowPattern, (row, i) => ({
    height_ft: i < 5 ? 45 : 63, launch_angle_deg: i < 5 ? 8 : 14,
    dynamic_loft_deg: i < 5 ? 10 : 19, ball_speed_mph: 113,
  }));
  const closerMisses = run(noOnGoal, { height: "mid" });
  const closerHeight = evidence(closerMisses, "height");
  assert.equal(closerHeight.coverage.successful, 0);
  assert.equal(closerHeight.coverage.betterMisses, 5);
  assert.equal(closerHeight.recommendations[0]?.kind, "TARGET_GUIDED");
  assert.equal(closerHeight.recommendations[0]?.direction, "INCREASE");
  assert.equal(closerHeight.target.minEdge, 75);
  assertFactor(closerMisses, "height", null);
  assert.match(closerMisses.html, /closer shots that still missed the goal/);
  assert.match(closerMisses.html, /較接近目標但仍未達標/);
  verifyReport(closerMisses);
  assert.deepEqual(run([...noOnGoal].reverse(), { height: "mid" }).evidence, closerMisses.evidence);

  const uniformLow = changed(noOnGoal, (row, i) => ({
    height_ft: 59 + i % 2, launch_angle_deg: 12, dynamic_loft_deg: 16,
  }));
  for (const rows of [uniformLow, changed(uniformLow, () => ({ ball_speed_mph: null, dynamic_loft_deg: null }))]) {
    const fallback = run(rows, { height: "mid" });
    const result = evidence(fallback, "height");
    assert.equal(result.coverage.successful, 0);
    assert.equal(result.coverage.betterMisses, 0);
    assert.equal(result.target.count, 10);
    assert.ok(result.recommendations.length === 0 && result.primary === null);
    assert.ok(fallback.decision.findings.some(item => item.type === "PATTERN_PROBLEM" && item.dimension === "height"
      && item.shotIds.length === 10));
    assert.match(fallback.html, /raise apex toward the lower edge.*75 ft at the recorded club speeds/);
    assert.match(fallback.html, /彈道最高點提高至接近所選高度區間的下限/);
    verifyReport(fallback);
  }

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
  const planeClue = run(changed(e3Rows, (row, i) => fixedLowPoint(i < 8 ? 48 : 69, 39.5)));
  assert.equal(geometry(planeClue, "swing_plane")?.level, "A");
  assert.equal(geometry(planeClue, "swing_radius"), undefined);
  const radiusClue = run(changed(e3Rows, (row, i) => fixedLowPoint(60, i < 8 ? 39.5 : 39)));
  assert.equal(geometry(radiusClue, "swing_radius")?.level, "A");
  assert.equal(geometry(radiusClue, "swing_plane"), undefined);
  const implausibleRadius = run(changed(e3Rows, (row, i) => ({ ...fixedLowPoint(60, i < 8 ? 39.5 : 38),
    ...(i >= 8 ? { swing_radius_in: 4 } : {}),
  })));
  assert.equal(geometry(implausibleRadius, "swing_radius"), undefined);
  assert.equal(evidence(implausibleRadius).withheldRadius.length, 2);
  assert.match(implausibleRadius.html, /swing-radius reading outside the club reference/);
  assert.equal(evidence(e5).withheldRadius[0]?.reason, "UNRELIABLE_READING");

  const directionBase = changed(e1Fixture.rows, (row, i) => ({
    carry: 247 + i, offline: 0, height_ft: 101, ball_speed_mph: 160,
    impact_offset_mm: 0, spin_axis_deg: .2, launch_direction_deg: 0, face_angle_deg: .2, club_path_deg: .1,
    ...arcGeometry(2, .1, 49, 54),
  }));
  const faceOnly = changed(directionBase, (row, i) => i < 8 ? {} : ({
    face_angle_deg: 4.5, launch_direction_deg: 3.6, spin_axis_deg: 7, offline: 27,
  }));
  assertFactor(run(faceOnly), "landing", "face_angle");
  const opposite = run(changed(faceOnly, (row, i) => i !== 9 ? {} : ({
    face_angle_deg: -4.5, launch_direction_deg: -3.6, spin_axis_deg: -7, offline: -27,
  })));
  const mixed = structuredClone(opposite.evidence);
  const landing = mixed[selected(opposite, "landing").id];
  const displayItem = selected(opposite, "landing");
  const [right, left] = [1, -1].map(side => displayItem.details.misses.find(miss => miss.side === side));
  const pairs = [right, left].map(miss => {
    const sample = landing.measured.find(item => item.affectedId === miss.id);
    return { ...sample, responses: ["spin_axis"] };
  });
  landing.primary = null;
  landing.uncertainty = "COMPETING_FACTORS";
  landing.factors.find(item => item.factor === "face_angle").comparisons = [pairs[0]];
  landing.factors.find(item => item.factor === "path").comparisons = [pairs[1]];
  const separate = makeReport(opposite.decision, mixed).cards.find(card => card.id === displayItem.id);
  assert.ok(separate.impactNotes.some(item => item.en.includes("separate shot comparisons") && item.zh.includes("不同的球次對照")));
  assert.ok(separate.impactNotes.every(item => !item.en.includes("moved together")));
  assert.match(separate.impactRelationships[0].en, /Face angle.*right/);
  assert.match(separate.impactRelationships[1].en, /Club path.*left/);

  const normalDraw = run(changed(directionBase, (row, i) => ({
    carry: i < 9 ? 250 + i : 195, launch_direction_deg: .9, spin_axis_deg: -4, offline: 2,
  })));
  assert.equal(normalDraw.decision.clubs[0].assessments.pattern.counts.Draw, 10);
  assert.ok(normalDraw.decision.priorities.some(item => item.dimension === "carry"));
  assert.doesNotMatch(normalDraw.html, /intended Straight|直球目標/);

  const leftPattern = run(changed(directionBase, (row, i) => ({
    launch_direction_deg: -3, spin_axis_deg: -8, face_angle_deg: -3.5, club_path_deg: -.3,
    offline: i < 2 ? -4 : -30,
  })));
  const leftPlayer = leftPattern.report.cards.find(card => card.id === selected(leftPattern, "landing").id).player;
  assert.match(leftPlayer.flight.en, /8 of 10.*on the left/);
  assert.ok(leftPlayer.measurements.some(item => /recorded face angle.*club path/.test(item.en)));
  assert.equal(leftPlayer.recommendations.length, 0);
  verifyReport(leftPattern);

  const nineFade = run(changed(directionBase.slice(0, 9), (row, i) => ({
    height_ft: 104, launch_direction_deg: -.7, spin_axis_deg: 3, face_angle_deg: i === 8 ? 1.5 : -.8,
    club_path_deg: -2.4, offline: i < 7 ? 4 : 21,
  })), { shape: "Fade", height: "mid" });
  const nineAssessment = nineFade.decision.clubs[0].assessments;
  assert.equal(nineAssessment.goalMatch.matched, 9);
  assert.equal(nineAssessment.goalMatch.status, "match");
  assert.equal(nineAssessment.heightGoal.status, "match");
  assert.equal(evidence(nineFade, "landing").uncertainty, "INCOMPATIBLE_LAUNCH");
  assert.equal(nineFade.report.cards.find(card => card.id === selected(nineFade, "landing").id).player.recommendations.length, 0);
  assert.match(nineFade.html, /remaining landing misses.*±5%/);
  verifyReport(nineFade);
  const implausibleFace = changed(faceOnly, (row, i) => i < 8 ? {} : ({ launch_direction_deg: 35, offline: 179 }));
  const implausible = run(implausibleFace);
  const implausibleLanding = evidence(implausible, "landing");
  assert.deepEqual(implausibleLanding.supported, []);
  assert.deepEqual(implausibleLanding.recommendations, []);
  assertFactor(implausible, "landing", null);
  assert.equal(implausibleLanding.uncertainty, "INCOMPATIBLE_LAUNCH");
  assert.match(implausible.html, /Face angle 4\.5°, Club path 0\.1°, Start direction 35°/);
  verifyReport(implausible);
  const mirroredImplausible = changed(implausibleFace, row => Object.fromEntries(mirroredFields.map(field => [field, -row[field]])));
  assert.deepEqual(run(mirroredImplausible.reverse(), { hand: "left" }).evidence, implausible.evidence);

  const allRight = changed(directionBase, () => ({ face_angle_deg: 4.5, launch_direction_deg: 3.6, spin_axis_deg: .2, offline: 10 }));
  const forward = run(allRight, { shape: "Straight" });
  const forwardPriority = forward.decision.priorities.find(item => item.dimension === "start" || item.dimension === "shape");
  assert.ok(forwardPriority);
  const forwardEvidence = evidence(forward, forwardPriority.dimension);
  assert.equal(forwardEvidence.target.count, 10);
  assert.equal(forwardEvidence.coverage.successful, 0);
  assert.equal(forwardEvidence.recommendations[0]?.factor, "face_angle");
  assert.equal(forwardEvidence.recommendations[0]?.direction, "TOWARD_START_GOAL");
  assert.equal(forwardEvidence.recommendations[0]?.kind, "TARGET_GUIDED");
  assert.equal(forwardEvidence.primary, null);
  assert.match(forward.html, /bring the start line within ±0\.5°/);
  assert.match(forward.html, /讓起飛方向回到目標線 ±0\.5° 內/);
  verifyReport(forward);
  const mirroredTarget = changed(allRight, row => Object.fromEntries(mirroredFields.map(field => [field, -row[field]])));
  const mirroredForward = run(mirroredTarget.reverse(), { hand: "left", shape: "Straight" });
  assert.deepEqual(mirroredForward.evidence, forward.evidence);
  assert.match(mirroredForward.html, /Local face angle -4\.5°/);
  const unknownLocal = run(changed(allRight, () => ({ face_angle_reference: "face_center", impact_offset_mm: 13 })), { shape: "Straight" });
  assert.ok(Object.values(unknownLocal.evidence).every(item => item.recommendations.length === 0));
  const noPath = run(changed(allRight, () => ({ club_path_deg: null })), { shape: "Straight" });
  assert.ok(Object.values(noPath.evidence).every(item => item.recommendations.length === 0));
  assert.match(noPath.html, /Next Session Goal/);
  const nearRight = run(changed(allRight, () => ({ face_angle_deg: .9, launch_direction_deg: .7, offline: 3 })), { shape: "Straight" });
  assert.ok(nearRight.decision.priorities.some(item => item.dimension === "shape"));
  assert.ok(Object.values(nearRight.evidence).every(item => item.recommendations.length === 0));
  const unrelatedStartGoal = run(changed(e1Fixture.rows, () => ({
    launch_direction_deg: 3.6, face_angle_deg: 4.5, club_path_deg: .1, spin_axis_deg: .2,
    impact_offset_mm: null, ball_speed_mph: null, offline: 5,
  })), { shape: "Straight" });
  assert.ok(unrelatedStartGoal.decision.findings.some(item => item.type === "PATTERN_PROBLEM"
    && ["start", "shape"].includes(item.dimension)));
  const unrelatedCarry = evidence(unrelatedStartGoal, "carry");
  assert.equal(unrelatedCarry.target, null);
  assert.deepEqual(unrelatedCarry.recommendations, []);
  assert.match(unrelatedStartGoal.report.cards.find(card => card.id === selected(unrelatedStartGoal, "carry").id).player.nextGoal.en,
    /Keep each measured carry within ±5%/);
  verifyReport(unrelatedStartGoal);
  const pathOnly = changed(directionBase, (row, i) => i < 8 ? {} : ({
    ...arcGeometry(2, -6, 49, 54), launch_direction_deg: -.6, spin_axis_deg: 15, offline: 23,
  }));
  const pathResult = run(pathOnly);
  assertFactor(pathResult, "landing", "path");
  assert.equal(geometry(pathResult, "swing_dir", "landing").level, "A");
  const pathsConflict = changed(pathOnly, (row, i) => i < 8 ? {} : ({ face_to_path_deg: -6 }));
  assertFactor(run(pathsConflict), "landing", null);
  const magnitudeConflict = changed(pathOnly, (row, i) => i < 8 ? {} : ({ face_to_path_deg: 2.2 }));
  assertFactor(run(magnitudeConflict), "landing", null);
  assert.ok(!evidence(run(magnitudeConflict), "landing").supported.includes("path"));
  const roundedFaceToPath = changed(pathOnly, (row, i) => i < 8 ? {} : ({ face_to_path_deg: "6.0" }));
  assertFactor(run(roundedFaceToPath), "landing", "path");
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

  // Synthetic wood strike cases. The vertical counterexample keeps Ball Speed and
  // radial distance fixed, with a compensated local loft and a measured spin change.
  const vertical = changed(e1Fixture.rows, (row, i) => ({
    carry: 248 + i, ball_speed_mph: 160, impact_offset_mm: 0, impact_height_mm: i < 8 ? 8 : -8,
    launch_angle_deg: i < 8 ? 13.2 : 9.3, spin_rate_rpm: i < 8 ? 2300 : 3450,
    height_ft: i < 8 ? 103 + i % 3 : [76, 73][i - 8], spin_axis_deg: -.7,
  }));
  const verticalResult = run(vertical, { height: "mid" });
  assertFactor(verticalResult, "height", "contact");
  assert.deepEqual(evidence(verticalResult, "height").supported, ["contact"]);
  assert.match(verticalResult.html, /Vertical strike spot 8 mm → -8 mm/);
  assert.match(verticalResult.html, /Spin rate 2300 rpm → 3450 rpm/);
  assert.match(verticalResult.html, /垂直擊球點 8 毫米 → -8 毫米/);
  verifyReport(verticalResult);
  const tiedVertical = run(changed(vertical, (row, i) => i < 8 ? {} : ({ attack_angle_deg: -3, dynamic_loft_deg: 8 })), { height: "mid" });
  assert.deepEqual(evidence(tiedVertical, "height").supported, ["contact", "aoa", "dyn_loft"]);
  assert.deepEqual(recommendations(tiedVertical, "height"), [], "Equal support for three factors must not select the first two");
  assert.match(tiedVertical.html, /Put at least 70% of measured shots in your chosen height band/);

  const heel = changed(directionBase, (row, i) => ({
    impact_offset_mm: i < 8 ? 12 : -12, launch_direction_deg: .2, offline: i < 8 ? -5 : 26,
    face_angle_deg: .2, face_to_path_deg: .1, spin_axis_deg: i < 8 ? -6 : 11,
  }));
  const heelResult = run(heel);
  assertFactor(heelResult, "landing", "contact");
  assert.match(heelResult.html, /estimated lateral bend/);
  assert.match(heelResult.html, /The bend shifted toward the miss/);
  assert.match(heelResult.html, /推算側向彎曲/);
  const directlyTrackedHeel = changed(heel, (row, i) => ({ curve_yd: i < 8 ? -6 : 25,
    curve_source: "tracked", curve_reference: "initial_launch_line" }));
  assert.match(run(directlyTrackedHeel).html, /measured Curve/);
  const confounded = changed(heel, (row, i) => i < 8 ? {} : ({
    face_angle_deg: 3.8, face_to_path_deg: 3.7, launch_direction_deg: 3.1, offline: 31,
  }));
  const confoundedResult = run(confounded);
  assertFactor(confoundedResult, "landing", null);
  assert.deepEqual(evidence(confoundedResult, "landing").supported, ["contact", "face_angle"]);
  assert.equal(evidence(confoundedResult, "landing").uncertainty, "COMPETING_FACTORS");
  assert.match(confoundedResult.html, /Projected start/);
  assert.match(confoundedResult.html, /projected start and bend both shifted toward the miss/);
  assert.match(confoundedResult.html, /These comparisons leave more than one plausible contributor/);
  for (const original of [heel, confounded, directlyTrackedHeel]) {
    const left = changed(original, row => ({ ...Object.fromEntries(mirroredFields.map(field => [field, -row[field]])),
      face_to_path_deg: -row.face_to_path_deg, curve_yd: row.curve_yd == null ? null : -row.curve_yd,
    }));
    const expected = run(original);
    assert.deepEqual(run(left.reverse(), { hand: "left" }).evidence, expected.evidence);
    assert.deepEqual(run([...original].reverse()).evidence, expected.evidence);
  }

  const isolatedCarry = changed(e2Fixture.rows, (row, i) => i === 8 ? {
    carry: 249, impact_offset_mm: 0, club_speed_mph: 108, ball_speed_mph: 160, height_ft: 100,
  } : {});
  const isolatedCarryResult = run(isolatedCarry);
  assertFactor(isolatedCarryResult, "carry", null);
  assert.deepEqual(evidence(isolatedCarryResult).supported, ["contact", "club_speed"]);
  assert.equal(evidence(isolatedCarryResult).measured.length, 1);

  const noisy = changed(e1Fixture.rows, (row, i) => ({
    club_speed_mph: i % 2 ? 108.14 : 107.91, attack_angle_deg: i % 2 ? 2.13 : 1.92,
    dynamic_loft_deg: i % 2 ? 14.31 : 14.12, face_angle_deg: i % 2 ? .27 : .16,
    club_path_deg: i % 2 ? .66 : .53,
    ...(i >= 8 ? { club_speed_mph: i === 8 ? 108.02 : 108.06, attack_angle_deg: 2.04,
      dynamic_loft_deg: 14.2, face_angle_deg: .21, club_path_deg: .59 } : {}),
  }));
  const noisyResult = run(noisy);
  assertFactor(noisyResult, "carry", "contact");
  assert.ok(evidence(noisyResult).primary.isolated.every(item => item.controls.some(control => control.affected !== control.baseline)));
  assert.deepEqual(run([...noisy].reverse()).evidence, noisyResult.evidence);
  const uncertainNoisy = run(changed(noisy, (row, i) => i < 8 ? {} : ({ club_speed_mph: 108.2 })));
  assertFactor(uncertainNoisy, "carry", null);
  assert.deepEqual(evidence(uncertainNoisy).supported, ["contact"]);
  assert.equal(evidence(uncertainNoisy).uncertainty, "UNMATCHED_CONTROLS");

  for (const [name, edits, field] of [
    ["tiny speed", i => ({ club_speed_mph: i < 8 ? "108.00" : "107.98", impact_offset_mm: "0.00" }), "club_speed"],
    ["tiny impact", i => ({ club_speed_mph: "108.00", impact_offset_mm: i < 8 ? "0.00" : "0.02" }), "contact"],
  ]) {
    const tiny = run(changed(e1Fixture.rows, (row, i) => ({ ...edits(i), ball_speed_mph: i < 8 ? "160.00" : "148.00" })));
    assertFactor(tiny, "carry", null);
    assert.deepEqual(evidence(tiny).supported, [], name);
    assert.deepEqual(recommendations(tiny), [], name);
    assert.ok(evidence(tiny).factors.find(item => item.factor === field).observed.length, name);
    assert.equal(evidence(tiny).uncertainty, "EFFECT_NOT_ESTABLISHED", name);
    assert.match(tiny.html, /could not be established as large enough/);
    verifyReport(tiny);
  }

  const eResults = [e1, e2, e3, e4, e5].map((result, index) => ({
    case: "E" + (index + 1), priorities: result.decision.priorities.map(({ dimension, id }) => ({
      dimension, factor: result.evidence[id].primary?.factor ?? "Not Determined",
      supported: result.evidence[id].supported,
      recommendations: recommendations(result, dimension),
      geometry: result.evidence[id].geometry.map(({ field, level, comparisons }) => ({
        field, level, pairs: comparisons.map(({ baselineShot, affectedShot }) => [baselineShot, affectedShot]),
      })),
    })),
  }));
  console.log("Phase 3B synthetic QA", JSON.stringify(eResults));
  console.log("Phase 3B bilingual comparisons", JSON.stringify({
    before: e1.legacy.cards[0].impact, primary: e1.report.cards[0], uncertain: e2.report.cards[0],
  }));
}
