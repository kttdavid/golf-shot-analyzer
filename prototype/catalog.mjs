import { OUTCOMES } from "./schema.mjs";

export const pair = (en, zh) => ({ en, zh });
const labels = {
  carry: pair("Carry", "飛行距離"), offline: pair("Landing offset", "落點偏差"),
  apex: pair("Apex", "彈道最高點"), ball_speed: pair("Ball speed", "球速"),
  club_speed: pair("Club speed", "桿頭速度"), launch_dir: pair("Start direction", "起飛方向"),
  spin_axis: pair("Reported spin axis", "記錄的旋轉軸"), launch: pair("Launch angle", "起飛仰角"),
  spin: pair("Spin rate", "轉速"), smash: pair("Smash factor", "擊球效率"),
  impact_offset: pair("Toe/heel strike", "趾跟擊球位置"), impact_height: pair("High/low strike", "擊球高低位置"),
  face_angle: pair("Face angle", "桿面角"), path: pair("Club path", "桿路"), aoa: pair("Attack angle", "入射角"),
  dyn_loft: pair("Dynamic loft", "動態仰角"), f2p: pair("Face to path", "桿面與桿路差"),
  spin_loft: pair("Recorded spin loft", "記錄的旋轉仰角"), curve: pair("Lateral curve", "側向彎曲量"),
  contact: pair("Strike location", "擊球位置"),
  landing: pair("Landing direction", "落點方向"), height: pair("Flight height", "彈道高度"),
  shape: pair("Intended shot shape", "指定球形"), start: pair("Starting line", "起飛線"),
  repeatability: pair("Ball-flight repeatability", "球路重現性"),
};
const units = { carry: "yd", offline: "yd", apex: "ft", ball_speed: "mph", club_speed: "mph",
  spin: "rpm", smash: "", impact_offset: "mm", impact_height: "mm", curve: "yd" };
const unitZh = { yd: "碼", ft: "呎", mph: "英里／小時", rpm: "轉／分", mm: "毫米", "°": "°", "": "" };
const anglesMirrored = new Set(["offline", "launch_dir", "spin_axis", "path", "face_angle", "f2p", "curve"]);
const shapeZh = { Straight: "直球", Draw: "Draw 小曲球", Fade: "Fade 小曲球", Push: "推球", Pull: "拉球", Hook: "大曲球（Hook）", Slice: "大曲球（Slice）" };
const heights = { low: pair("low", "低"), medium: pair("medium", "中"), high: pair("high", "高") };
const channels = {
  face_angle: ["face_angle", "path", "launch_dir", "spin_axis"],
  path: ["path", "face_angle", "spin_axis", "launch_dir"],
  contact: ["impact_offset", "impact_height", "ball_speed", "club_speed", "spin_axis"],
  aoa: ["aoa", "dyn_loft", "launch", "apex"],
  dyn_loft: ["dyn_loft", "aoa", "launch", "apex"],
  club_speed: ["club_speed", "ball_speed", "smash", "carry"],
};
const has = (shot, field) => Number.isFinite(shot?.readings[field]) && !shot.excluded.includes(field)
  && !(field === "offline" && shot.offline_source === "modeled")
  && !(field === "curve" && shot.curve_source !== "tracked");
const directionOutcomes = ["landing", "start", "curve", "shape", "repeatability"];
const isWood = club => ["driver", "wood"].includes(club);
const pct = fraction => String(Number((fraction * 100).toFixed(4))) + "%";
const compare = (a, b) => a.id - b.id;

function measurement(field, value, hand, deviation = false) {
  const physical = !deviation && hand === "left" && anglesMirrored.has(field) ? -value : value;
  const unit = units[field] ?? "°";
  const number = String(Number(physical.toPrecision(6)));
  return pair(number + (unit && unit !== "°" ? " " : "") + unit,
    number + (unit && unit !== "°" ? " " : "") + unitZh[unit]);
}
function formatReadings(shot, fields, hand) {
  const values = fields.filter(field => has(shot, field)).map(field => {
    const value = measurement(field, shot.readings[field], hand);
    return pair(labels[field].en + " " + value.en, labels[field].zh + " " + value.zh);
  });
  return pair("Shot " + shot.id + " · " + values.map(value => value.en).join(", ") + ".",
    "第 " + shot.id + " 球・" + values.map(value => value.zh).join("、") + "。");
}

