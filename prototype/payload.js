/* Local preview adapter. Reads the existing report inputs without changing either engine. */
(function () {
  const fields = ["carry", "offline", "apex", "ball_speed", "club_speed", "launch_dir", "spin_axis", "launch",
    "spin", "smash", "impact_offset", "impact_height", "face_angle", "path", "aoa", "dyn_loft", "f2p", "spin_loft", "curve"];
  const clubTypes = { drv: "driver", wood: "wood", hyb: "hybrid", long: "long_iron", mid: "mid_iron", short: "short_iron" };
  const numericFields = record => Object.fromEntries(Object.entries(record).filter(([, value]) => Number.isFinite(value)));
  const goal = ({ target, status, matched, eligible }) => ({ target, status, matched, eligible });

  function makePayload({ inputs, decision, impact, hand, level, mode, shape, height, sourceMode, benchmarks, flags, category, isWedge }) {
    const shapeTarget = mode === "specific" ? shape : null;
    const heightTarget = mode === "specific" ? { low: "low", mid: "medium", high: "high" }[height] ?? null : null;
    let shotId = 0;
    const refs = new Map();
    const groups = inputs.map(({ club, official, rows }, index) => {
      const id = "g" + (index + 1);
      const numbered = rows.map(row => ({ row, number: ++shotId }));
      const counts = new Map();
      for (const { row } of numbered) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
      const shotIds = new Map(numbered.filter(({ row }) => counts.get(row.id) === 1).map(({ row, number }) => [row.id, number]));
      const refsForClub = ids => [...new Set(ids.map(id => shotIds.get(id)).filter(id => id != null))];
      refs.set(club, { id, shotIds, refsForClub, numbered });
      const evaluated = decision.clubs.find(group => group.club === club);
      const { heightGoal, ballFlightConsistency } = evaluated.assessments;
      return {
        id, club: isWedge(club) ? "wedge" : clubTypes[category(club)] ?? "unknown",
        shots: numbered.map(({ row, number }) => {
          const readings = numericFields(Object.fromEntries(fields.map(field => [field, row[field]])));
          const excluded = fields.filter(field => row.untrusted?.includes(field) || row.evidenceUntrusted?.includes(field));
          if (row.curveConflict && !excluded.includes("curve")) excluded.push("curve");
          return {
            id: number, readings, excluded, shape: row.pattern?.shape ?? null, landing: row.officialAccuracy,
            height_class: row.heightClass ?? null, height_band: row.heightBand ?? null,
            face_reference: ["local", "center"].includes(row.faceReference) ? row.faceReference : "unknown",
            curve_source: row.curveSource === "tracked" ? "tracked" : "unverified",
            offline_source: row.offlineSource === "modeled" ? "modeled" : "unknown",
          };
        }),
        means: numericFields({ ...official.means, dynamic_loft: undefined, dyn_loft: official.means.dynamic_loft }),
        consistency: Object.fromEntries(Object.entries(official.consistency).map(([field, value]) => [field, {
          status: value.status, method: value.method, count: value.count, mean: value.mean ?? null,
          tolerance: value.tolerance ?? null,
          observed: (value.method === "TOTAL_RANGE" ? value.observedRange : value.maxDeviation) ?? null,
        }])),
        patterns: evaluated.findings.filter(item => item.type === "PATTERN_PROBLEM").map(item => ({
          outcome: item.dimension, variant: item.variant, shots: refsForClub(item.shotIds), eligible: item.eligible,
        })),
        shapes: official.pattern.counts, shape_goal: goal(official.goalMatch), height_goal: goal(heightGoal),
        accuracy: { on_target: official.accuracy.onTarget, eligible: official.accuracy.eligible, verdict: official.accuracy.verdict },
        repeatability: ballFlightConsistency.status,
        suspect_club_speed: numbered.filter(({ row }) => flags.some(flag => flag.club === club && flag.shot === row.shot_no))
          .map(({ number }) => number),
      };
    });
    const priorities = decision.priorities.map((priority, index) => {
      const result = impact[priority.id];
      const { id, shotIds, refsForClub, numbered } = refs.get(priority.club);
      const comparisons = result.factors.flatMap(factor => factor.comparisons.slice(0, 4).map(pair => ({
        factor: factor.factor, affected: shotIds.get(pair.affectedId), reference: shotIds.get(pair.baselineId),
        responses: pair.responses, method: factor.method,
      }))).filter(pair => pair.affected != null && pair.reference != null);
      const conflicting = new Set(result.incompatibleLaunch.map(row => row.shot));
      return {
        id: "p" + (index + 1), group: id, outcome: priority.dimension,
        characteristic: priority.characteristic, band: priority.band,
        shots: refsForClub(priority.shotIds), comparisons,
        conflicting_shots: numbered.filter(({ row }) => conflicting.has(row.shot_no)).map(({ number }) => number),
        recommendations: result.recommendations.map(({ factor, direction, kind, consistency }) => ({ factor, direction, kind, consistency })),
      };
    });
    return {
      version: 1, context: { hand, handicap: level, mode, shape: shapeTarget, height: heightTarget,
        source_mode: sourceMode, classification: decision.classification, benchmarks },
      groups, priorities,
    };
  }

  if (typeof module === "object") module.exports = { makePayload };
  else window.AIGolfPayload = Object.freeze({ makePayload });
})();
