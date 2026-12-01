import assert from "node:assert/strict";

const clubs = [
  ["Driver", 240, 103], ["3 Wood", 220, 96], ["5 Hybrid", 180, 88],
  ["4 Iron", 180, 86], ["7 Iron", 160, 80], ["9 Iron", 120, 71],
  ["PW", 100, 66], ["Unknown", 140, 76],
];
const heightLimits = { beg: 18, high: 18, mid: 18, low: 12, tour: 9, unk: 18 };
const shapes = { Straight: [0.5, 1], Draw: [1, -5], Fade: [-1, 5] };
const directions = new Set(["LandingDirection", "Direction", "Curve"]);
const header = "shot,club,carry,offline,launch_dir,spin_axis,apex,club_speed,ball_speed,launch";
const scenarios = ["at_limits", "beyond_limits", "seventy_percent", "sixty_percent", "below_coverage",
  "exact_coverage", "single_extreme", "simultaneous", "centered_wide"];

function generator(seed) {
  let state = seed >>> 0;
  return limit => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * limit);
  };
}

function buildCase(seed, scenario, { club, carry, speed, level, goal }) {
  const random = generator(seed);
  const height = 54 + random(13);
  const heightLimit = heightLimits[level];
  const shift = random(10);
  return Array.from({ length: 10 }, (_, slot) => {
    const i = (slot + shift) % 10;
    const alternative = goal === "Fade" ? "Draw" : "Fade";
    const matches = { seventy_percent: 7, sixty_percent: 6 }[scenario] ?? 10;
    const shape = i >= matches ? alternative : goal;
    const [launch, axis] = shapes[shape];
    const sparse = (scenario === "below_coverage" && i >= 4) ||
      (scenario === "exact_coverage" && i >= 5);
    const edge = scenario === "at_limits" || scenario === "beyond_limits";
    let yards = carry;
    if (edge) yards += (i % 2 ? 1 : -1) * (carry / 20 + (scenario === "beyond_limits" ? 1 : 0));
    if (scenario === "single_extreme" && i === 9) yards -= 40;
    if (scenario === "simultaneous") yards += i % 2 ? 20 : -20;
    let offset = 0;
    if (scenario === "simultaneous" && i < 8) offset = 30;
    if (scenario === "seventy_percent" && i >= 7) offset = 30;
    if (scenario === "centered_wide") offset = i < 4 ? -30 : i < 8 ? 30 : 0;
    if (scenario === "single_extreme" && i === 9) offset = 45;
    if (edge) offset = i % 2 ? yards / 20 : -yards / 20;
    return {
      id: slot + 1, club, carry: sparse ? null : yards, offset: sparse ? null : offset,
      launch: sparse ? null : launch, axis: sparse ? null : axis,
      apex: sparse ? null : height + (edge && i === 0 ? heightLimit + (scenario === "beyond_limits" ? 1 : 0) : 0),
      speed, ballSpeed: Math.round(speed * 1.35) + slot / 10,
    };
  });
}

function csv(rows, mirror, feet) {
  const fields = feet ? header.replace(",offline,", ",offline_ft,") : header;
  const side = value => value == null ? null : mirror ? -value : value;
  return [fields, ...rows.map(row => [
    row.id, row.club, row.carry, feet && row.offset != null ? (side(row.offset) * 3).toFixed(3) : side(row.offset),
    side(row.launch), side(row.axis), row.apex, row.speed, row.ballSpeed, 15,
  ].join(","))].join("\n");
}

// Expectations use the constructed counts and exact deltas, independent of the analyzer.
function expectedFor(scenario, level, goal, carry) {
  const count = scenario === "below_coverage" ? 4 : scenario === "exact_coverage" ? 5 : 10;
  const matched = { seventy_percent: 7, sixty_percent: 6 }[scenario] ?? count;
  const onTarget = { seventy_percent: 7, single_extreme: 9, simultaneous: 2, centered_wide: 2 }[scenario] ?? count;
  const counts = { [goal]: matched };
  if (matched !== count) counts[goal === "Fade" ? "Draw" : "Fade"] = count - matched;
  const insufficient = count === 4;
  const edge = scenario === "at_limits" || scenario === "beyond_limits";
  const carryDeviation = edge ? carry / 20 + (scenario === "beyond_limits" ? 1 : 0)
    : scenario === "simultaneous" ? 20 : scenario === "single_extreme" ? 36 : 0;
  const mean = scenario === "single_extreme" ? carry - 4 : carry;
  return {
    numeric: {
      carry: ["MEAN_BAND", count, mean, mean / 20, insufficient ? null : carryDeviation],
      apex: ["TOTAL_RANGE", count, heightLimits[level],
        edge ? heightLimits[level] + (scenario === "beyond_limits" ? 1 : 0) : 0],
    },
    classification: {
      counts,
      goal: [insufficient ? "insufficient_data" : matched * 10 < count * 7 ? "mismatch" : "match", matched, count, 10],
      accuracy: [insufficient ? null : onTarget * 10 < count * 7 ? "fail" : "pass", onTarget, count, 10],
      twoSided: scenario === "centered_wide",
      carry: insufficient ? "INSUFFICIENT_DATA" :
        ["beyond_limits", "single_extreme", "simultaneous"].includes(scenario) ? "FAIL" : "PASS",
      apex: insufficient ? "INSUFFICIENT_DATA" : scenario === "beyond_limits" ? "FAIL" : "PASS",
    },
  };
}