function priorityTitle(priority, group, session) {
  const pattern = group.patterns.find(pattern => pattern.outcome === priority.outcome);
  if (priority.outcome === "landing" && typeof pattern?.variant === "number") {
    const right = pattern.variant * (session.context.hand === "left" ? -1 : 1) > 0;
    return pair("Reduce repeated " + (right ? "right" : "left") + "-side landing misses",
      "減少反覆落在" + (right ? "右" : "左") + "側的失誤");
  }
  return {
    landing: pair("Improve landing direction", "改善落點方向"),
    carry: pair("Make carry more repeatable", "提高飛行距離的穩定度"),
    height: pair("Match the selected height more often", "提高指定彈道高度的達成率"),
    shape: pair("Match the intended shot shape more often", "提高指定球形的達成率"),
    start: pair("Start closer to the target line", "讓起飛方向更接近目標線"),
    curve: pair("Reduce curvature for the selected straight shot", "減少指定直球的彎曲"),
    repeatability: pair("Make ball flight more repeatable", "提高球路重現性"),
  }[priority.outcome];
}
function nextGoal(priority, session) {
  const { benchmarks: rules, shape, height } = session.context;
  return {
    landing: pair("Land at least " + pct(rules.landing_pass) + " of measured shots within ±" + pct(rules.landing_fraction)
      + " of each shot’s carry from the target line.", "讓至少 " + pct(rules.landing_pass) + " 的實測球落在目標線左右各該球飛行距離的 "
      + pct(rules.landing_fraction) + " 內。"),
    carry: pair("Keep measured carry within ±" + pct(rules.carry_fraction) + " of the next session’s mean carry.",
      "讓實測飛行距離維持在下次練習平均飛行距離的 ±" + pct(rules.carry_fraction) + " 內。"),
    shape: shape ? pair("Match " + shape + " on at least " + pct(rules.goal_match) + " of classifiable shots.",
      "讓至少 " + pct(rules.goal_match) + " 的可判定球次達到指定的" + shapeZh[shape] + "。") : null,
    height: height ? pair("Match the " + heights[height].en + " height band on at least " + pct(rules.goal_match)
      + " of eligible shots at their recorded club speeds.", "讓至少 " + pct(rules.goal_match) + " 的合格球次達到相應桿頭速度的"
      + heights[height].zh + "彈道區間。") : null,
    start: pair("Bring the start line within ±" + rules.start + "° of the target line.",
      "讓起飛方向回到目標線 ±" + rules.start + "° 內。"),
    curve: pair("Compare straight-goal shots against the existing ±" + rules.spin_axis + "° spin-axis band.",
      "用既有的旋轉軸 ±" + rules.spin_axis + "° 區間檢查直球目標。"),
    repeatability: pair("Compare start direction and lateral movement using the same club, target, and measurement method.",
      "用同一支球桿、同一目標和同一種量測方式比較起飛方向與側向移動。"),
  }[priority.outcome];
}

const uncertaintyCopy = {
  attribution: pair("The comparisons may suggest relationships. They cannot establish a swing cause.", "對照可提示關聯，仍無法確定揮桿原因。"),
  spin_source: pair("Spin-axis provenance is unverified. Use it to describe the recorded flight, without treating it as independent confirmation.",
    "旋轉軸的來源未核實。可用來描述記錄的球路，無法作為獨立佐證。"),
  spin_indoor: pair("Indoor TrackMan spin axis may be device-calculated from delivery inputs. It cannot independently confirm those inputs.",
    "室內 TrackMan 的旋轉軸可能由擊球讀值計算，無法獨立佐證這些輸入。"),
  strike_gap: pair("Some shots lack usable toe/heel or high/low strike readings. Ball-speed loss alone cannot establish off-centre contact.",
    "部分球次缺少可用的趾跟或高低擊球位置。單憑球速下降無法判定偏心擊球。"),
  face_reference: pair("The contact-point face reference is unconfirmed on some shots. This limits start and curvature interpretation.",
    "部分球次的桿面角量測位置未確認，限制了起飛方向與彎曲的解讀。"),
  omitted_focus: pair("The evidence did not support a factor-specific change. The ball-flight focus remains available.",
    "證據不足以支持調整特定因素，仍可追蹤球路改善重點。"),
};

