import { z } from "zod";

export const MAX_SHOTS = 60;
export const MAX_BYTES = 200 * 1024;
export const FACTORS = ["contact", "path", "face_angle", "aoa", "dyn_loft", "club_speed"];
export const OUTCOMES = ["landing", "carry", "height", "shape", "start", "curve", "repeatability"];
export const READINGS = ["carry", "offline", "apex", "ball_speed", "club_speed", "launch_dir", "spin_axis",
  "launch", "spin", "smash", "impact_offset", "impact_height", "face_angle", "path", "aoa", "dyn_loft",
  "f2p", "spin_loft", "curve"];
export const METRICS = [...READINGS, "face_to_path", "swing_direction", "low_point", "swing_plane", "centeredness_mm", "swing_radius"];
const object = properties => z.strictObject(properties);
const reading = z.number().min(-100000).max(100000);
const shotId = z.number().int().min(1).max(MAX_SHOTS);
const count = z.number().int().min(0).max(MAX_SHOTS);
const shape = z.enum(["Straight", "Draw", "Fade", "Push", "Pull", "Hook", "Slice"]);
const height = z.enum(["low", "medium", "high"]);
const shot = object({
  id: shotId,
  readings: z.partialRecord(z.enum(READINGS), reading),
  excluded: z.array(z.enum(READINGS)).max(READINGS.length),
  shape: shape.nullable(),
  landing: z.enum(["on_target", "miss", "insufficient_data"]),
  height_class: height.nullable(),
  height_band: z.tuple([reading, reading]).nullable(),
  face_reference: z.enum(["local", "center", "unknown"]),
  curve_source: z.enum(["tracked", "unverified"]),
  offline_source: z.enum(["modeled", "unknown"]),
});
const goal = object({
  target: z.union([shape, height]).nullable(),
  status: z.enum(["match", "mismatch", "not_requested", "insufficient_data"]),
  matched: count,
  eligible: count,
});
const consistency = object({
  status: z.enum(["PASS", "FAIL", "INSUFFICIENT_DATA"]),
  method: z.enum(["MEAN_BAND", "TOTAL_RANGE"]),
  count,
  mean: reading.nullable(),
  observed: reading.nullable(),
  tolerance: reading.nullable(),
});
const group = object({
  id: z.string().regex(/^g[1-4]$/),
  club: z.enum(["driver", "wood", "hybrid", "long_iron", "mid_iron", "short_iron", "wedge", "unknown"]),
  shots: z.array(shot).min(1).max(MAX_SHOTS),
  means: z.partialRecord(z.enum(METRICS), reading),
  consistency: z.partialRecord(z.enum(METRICS), consistency),
  patterns: z.array(object({
    outcome: z.enum(OUTCOMES),
    variant: z.union([z.literal(-1), z.literal(1), shape, height, z.null()]),
    shots: z.array(shotId).max(MAX_SHOTS),
    eligible: count,
  })).max(OUTCOMES.length),
  shapes: z.partialRecord(shape, count),
  shape_goal: goal,
  height_goal: goal,
  accuracy: object({ on_target: count, eligible: count, verdict: z.enum(["pass", "fail", "insufficient_data"]) }),
  repeatability: z.enum(["INSUFFICIENT_DATA", "NO_MEANINGFUL_VARIATION", "ANGULAR_ONLY", "MEANINGFUL_VARIATION"]),
  suspect_club_speed: z.array(shotId).max(MAX_SHOTS),
});
const comparison = object({
  factor: z.enum(FACTORS),
  affected: shotId,
  reference: shotId,
  responses: z.array(z.enum([...READINGS, "route"])).min(1).max(8),
  method: z.enum(["RELATIVE", "TARGET_GUIDED"]),
});
const support = object({
  factor: z.enum(FACTORS),
  direction: z.enum(["INCREASE", "DECREASE", "STABILIZE", "TOWARD_REFERENCE", "TOWARD_START_GOAL", "MONITOR"]),
  kind: z.enum(["COMPARISON_SUPPORTED", "TARGET_GUIDED", "PRELIMINARY"]),
  consistency: z.boolean(),
});
const priority = object({
  id: z.enum(["p1", "p2"]),
  group: group.shape.id,
  outcome: z.enum(OUTCOMES),
  characteristic: z.enum(["ISOLATED", "INTERMITTENT", "BROAD_INCONSISTENCY", "GENERAL_CONSISTENCY", "REPEATED_PATTERN"]).nullable(),
  band: z.enum(["MEANINGFUL", "SEVERE"]),
  shots: z.array(shotId).max(MAX_SHOTS),
  conflicting_shots: z.array(shotId).max(MAX_SHOTS),
  comparisons: z.array(comparison).max(24),
  recommendations: z.array(support).max(2),
});
export const sessionSchema = object({
  version: z.literal(1),
  context: object({
    hand: z.enum(["right", "left"]),
    handicap: z.enum(["beg", "high", "mid", "low", "tour", "unk"]),
    mode: z.enum(["normal", "specific"]),
    shape: z.enum(["Straight", "Draw", "Fade"]).nullable(),
    height: height.nullable(),
    source_mode: z.enum(["unknown", "trackman_indoor", "trackman_outdoor"]),
    classification: z.enum(["NEITHER", "PATTERN_PROBLEM", "CONSISTENCY_PROBLEM", "BOTH"]),
    benchmarks: object({
      landing_fraction: z.number().positive().max(1), landing_pass: z.number().positive().max(1),
      carry_fraction: z.number().positive().max(1), goal_match: z.number().positive().max(1),
      start: z.number().positive().max(90), spin_axis: z.number().positive().max(90),
    }),
  }),
  groups: z.array(group).min(1).max(4),
  priorities: z.array(priority).max(2),
}).refine(session => {
  const shots = session.groups.flatMap(group => group.shots);
  if (shots.length > MAX_SHOTS || new Set(shots.map(shot => shot.id)).size !== shots.length) return false;
  if (new Set(session.groups.map(group => group.id)).size !== session.groups.length
    || new Set(session.priorities.map(priority => priority.id)).size !== session.priorities.length) return false;
  if (session.context.mode === "normal" && (session.context.shape || session.context.height)) return false;
  for (const group of session.groups) {
    const ids = new Set(group.shots.map(shot => shot.id));
    if (![...group.suspect_club_speed, ...group.patterns.flatMap(pattern => pattern.shots)].every(id => ids.has(id))) return false;
    if ([group.shape_goal, group.height_goal].some(goal => goal.matched > goal.eligible || goal.eligible > ids.size)) return false;
    if (group.shape_goal.target !== session.context.shape || group.height_goal.target !== session.context.height) return false;
    if (group.accuracy.on_target > group.accuracy.eligible || group.accuracy.eligible > ids.size) return false;
  }
  return session.priorities.every(priority => {
    const group = session.groups.find(group => group.id === priority.group);
    if (!group) return false;
    if ((priority.outcome === "shape" && !session.context.shape) || (priority.outcome === "height" && !session.context.height)
      || (["start", "curve"].includes(priority.outcome) && session.context.shape !== "Straight")) return false;
    const ids = new Set(group.shots.map(shot => shot.id));
    return [...priority.shots, ...priority.conflicting_shots].every(id => ids.has(id))
      && priority.comparisons.every(pair => pair.affected !== pair.reference && ids.has(pair.affected) && ids.has(pair.reference));
  });
});

// No model-authored prose, numbers, or shot labels. Only validated references enter the report.
const reference = z.string().max(32);
export const reportSchema = object({
  main_problem: reference.nullable(),
  evidence: z.array(reference).max(5),
  physics_interpretation: z.array(reference).max(3),
  improvement_focuses: z.array(object({ priority_id: reference, support_id: reference.nullable() })).max(2),
  uncertainties: z.array(reference).max(5),
  next_session_goal: reference.nullable(),
});
