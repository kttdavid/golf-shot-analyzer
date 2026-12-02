import assert from "node:assert/strict";

export async function testPhase3a(vm, context) {
  const runInApp = vm.runInContext(`(() => {
    const element = () => ({classList:{toggle(){},remove(){},add(){}},style:{},innerHTML:'',textContent:''});
    for (const id of ['disp','flight','avail']) if (!$(id).parentElement) $(id).parentElement=element();
    return ({csv, levelName, handName, shapeName, heightName, clubName, legacy})=>{
      level=levelName;hand=handName;shape=shapeName;traj=heightName;club=clubName;
      mode=shape||traj?'specific':'normal';
      const imported=parseCsv(csv),{shots,duplicates}=prepareShots(imported);
      let before;
      if(legacy){knowledge(shots);const report=deterministicReport();before={summary:report.summary,priorities:report.priorities.map(item=>item.title)};}
      knowledge(shots,{outcomesOnly:true});
      const decision=phase3aDecision();
      drawPhase3A(decision,duplicates);
      return JSON.parse(JSON.stringify({imported,duplicates,decision,before,report:window.Phase3AReport.buildReport(decision,hand),
       rendered:{summary:$('sum').innerHTML,strengths:$('strong').innerHTML,priorities:$('weak').innerHTML+$('bridge').innerHTML,assessments:$('landing-assessment').innerHTML+$('height-assessment').innerHTML+$('report-confidence').innerHTML,checks:$('cons').innerHTML}}));
    };
  })()`, context);
  const C = [249, 250, 251, 248, 252, 249, 250, 251, 249, 251];
  const O = [-1, 0, 1, -2, 2, -1, 0, 1, -1, 1];
  const L = [-.2, 0, .2, -.3, .3, -.2, 0, .2, -.2, .2];
  const S = [-.3, .1, .3, -.2, .2, -.1, 0, .2, -.3, .3];
  const H = [102, 103, 102, 101, 104, 102, 103, 104, 103, 103];
  const base = () => C.map((carry, i) => ({ shot: i + 1, club: "Driver", carry, offline: O[i], launch_direction: L[i],
    spin_axis: S[i], height_ft: H[i], club_speed: 105, ball_speed: 154 }));
  const change = (rows, start, overrides) => rows.map((row, i) => i < start - 1 ? row : {
    ...row, ...Object.fromEntries(Object.entries(overrides).map(([key, values]) => [key, values[i - start + 1] ?? row[key]])),
  });
  const all = (rows, overrides) => change(rows, 1, overrides);
  const csv = rows => {
    const keys = [...new Set(rows.flatMap(Object.keys))];
    return [keys.join(","), ...rows.map(row => keys.map(key => row[key] ?? "").join(","))].join("\n");
  };
  const run = (rows, config = {}) => runInApp({ csv: csv(rows), levelName: "low", handName: "right", shapeName: null,
    heightName: null, clubName: null, legacy: false, ...config });
  const priorities = result => result.decision.priorities.map(item => item.dimension);
  const snapshot = result => result.decision.priorities.map(item => [item.dimension, item.characteristic, item.band,
    item.shotIds.map(id => id.split("|")[0]).sort()]);
  const observation = (result, key) => result.decision.observations.find(item => item.dimension === key);
  const assess = result => result.decision.clubs[0].assessments;
  const formal = (result, dimension) => result.decision.findings.find(item => item.type === "PATTERN_PROBLEM" && item.dimension === dimension);
  const accurate = run(base());
  assert.match(accurate.rendered.strengths, /10 of 10 shots with landing data finished in the target zone/);
  assert.match(accurate.rendered.strengths, /Carry distance was steady/);
  assert.match(accurate.rendered.strengths, /飛行距離表現穩定/);

  const mixedStrengths = run(change(base(), 6, { offline: [22, 24, 26, 30, 31] }));
  assert.equal(assess(mixedStrengths).landingAccuracy.verdict, "fail");
  assert.match(mixedStrengths.rendered.strengths, /5 of 10 shots with landing data finished in the target zone/);
  assert.match(mixedStrengths.rendered.strengths, /有落點資料的 10 球中，5 球落在目標區/);

  const allMissed = [
    { shot: 1, club: "Driver", carry: 140, offline: 30, ball_speed: 90 },
    { shot: 2, club: "Driver", carry: 200, offline: 17, ball_speed: 120 },
    { shot: 3, club: "Driver", carry: 270, offline: 85, ball_speed: 160 },
  ];
  const closest = run(allMissed);
  assert.match(closest.rendered.strengths, /Shot 2 finished closest to the target line, 17 yd right and still outside the target zone/);
  assert.match(closest.rendered.strengths, /第 2 球最接近目標線，偏右 17 碼，仍在目標區外/);
  assert.match(run(allMissed, { handName: "left" }).rendered.strengths, /17 yd right/);
  assert.match(run([...allMissed].reverse()).rendered.strengths, /Shot 2 finished closest/);

  const sparse = run(base().slice(0, 2).map(({ offline, ...row }) => row));
  assert.match(sparse.rendered.strengths, /carry distance averaged 249.5 yd across 2 readings/);
  assert.match(sparse.rendered.strengths, /2 筆飛行距離的平均值為 249.5 碼/);
  assert.doesNotMatch(sparse.rendered.strengths, /was steady|finished in the target zone/);

  const checkCases = [
    ["1 isolated severe carry", change(base(), 10, { carry: [209], height_ft: [78] }), "carry", "ISOLATED", 9],
    ["2 intermittent carry", change(base(), 9, { carry: [232, 233], height_ft: [97, 98] }), "carry", "INTERMITTENT", 8],
    ["3 intermittent carry", change(base(), 8, { carry: [231, 232, 234], height_ft: [96, 97, 98] }), "carry", "INTERMITTENT", 7],
    ["4 stable subgroup", change(base(), 7, { carry: [229, 231, 233, 234], height_ft: [94, 96, 97, 98] }), "carry", "GENERAL_CONSISTENCY", 6],
    ["5 broad carry", all(base(), { carry: [207, 216, 225, 234, 243, 252, 261, 270, 279, 288],
      height_ft: [80, 85, 89, 93, 98, 102, 107, 111, 114, 118] }), "carry", "BROAD_INCONSISTENCY", 0],
    ["6 repeated right", all(base(), { offline: [16, 17, 18, 16, 17, 18, 16, 17, 11.5, 12],
      launch_direction: [2.8, 3, 3.2, 2.8, 3, 3.2, 2.8, 3, 2.1, 2.2], spin_axis: [.5, .6, .7, .5, .6, .7, .5, .6, .4, .4] }),
    "landing", "REPEATED_PATTERN", 0],
    ["7 minor deviations", change(base(), 8, { offline: [13, 13.1, 13.2], launch_direction: [2.45, 2.45, 2.5],
      spin_axis: [.4, .4, .4] }), null, null, 0],
    ["8 intermittent right", change(base(), 8, { offline: [20, 21, 22], launch_direction: [3.6, 3.7, 3.9],
      spin_axis: [.8, .8, .8] }), "landing", "INTERMITTENT", 7],
    ["9 intermittent both sides", change(base(), 9, { offline: [-21, 22], launch_direction: [-3.7, 3.9],
      spin_axis: [-.8, .8] }), "landing", "INTERMITTENT", 8],
    ["11 official pass", all(base(), { offline: [8, 9, 8.5, 9, 8, 9, 8.5, 9, 16, 17],
      launch_direction: [1.65, 1.8, 1.75, 1.8, 1.65, 1.8, 1.75, 1.8, 2.9, 3.1],
      spin_axis: [.1, .2, .1, .2, .1, .2, .1, .2, .6, .7] }), "landing", "INTERMITTENT", 8],
    ["12 intermittent severe carry", change(base(), 9, { carry: [205, 212], height_ft: [76, 80] }), "carry", "INTERMITTENT", 8],
  ];
  for (const [name, rows, key, characteristic, baseline] of checkCases) {
    const result = run(rows);
    assert.equal(result.imported.length, 10, name);
    assert.equal(result.decision.priorities[0]?.dimension ?? null, key, name);
    assert.equal(result.decision.priorities[0]?.characteristic ?? null, characteristic, name);
    if (key) {
      const stableIds = observation(result, key).details.baselineIds.map(id => Number(id.split("|")[0])).sort((a, b) => a - b);
      assert.deepEqual(stableIds, Array.from({ length: baseline }, (_, i) => i + 1), name + " baseline");
    }
    assert.deepEqual(snapshot(result), snapshot(run([...rows].reverse())), name + " order");
    const mirrored = rows.map(row => ({ ...row, offline: -row.offline, launch_direction: -row.launch_direction, spin_axis: -row.spin_axis }));
    assert.deepEqual(snapshot(result), snapshot(run(mirrored, { handName: "left" })), name + " mirror");
    assert.ok(result.decision.priorities.length <= 2, name);
  }
  const case6 = run(checkCases[5][1]);
  assert.equal(formal(case6, "landing").shotIds.length, 8);
  const sevenMisses = run(change(checkCases[5][1], 8, { offline: [0] }));
  assert.equal(formal(sevenMisses, "landing"), undefined);
  const twoSides = run(all(base(), { offline: [-20, -20, -20, -20, 20, 20, 20, 20, 0, 0] }));
  assert.equal(formal(twoSides, "landing"), undefined);
  const case11 = run(checkCases[9][1]);
  assert.equal(case11.decision.classification, "NEITHER");
  assert.equal(assess(case11).consistency.offline.status, "PASS");
  assert.match(case11.report.clubs[0].summary.en, /intermittent right-side misses/i);
  assert.match(case11.report.clubs[0].summary.zh, /間歇性的右側失誤/);
  const leftCase11 = run(checkCases[9][1].map(row => ({ ...row, offline: -row.offline,
    launch_direction: -row.launch_direction, spin_axis: -row.spin_axis })), { handName: "left" });
  assert.match(leftCase11.report.cards[0].title.en, /left-side/);
  assert.match(leftCase11.report.cards[0].title.zh, /左側/);
  assert.match(run(checkCases[8][1]).report.cards[0].evidence.en, /1 missed left and 1 missed right/);
  const case12 = run(checkCases[10][1]);
  assert.equal(assess(case12).consistency.carry.status, "FAIL");
  assert.equal(assess(case12).consistency.carry.count, 10);
  assert.match(case12.report.clubs[0].summary.zh, /未通過正式穩定度/);
  const nineStable = run(checkCases[0][1]);
  assert.equal(observation(nineStable, "carry").band, "SEVERE");
  assert.match(nineStable.report.cards[0].evidence.en, /9 shots formed a stable comparison group/);
  const carryTitle = (result, en, zh) => {
    assert.deepEqual(result.report.cards.find(card => card.id.endsWith(":carry"))?.title, { en, zh });
    assert.ok(result.rendered.priorities.includes(en));
    assert.ok(result.rendered.priorities.includes(zh));
  };
  carryTitle(nineStable, "Reduce occasional severe short carries", "減少偶爾出現的飛行距離嚴重不足");
  for (const result of [run(checkCases[1][1]), case12]) {
    carryTitle(result, "Reduce intermittent short carries", "減少間歇性的飛行距離不足");
  }
  for (const rows of [checkCases[3][1], checkCases[4][1], change(base(), 10, { carry: [286] }),
    change(base(), 9, { carry: [216, 283] })]) {
    carryTitle(run(rows), "Make carry distance more repeatable", "提高飛行距離的穩定度");
  }

  const scatter = (starts, spikes = false) => all(base(), {
    carry: [246, 247, 248, 249, 250, 251, 252, 253, 254, 255],
    offline: [-3, -4, -5, -4, -5, 3, 4, 5, 4, 5], launch_direction: starts,
    spin_axis: spikes ? [-17, -18, -19, -18, -19, 17, 18, 19, 18, 19] : [-8, -8.5, -9, -8.5, -9, 8, 8.5, 9, 8.5, 9],
    height_ft: Array(10).fill(102),
  });
  const F = scatter([1.65, 1.7, 1.75, 1.8, 1.9, -1.65, -1.7, -1.75, -1.8, -1.9]);
  const A = scatter([4.4, 4.5, 4.6, 4.7, 4.8, -4.4, -4.5, -4.6, -4.7, -4.8], true);
  const E = scatter([3, 3.1, 3.2, 3.3, 3.4, -3, -3.1, -3.2, -3.3, -3.4], true);
  const draw = base().map((row, i) => ({ ...row, launch_direction: 3.1 + i / 20, spin_axis: -9 - i / 10 }));
  const fade = draw.map(row => ({ ...row, launch_direction: -row.launch_direction, spin_axis: -row.spin_axis }));
  const flightCases = [
    ["A", A, null, "MEANINGFUL_VARIATION", "not_requested", "FAIL", ["repeatability"]],
    ["B", base(), null, "NO_MEANINGFUL_VARIATION", "not_requested", "PASS", []],
    ["C", draw, "Draw", "NO_MEANINGFUL_VARIATION", "match", "PASS", []],
    ["C Fade", fade, "Fade", "NO_MEANINGFUL_VARIATION", "match", "PASS", []],
    ["D", fade, "Draw", "NO_MEANINGFUL_VARIATION", "mismatch", "PASS", ["shape"]],
    ["E", E, null, "MEANINGFUL_VARIATION", "not_requested", "FAIL", ["repeatability"]],
    ["F", F, null, "MEANINGFUL_VARIATION", "not_requested", "PASS", ["repeatability"]],
  ];
  for (const [name, rows, goal, repeatability, goalMatch, launchStatus, expected] of flightCases) {
    const result = run(rows, { shapeName: goal });
    assert.equal(assess(result).landingAccuracy.onTarget, 10, name);
    assert.equal(assess(result).landingAccuracy.verdict, "pass", name);
    assert.equal(assess(result).goalMatch.status, goalMatch, name);
    assert.equal(assess(result).ballFlightConsistency.status, repeatability, name);
    assert.equal(assess(result).consistency.launch_dir.status, launchStatus, name);
    assert.deepEqual(priorities(result), expected, name);
    const mirrored = rows.map(row => ({ ...row, offline: -row.offline, launch_direction: -row.launch_direction, spin_axis: -row.spin_axis }));
    assert.deepEqual(snapshot(result), snapshot(run(mirrored.reverse(), { shapeName: goal, handName: "left" })), name);
  }
  const nearlyStraight = all(base(), { launch_direction: [.8, .9, .8, .9, .8, .9, .8, .9, .9, 3.5] });
  assert.equal(observation(run(nearlyStraight, { shapeName: "Straight" }), "start").characteristic, "BROAD_INCONSISTENCY",
    "shots outside the intended Straight start window do not establish the in-goal baseline");
  const caseF = run(F, { legacy: true });
  assert.equal(caseF.decision.classification, "NEITHER");
  assert.match(caseF.report.cards[0].evidence.en, /Start-to-landing bend estimates/);
  assert.match(caseF.report.cards[0].evidence.zh, /側向偏移估計/);
  assert.match(caseF.rendered.priorities, /Primary Impact Factor: Not Determined/);
  assert.match(caseF.rendered.priorities, /主要影響因素：尚未確定/);
  assert.doesNotMatch(caseF.rendered.priorities, /drill|club path|practice plan/i);
  const absent = (rows, field) => rows.map(row => ({ ...row, [field]: "" }));
  assert.equal(assess(run(absent(F, "offline"))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.equal(assess(run(absent(F, "spin_axis"))).ballFlightConsistency.status, "INSUFFICIENT_DATA");
  assert.equal(assess(run(absent(F, "launch_direction"))).ballFlightConsistency.status, "INSUFFICIENT_DATA");
  const direct = absent(F, "offline").map((row, i) => ({ ...row, curve_ft: i < 5 ? "36L" : "36R",
    curve_source: "tracked", curve_reference: "initial_launch_line" }));
  const curveCase = run(direct);
  assert.equal(curveCase.imported[0].curve, -12);
  assert.equal(assess(curveCase).ballFlightConsistency.evidence.method, "DIRECT_CURVE");
  assert.equal(assess(run(absent(direct, "carry"))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.equal(assess(run(absent(direct, "curve_reference"))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.equal(assess(run(direct.map(row => ({ ...row, curve_source: "modeled" })))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.equal(assess(run(direct.map(row => ({ ...row, curve_yd: 1 })))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.match(run(direct.map(row => ({ ...row, curve_yd: 1 }))).report.clubs[0].extra.at(-1).zh, /可疑或矛盾/);
  assert.equal(assess(run(F.map(row => ({ ...row, offline_source: "derived" })))).ballFlightConsistency.status, "ANGULAR_ONLY");
  assert.deepEqual(priorities(run(F.map((row, i) => ({ ...row, face_angle: [-7, 9][i % 2], club_path: 12 })))),
    priorities(caseF), "delivery does not select priorities");

  const r1 = change(change(base(), 8, { carry: [232, 233], height_ft: [97, 98] }), 10,
    { offline: [31], launch_direction: [6.6], spin_axis: [.8] });
  const r2 = change(change(base(), 8, { offline: [19, 20], launch_direction: [3.8, 4], spin_axis: [.6, .6] }), 10,
    { carry: [210], height_ft: [78] });
  const r3 = change(base(), 9, { offline: [31], launch_direction: [6.6], spin_axis: [.8], carry: [249, 210], height_ft: [103, 78] });
  const r4 = change(change(base(), 7, { carry: [232, 233], height_ft: [97, 98] }), 9,
    { offline: [19, 20], launch_direction: [3.8, 4], spin_axis: [.6, .6] });
  for (const [name, rows, shapeName, expected] of [
    ["R1", r1, null, ["landing", "carry"]], ["R2", r2, null, ["carry", "landing"]],
    ["R3", r3, "Straight", ["landing", "carry"]], ["R4", r4, null, ["carry", "landing"]],
  ]) {
    assert.deepEqual(priorities(run(rows, { shapeName })), expected, name);
  }
  const three = change(fade, 9, { offline: [32, 0], carry: [249, 207] });
  const protectedGoal = run(three, { shapeName: "Draw" });
  assert.deepEqual(priorities(protectedGoal), ["carry", "shape"]);
  assert.ok(protectedGoal.decision.observations.some(item => item.dimension === "landing"));
  assert.match(protectedGoal.rendered.assessments, /32 yd right/);
  assert.ok(observation(run(r3, { shapeName: "Straight" }), "start"));
  assert.ok(run(r3, { shapeName: "Straight" }).decision.priorities[0].supporting.some(id => id.endsWith(":start")));

  // Keep nine near-identical comparison shots distinct through their other measurements.
  const edgeBase = base().map(row => ({ ...row, carry: 250 }));
  for (const [dimension, field, edges, data, settings] of [
    ["carry", "carry", [237.5, 225], edgeBase, {}],
    ["landing", "offline", [15, 25], edgeBase, {}],
    ["start", "launch_direction", [1.5, 3.5], edgeBase, { shapeName: "Straight" }],
    ["curve", "spin_axis", [4, 9], change(edgeBase, 10, { offline: [13], launch_direction: [0] }), { shapeName: "Straight" }],
  ]) {
    const delta = ["carry"].includes(dimension) ? -.001 : .001;
    for (const [value, expected] of [[edges[0] - delta, undefined], [edges[0], "MEANINGFUL"], [edges[0] + delta, "MEANINGFUL"],
      [edges[1] - delta, "MEANINGFUL"], [edges[1], "SEVERE"], [edges[1] + delta, "SEVERE"]]) {
      assert.equal(observation(run(change(data, 10, { [field]: [value] }), settings), dimension)?.band, expected, dimension + " " + value);
    }
  }
  assert.equal(observation(run(change(edgeBase, 10, { launch_direction: [1.4999999999999998] }),
    { shapeName: "Straight" }), "start"), undefined, "the next representable decimal below the angular boundary stays below");
  const iron = all(base().map(row => ({ ...row, club: "7 Iron", ball_speed: 111, club_speed: 80 })), {
    carry: [159, 160, 161, 158, 162, 159, 160, 161, 159, 161],
    height_ft: [89, 90, 88, 91, 90, 89, 90, 88, 90, 60],
  });
  // Distinct ball-speed readings keep all ten shots distinct at the same apex.
  const nearHeight = iron.map((row, i) => ({ ...row, height_ft: 74.9, ball_speed: 111 + i / 10 }));
  const nearHeightResult = run(nearHeight, { heightName: "mid" });
  assert.equal(assess(nearHeightResult).heightGoal.status, "mismatch");
  assert.equal(assess(nearHeightResult).consistency.apex.status, "PASS");
  assert.equal(formal(nearHeightResult, "height").shotIds.length, 10);
  assert.equal(observation(nearHeightResult, "height").band, null);
  assert.equal(observation(nearHeightResult, "height").eligibleForPriority, false);
  assert.deepEqual(priorities(nearHeightResult), []);
  assert.match(nearHeightResult.rendered.assessments, /medium height goal not met \(0\/10\)/);
  assert.match(nearHeightResult.rendered.assessments, /中彈道目標未達成（0\/10）/);

  const twoSevere = change(nearHeight, 8, { carry: [130], offline: [1, 24], launch_direction: [.2, 8] });
  const nearHeightCompetition = run(twoSevere, { heightName: "mid" });
  assert.deepEqual(priorities(nearHeightCompetition), ["carry", "landing"]);
  assert.ok(nearHeightCompetition.decision.priorities.every(item => item.band === "SEVERE"));

  const meaningfulHeight = change(twoSevere, 10, { height_ft: [67.5] });
  const meaningfulHeightCompetition = run(meaningfulHeight, { heightName: "mid" });
  assert.equal(assess(meaningfulHeightCompetition).heightGoal.status, "mismatch");
  assert.equal(observation(meaningfulHeightCompetition, "height").band, "MEANINGFUL");
  assert.equal(observation(meaningfulHeightCompetition, "height").count, 1);
  assert.deepEqual(priorities(meaningfulHeightCompetition), ["carry", "height"]);

  for (const [apex, expected] of [[67.501, undefined], [67.5, "MEANINGFUL"], [67.499, "MEANINGFUL"],
    [60.001, "MEANINGFUL"], [60, "SEVERE"], [59.999, "SEVERE"]]) {
    const result = run(change(iron, 10, { height_ft: [apex] }), { heightName: "mid" });
    assert.equal(observation(result, "height")?.band, expected, "height " + apex);
    assert.deepEqual(priorities(result), expected ? ["height"] : [], "height priority " + apex);
    assert.equal(assess(result).consistency.apex.method, "TOTAL_RANGE");
    assert.equal(assess(result).consistency.apex.tolerance, 12);
    assert.equal(assess(result).heightGoal.status, "match");
  }

  const suspect = change(base(), 10, { carry: [205], suspect_fields: ["carry"] });
  const flagged = run(suspect);
  assert.equal(assess(flagged).consistency.carry.status, "FAIL");
  assert.equal(assess(flagged).consistency.carry.count, 10);
  assert.deepEqual(priorities(flagged), []);
  assert.match(flagged.report.clubs[0].summary.en, /Official consistency failed for carry distance/);
  assert.match(flagged.report.clubs[0].extra.at(-1).en, /withheld from priority evidence/);
  assert.equal(observation(run(absent(checkCases[0][1], "carry")), "carry"), undefined);
  assert.equal(run(checkCases[0][1].slice(0, 5)).decision.classification, "NEITHER");
  const longer = [...base(), ...base().map((row, i) => ({ ...row, shot: i + 11, carry: row.carry + .2 }))];
  const longMiss = run(change(longer, 15, { carry: [225, 225.1, 225.2, 225.3, 225.4, 225.5] }));
  assert.equal(observation(longMiss, "carry").characteristic, "INTERMITTENT");
  assert.equal(observation(longMiss, "carry").details.baselineIds.length, 14);
  const short = run(change(base().slice(0, 6), 6, { carry: [207] }));
  assert.equal(observation(short, "carry").characteristic, "ISOLATED");
  assert.match(caseF.rendered.checks, /Range \(Max − Min\)/);
  assert.match(caseF.rendered.checks, /Mean ± Tolerance/);

  console.log("Phase 3A QA: numbered cases, A–F, R1–R4, thresholds, mirrors, missing data, report and protection passed.");
  console.log("Phase 3A before/after example:", JSON.stringify({ before: caseF.before, after: caseF.report.clubs[0].summary,
    priority: caseF.report.cards[0].title, evidence: caseF.report.cards[0].evidence }));
}