export function testGeneratedShots(analyze, seedsOverride = process.env.QA_SEEDS, evaluatePhase3a) {
  const seeds = seedsOverride == null ? [1, 17, 42] : seedsOverride.split(",").map(value => {
    assert.match(value, /^\d+$/, "QA_SEEDS must be comma-separated unsigned integers");
    const seed = Number(value);
    assert.ok(seed <= 0xffffffff, "QA_SEEDS values must fit in 32 bits");
    return seed;
  });
  const report = {
    schema_version: 1, seeds, sessions: 0,
    numeric: { passed: 0, failures: [] },
    classification: { passed: 0, failures: [] },
    priority: { passed: 0, failures: [] },
  };
  if (evaluatePhase3a) report.phase3a = { passed: 0, failures: [] };
  const check = (category, label, verify) => {
    try {
      verify();
      report[category].passed++;
    } catch (error) {
      report[category].failures.push({ case: label, message: error.message });
    }
  };
  for (const seed of seeds) {
    for (const [index, [club, nominalCarry, speed]] of clubs.entries()) {
      const carry = nominalCarry + 20 * (generator(seed + index * 971)(3) - 1);
      const level = Object.keys(heightLimits)[(index + seed) % 6];
      const goal = Object.keys(shapes)[(index + seed) % 3];
      for (const scenario of scenarios) {
        const settings = { club, carry, speed, level, goal };
        const rows = buildCase(seed, scenario, settings);
        const expected = expectedFor(scenario, level, goal, carry);
        let originalPriorities, originalPhase3a;
        const variants = [
          ["original", rows, false, false],
          ["reversed", [...rows].reverse(), false, false],
          ["left-handed", rows, true, false],
          ["feet", rows, false, true],
        ];
        for (const [variant, readings, mirror, feet] of variants) {
          const label = [seed, club, level, goal, scenario, variant].join(" / ");
          const actual = analyze(csv(readings, mirror, feet), { ...settings, hand: mirror ? "left" : "right" });
          report.sessions++;
          check("numeric", label, () => assert.deepEqual(actual.numeric, expected.numeric));
          check("classification", label, () => assert.deepEqual(actual.classification, expected.classification));
          check("priority", label, () => {
            const priorities = actual.priorities;
            assert.deepEqual(actual.sections, [priorities, priorities, priorities]);
            assert.ok(priorities.length <= 2 && priorities.length === new Set(priorities).size);
            assert.ok(priorities.filter(id => directions.has(id.split(":").at(-1))).length <= 1);
            if (scenario === "single_extreme") {
              assert.equal(priorities.length, 0);
              assert.ok(actual.unusual.includes(rows.find(row => row.offset === 45).id));
            }
            if (scenario === "simultaneous") {
              assert.deepEqual(new Set(priorities.map(id => id.split(":").at(-1))),
                new Set(["LandingDirection", "Distance"]));
            }
            if (variant !== "original") assert.deepEqual(priorities, originalPriorities);
          });
          if (variant === "original") originalPriorities = actual.priorities;
          if (evaluatePhase3a) check("phase3a", label, () => {
            const phase3a = evaluatePhase3a(csv(readings, mirror, feet), { ...settings, hand: mirror ? "left" : "right" });
            const { verdict, selected, official, findings } = phase3a;
            assert.deepEqual(official.goal, expected.classification.goal);
            assert.deepEqual(official.accuracy, expected.classification.accuracy);
            assert.equal(official.carry, expected.classification.carry);
            assert.equal(official.apex, expected.classification.apex);
            assert.ok(findings.every(type => ["PATTERN_PROBLEM", "CONSISTENCY_PROBLEM"].includes(type)));
            assert.ok(selected.length <= 2 && new Set(selected).size === selected.length);
            if (variant === "original") originalPhase3a = { verdict, selected };
            else assert.deepEqual({ verdict, selected }, originalPhase3a);
          });

        }
      }
    }
  }
  console.log("Generated shot QA", JSON.stringify(report));
  assert.equal(report.numeric.failures.length + report.classification.failures.length + report.priority.failures.length + (report.phase3a?.failures.length ?? 0),
    0, "generated shot QA failures");
}
