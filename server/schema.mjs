import { z } from "zod";

export const MAX_SHOTS = 60;
export const MAX_BYTES = 200 * 1024;
export const FACTORS = ["contact", "path", "face_angle", "aoa", "dyn_loft", "club_speed"];
export const OUTCOMES = ["landing", "carry", "height", "shape", "start", "curve", "repeatability"];
export const READINGS = ["carry", "offline", "apex", "ball_speed", "club_speed", "launch_dir", "spin_axis",
  "launch", "spin", "smash", "impact_offset", "impact_height", "face_angle", "path", "aoa", "dyn_loft",
  "f2p", "spin_loft", "curve", "landing_angle", "d_plane_tilt", "swing_dir", "swing_plane", "swing_radius", "low_point"];
export const METRICS = [...READINGS, "face_to_path", "swing_direction", "centeredness_mm"];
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
  face_reference: z.enum(["local", "center", "conflicting", "unknown"]),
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
    count, eligible: count,
  })).max(OUTCOMES.length),
  shapes: z.partialRecord(shape, count),
  shape_goal: goal,
  height_goal: goal,
  accuracy: object({ on_target: count, eligible: count, verdict: z.enum(["pass", "fail", "insufficient_data"]) }),
  repeatability: z.enum(["INSUFFICIENT_DATA", "NO_MEANINGFUL_VARIATION", "ANGULAR_ONLY", "MEANINGFUL_VARIATION"]),
  suspect_club_speed: z.array(shotId).max(MAX_SHOTS),
  conflicting_launch: z.array(shotId).max(MAX_SHOTS),
});
export const sessionSchema = object({
  version: z.literal(2),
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
}).refine(session => {
  const shots = session.groups.flatMap(group => group.shots);
  if (shots.length > MAX_SHOTS || new Set(shots.map(shot => shot.id)).size !== shots.length) return false;
  if (new Set(session.groups.map(group => group.id)).size !== session.groups.length) return false;
  if (session.context.mode === "normal" && (session.context.shape || session.context.height)) return false;
  for (const group of session.groups) {
    const ids = new Set(group.shots.map(shot => shot.id));
    if (![...group.suspect_club_speed, ...group.conflicting_launch, ...group.patterns.flatMap(pattern => pattern.shots)]
      .every(id => ids.has(id))) return false;
    if (group.patterns.some(pattern => pattern.shots.length > pattern.count || pattern.count > pattern.eligible || pattern.eligible > ids.size)) return false;
    if ([group.shape_goal, group.height_goal].some(goal => goal.matched > goal.eligible || goal.eligible > ids.size)) return false;
    if (group.shape_goal.target !== session.context.shape || group.height_goal.target !== session.context.height) return false;
    if (group.accuracy.on_target > group.accuracy.eligible || group.accuracy.eligible > ids.size) return false;
  }
  return true;
});

const groupId = group.shape.id;
const field = z.enum(METRICS);
export const cite = z.union([
  object({ kind: z.literal("shot"), group: groupId, shot: shotId,
    fields: z.array(z.enum([...READINGS, "shape", "landing", "height_band", "height_class"])).min(1).max(5) }),
  object({ kind: z.enum(["mean", "consistency", "coverage"]), group: groupId, field }),
  object({ kind: z.enum(["accuracy", "shape_goal", "height_goal", "repeatability", "shapes", "shot_count"]), group: groupId }),
  object({ kind: z.literal("pattern"), group: groupId, field: z.enum(OUTCOMES) }),
  object({ kind: z.literal("benchmark"), group: groupId,
    field: z.enum(["landing_fraction", "landing_pass", "carry_fraction", "goal_match", "start", "spin_axis"]) }),
]);
const copy = object({ en: z.string().trim().min(1).max(440), zh: z.string().trim().min(1).max(440) });
const statement = { copy, evidence: z.array(cite).min(1).max(6) };
export const reportSchema = object({
  main_problem: object(statement),
  evidence: z.array(object(statement)).min(1).max(3),
  strengths: z.array(object(statement)).max(3),
  physics_interpretation: z.array(object({ ...statement, factor: z.enum(FACTORS),
    level: z.enum(["plausible_relationship", "supported_association"]) })).max(3),
  improvement_focuses: z.array(object({ ...statement, outcome: z.enum(OUTCOMES) })).max(2),
  uncertainties: z.array(object(statement)).max(3),
  next_session_goal: object({ ...statement, outcome: z.enum(OUTCOMES) }).nullable(),
});