function factCatalog(session) {
  const entries = [];
  const add = (data, copy) => entries.push({ id: "f" + (entries.length + 1), ...data, copy });
  const { hand } = session.context;
  for (const group of session.groups) {
    const key = { group: group.id };
    const { on_target, eligible } = group.accuracy;
    if (eligible) add({ ...key, type: "landing_accuracy", value: group.accuracy },
      pair(on_target + " of " + eligible + " eligible shots landed on target.", eligible + " 球有合格落點資料，其中 " + on_target + " 球落在目標區。"));
    for (const [name, goal] of [["shape", group.shape_goal], ["height", group.height_goal]]) {
      if (!goal.target || !goal.eligible) continue;
      const target = name === "shape" ? pair(goal.target, shapeZh[goal.target]) : heights[goal.target];
      add({ ...key, type: name + "_goal", value: goal },
        pair(goal.matched + " of " + goal.eligible + " eligible shots matched the " + target.en + " " + name + " goal.",
          goal.eligible + " 球可判定，其中 " + goal.matched + " 球符合指定的" + target.zh + (name === "height" ? "彈道。" : "。")));
    }
    for (const pattern of group.patterns) {
      const outcome = labels[pattern.outcome];
      const physical = typeof pattern.variant === "number" ? pattern.variant * (hand === "left" ? -1 : 1) : null;
      const variant = physical === null ? heights[pattern.variant] ?? pair(pattern.variant, shapeZh[pattern.variant] ?? "") :
        physical < 0 ? pair("left", "左側") : pair("right", "右側");
      const ids = pattern.shots.join(", ");
      const names = pattern.shots.join("、");
      add({ ...key, type: "pattern", value: pattern, physical_variant: variant.en },
        pair("Official " + outcome.en.toLowerCase() + " pattern" + (variant.en ? " (" + variant.en + ")" : "") + " on "
          + pattern.shots.length + " of " + pattern.eligible + " eligible shots. Shots " + ids + ".",
        pattern.eligible + " 球可判定，其中 " + pattern.shots.length + " 球出現反覆的" + outcome.zh
          + (variant.zh ? "（" + variant.zh + "）" : "") + "型態。第 " + names + " 球。"));
    }
    const shapes = Object.entries(group.shapes);
    if (shapes.length) add({ ...key, type: "observed_shapes", value: group.shapes },
      pair("Observed shapes · " + shapes.map(([shape, n]) => shape + " " + n).join(", ") + ".",
        "觀察到的球形・" + shapes.map(([shape, n]) => shapeZh[shape] + " " + n + " 球").join("、") + "。"));
    for (const field of ["carry", "apex", "offline", "launch_dir", "ball_speed", "club_speed"]) {
      const value = group.consistency[field];
      if (!value || value.status === "INSUFFICIENT_DATA" || value.observed == null || value.tolerance == null) continue;
      const total = value.method === "TOTAL_RANGE";
      const actual = measurement(field, value.observed, hand, true);
      const limit = measurement(field, value.tolerance, hand, true);
      add({ ...key, type: "official_consistency", field, value },
        pair(labels[field].en + (total ? " total range " : " maximum deviation from mean ") + actual.en
          + " across " + value.count + " readings (limit " + limit.en + ", " + value.status.toLowerCase() + ").",
        labels[field].zh + (total ? "全距 " : "與平均值的最大偏差 ") + actual.zh + "，共 " + value.count
          + " 筆（上限 " + limit.zh + "，" + (value.status === "PASS" ? "通過" : "未通過") + "）。"));
    }
    for (const shot of [...group.shots].sort(compare)) {
      for (const [type, fields] of Object.entries({
        shot_flight: ["carry", "offline", "apex"], shot_direction: ["launch_dir", "spin_axis", "face_angle", "path"],
        shot_launch: ["apex", "launch", "dyn_loft", "aoa"], shot_strike: ["impact_offset", "impact_height", "club_speed", "ball_speed"],
      })) {
        const available = fields.filter(field => has(shot, field));
        if (!available.length) continue;
        add({ ...key, type, shot: shot.id, fields: available }, formatReadings(shot, available, hand));
      }
      if (shot.height_class === "low" && shot.height_band && has(shot, "club_speed") && has(shot, "apex")) {
        const apex = measurement("apex", shot.readings.apex, hand);
        const low = measurement("apex", shot.height_band[0], hand);
        add({ ...key, type: "low_height_reference", shot: shot.id },
          pair("Shot " + shot.id + " peaked at " + apex.en + ", below the existing club-speed reference starting at " + low.en + ".",
            "第 " + shot.id + " 球最高點為 " + apex.zh + "，低於該桿頭速度的既有參考下限 " + low.zh + "。"));
      }
    }
  }
  return entries;
}

