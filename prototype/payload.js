/* Local preview adapter. Reads the existing report inputs without changing either engine. */
(function () {
  const fields = ["carry", "offline", "apex", "ball_speed", "club_speed", "launch_dir", "spin_axis", "launch",
    "spin", "smash", "impact_offset", "impact_height", "face_angle", "path", "aoa", "dyn_loft", "f2p", "spin_loft", "curve",
    "landing_angle", "d_plane_tilt", "swing_dir", "swing_plane", "swing_radius", "low_point"];
  const clubTypes = { drv: "driver", wood: "wood", hyb: "hybrid", long: "long_iron", mid: "mid_iron", short: "short_iron" };
  const numericFields = record => Object.fromEntries(Object.entries(record).filter(([, value]) => Number.isFinite(value)));
  const goal = ({ target, status, matched, eligible }) => ({ target, status, matched, eligible });

  function makePayload({ inputs, decision, impact, hand, level, mode, shape, height, sourceMode, benchmarks, flags, category, isWedge }) {
    const shapeTarget = mode === "specific" ? shape : null;
    const heightTarget = mode === "specific" ? { low: "low", mid: "medium", high: "high" }[height] ?? null : null;
    let shotId = 0;
    const groups = inputs.map(({ club, official, rows }, index) => {
      const id = "g" + (index + 1);
      const numbered = rows.map(row => ({ row, number: ++shotId }));
      const counts = new Map();
      for (const { row } of numbered) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
      const shotIds = new Map(numbered.filter(({ row }) => counts.get(row.id) === 1).map(({ row, number }) => [row.id, number]));
      const refsForClub = ids => [...new Set(ids.map(id => shotIds.get(id)).filter(id => id != null))];
      const evaluated = decision.clubs.find(group => group.club === club);
      const { heightGoal, ballFlightConsistency } = evaluated.assessments;
      const conflicts = new Set(decision.priorities.filter(priority => priority.club === club)
        .flatMap(priority => impact[priority.id]?.incompatibleLaunch ?? []).map(row => row.shot));
      const suspectSpeed = new Set(flags.filter(flag => flag.club === club).map(flag => flag.shot));
      return {
        id, club: isWedge(club) ? "wedge" : clubTypes[category(club)] ?? "unknown",
        shots: numbered.map(({ row, number }) => {
          const readings = numericFields(Object.fromEntries(fields.map(field => [field, row[field]])));
          const excluded = fields.filter(field => row.untrusted?.includes(field) || row.evidenceUntrusted?.includes(field));
          if (row.curveConflict && !excluded.includes("curve")) excluded.push("curve");
          if (suspectSpeed.has(row.shot_no)) {
            for (const field of ["club_speed", "smash"]) if (!excluded.includes(field)) excluded.push(field);
          }
          return {
            id: number, readings, excluded, shape: row.pattern?.shape ?? null, landing: row.officialAccuracy,
            height_class: row.heightClass ?? null, height_band: row.heightBand ?? null,
            face_reference: ["local", "center", "conflicting"].includes(row.faceReference) ? row.faceReference : "unknown",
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
          outcome: item.dimension, variant: item.variant, shots: refsForClub(item.shotIds),
          count: item.shotIds.length, eligible: item.eligible,
        })),
        shapes: official.pattern.counts, shape_goal: goal(official.goalMatch), height_goal: goal(heightGoal),
        accuracy: { on_target: official.accuracy.onTarget, eligible: official.accuracy.eligible, verdict: official.accuracy.verdict },
        repeatability: ballFlightConsistency.status,
        suspect_club_speed: numbered.filter(({ row }) => suspectSpeed.has(row.shot_no)).map(({ number }) => number),
        conflicting_launch: numbered.filter(({ row }) => conflicts.has(row.shot_no)).map(({ number }) => number),
      };
    });
    return {
      version: 2, context: { hand, handicap: level, mode, shape: shapeTarget, height: heightTarget,
        source_mode: sourceMode, classification: decision.classification, benchmarks },
      groups,
    };
  }

  if (typeof module === "object") module.exports = { makePayload };
  else window.AIGolfPayload = Object.freeze({ makePayload });
})();