function associationEligible(pair, a, b, priority, club) {
  if (priority.conflicting_shots.includes(a.id) || priority.conflicting_shots.includes(b.id)) return false;
  if (!channels[pair.factor].slice(0, 2).every(field => has(a, field) && has(b, field))) return false;
  if (directionOutcomes.includes(priority.outcome) && pair.factor === "contact" && !isWood(club)) return false;
  // The CSV path does not establish independent spin-axis provenance. Use an
  // explicitly tracked curve or another valid response for stronger wording.
  return pair.responses.some(field => field === "route" ? has(a, "curve") && has(b, "curve")
    : field !== "spin_axis" && has(a, field) && has(b, field)
      && (field !== "launch_dir" || (a.face_reference === "local" && b.face_reference === "local")));
}

function relationCatalog(session) {
  const relationships = [];
  const add = (data, copy) => relationships.push({ id: "r" + (relationships.length + 1), ...data, copy });
  for (const priority of session.priorities) {
    const group = session.groups.find(group => group.id === priority.group);
    const rows = new Map(group.shots.map(shot => [shot.id, shot]));
    const { hand } = session.context;
    for (const relation of priority.comparisons) {
      const { factor, affected, reference, responses, method } = relation;
      const a = rows.get(affected), b = rows.get(reference);
      const compatible = associationEligible(relation, a, b, priority, group.club);
      const fields = [...new Set([...channels[factor].slice(0, 2), ...responses.map(field => field === "route" ? "curve" : field)])]
        .filter(field => has(a, field) && has(b, field));
      if (!fields.length) continue;
      const name = labels[factor];
      const aa = formatReadings(a, fields, hand), bb = formatReadings(b, fields, hand);
      add({ priority: priority.id, factor, affected, reference, responses, method,
        level: compatible ? "physics_compatible" : "measured_observation" },
      pair(name.en + (compatible ? " and the recorded response are compatible in this comparison. " : " is a measured observation in this comparison. ")
        + bb.en + " " + aa.en,
      name.zh + (compatible ? "與本組記錄的球路反應相符。" : "是這組對照的實測觀察。") + bb.zh + aa.zh));
    }
    const candidates = directionOutcomes.includes(priority.outcome)
      ? ["face_angle", "path", ...(isWood(group.club) ? ["contact"] : [])] : ["contact", "aoa", "dyn_loft", "club_speed"];
    for (const factor of candidates) {
      const fields = channels[factor];
      // One observation per factor with the exact shot and related channels.
      // A known conflicting launch is called out separately.
      const shot = priority.shots.map(id => rows.get(id)).find(row =>
        fields.slice(0, 2).every(field => has(row, field)) && !priority.conflicting_shots.includes(row.id));
      if (!shot) continue;
      const sample = formatReadings(shot, fields, hand);
      const caution = factor === "contact" && isWood(group.club) && directionOutcomes.includes(priority.outcome)
        ? pair("Off-centre wood strikes can affect spin through gear effect. The readings do not isolate that effect.",
          "木桿偏心擊球可能透過齒輪效應改變旋轉，目前讀值無法分離這項影響。") : null;
      add({ priority: priority.id, factor, affected: shot.id, level: "measured_observation" },
        caution ? pair(sample.en + " " + caution.en, sample.zh + caution.zh) : sample);
    }
  }
  return relationships;
}

function recommendationCatalog(session, relationships) {
  const supports = [];
  for (const priority of session.priorities) {
    for (const option of priority.recommendations) {
      if (option.kind !== "COMPARISON_SUPPORTED" || option.direction === "MONITOR" || option.direction === "TOWARD_START_GOAL") continue;
      const references = relationships.filter(relation => relation.priority === priority.id && relation.factor === option.factor
        && relation.method === "RELATIVE" && relation.level === "physics_compatible");
      // A single remaining pair is insufficient for this prototype's factor focus.
      if (new Set(references.map(r => r.affected)).size < 2 || new Set(references.map(r => r.reference)).size < 2
        || priority.conflicting_shots.length) continue;
      const name = labels[option.factor];
      let copy = {
        INCREASE: pair("Increase " + name.en.toLowerCase(), "提高" + name.zh),
        DECREASE: pair("Decrease " + name.en.toLowerCase(), "降低" + name.zh),
        STABILIZE: pair("Improve " + name.en.toLowerCase() + " consistency", "提高" + name.zh + "的一致性"),
        TOWARD_REFERENCE: pair("Bring " + name.en.toLowerCase() + " closer to the comparison reference", "讓" + name.zh + "接近對照參考值"),
      }[option.direction];
      if (option.consistency && option.direction !== "STABILIZE") {
        copy = pair(copy.en + " and improve its consistency", copy.zh + "，並提高一致性");
      }
      supports.push({ id: "s" + (supports.length + 1), priority: priority.id, factor: option.factor,
        comparison_ids: references.map(item => item.id), copy });
    }
  }
  return supports;
}

export function buildCatalog(session) {
  const facts = factCatalog(session);
  const relationships = relationCatalog(session);
  const supports = recommendationCatalog(session, relationships);
  const priorities = session.priorities.filter(priority => OUTCOMES.includes(priority.outcome)).map(priority => ({
    ...priority, title: priorityTitle(priority, session.groups.find(group => group.id === priority.group), session),
    goal: nextGoal(priority, session),
  }));
  const uncertainties = [];
  const add = (id, copy, mandatory = false) => uncertainties.push({ id, copy, mandatory });
  if (priorities.length) {
    add("attribution", uncertaintyCopy.attribution, true);
    const shots = session.groups.flatMap(group => group.shots);
    if (shots.some(shot => has(shot, "spin_axis"))) {
      add("spin_provenance", session.context.source_mode === "trackman_indoor" ? uncertaintyCopy.spin_indoor : uncertaintyCopy.spin_source, true);
    }
    if (shots.some(shot => !has(shot, "impact_offset") || !has(shot, "impact_height"))) {
      add("strike_gap", uncertaintyCopy.strike_gap);
    }
    if (priorities.some(priority => directionOutcomes.includes(priority.outcome)) && shots.some(shot => shot.face_reference !== "local")) {
      add("face_reference", uncertaintyCopy.face_reference);
    }
  }
  const conflicts = [...new Set(priorities.flatMap(priority => priority.conflicting_shots))];
  if (conflicts.length) add("direction_conflict",
    pair("The official analysis flagged conflicting directional readings on shots " + conflicts.join(", ") + ".",
      "正式分析發現第 " + conflicts.join("、") + " 球的方向讀值互相矛盾。"), true);
  const suspects = session.groups.flatMap(group => group.suspect_club_speed);
  if (suspects.length) add("suspect_speed",
    pair("The official analysis flagged club speed on shots " + suspects.join(", ") + " as suspect.",
      "正式分析將第 " + suspects.join("、") + " 球的桿頭速度標為可疑讀值。"), true);
  return { priorities, facts, relationships, supports, uncertainties };
}

export const omittedFocus = uncertaintyCopy.omitted_focus;
