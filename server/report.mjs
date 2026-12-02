import { reportSchema } from "./schema.mjs";

const pair = (en, zh) => ({ en, zh });
const labels = {
  carry: pair("Carry", "飛行距離"), offline: pair("Landing offset", "落點偏差"),
  apex: pair("Apex", "彈道最高點"), ball_speed: pair("Ball speed", "球速"),
  club_speed: pair("Club speed", "桿頭速度"), launch_dir: pair("Start direction", "起飛方向"),
  spin_axis: pair("Reported spin axis", "記錄的旋轉軸"), launch: pair("Launch angle", "起飛仰角"),
  spin: pair("Spin rate", "轉速"), smash: pair("Smash factor", "擊球效率"),
  impact_offset: pair("Toe/heel strike", "趾跟擊球位置"), impact_height: pair("High/low strike", "擊球高低位置"),
  face_angle: pair("Face angle", "桿面角"), path: pair("Club path", "桿路"), aoa: pair("Attack angle", "入射角"),
  dyn_loft: pair("Dynamic loft", "動態仰角"), f2p: pair("Face to path", "桿面與桿路差"),
  face_to_path: pair("Face to path", "桿面與桿路差"), spin_loft: pair("Spin loft", "旋轉仰角"),
  curve: pair("Lateral curve", "側向彎曲量"), landing_angle: pair("Landing angle", "落地角"),
  d_plane_tilt: pair("D-plane tilt", "D 平面傾角"), swing_dir: pair("Swing direction", "揮桿方向"),
  swing_direction: pair("Swing direction", "揮桿方向"), swing_plane: pair("Swing plane", "揮桿平面"),
  swing_radius: pair("Swing radius", "揮桿半徑"), low_point: pair("Low point", "最低點"),
  centeredness_mm: pair("Distance from face center", "偏離桿面中心的距離"),
  landing_fraction: pair("Landing corridor on either side of target line", "目標線單側的落點容許範圍"),
  landing_pass: pair("Landing accuracy pass rate", "落點準確度通過比例"),
  carry_fraction: pair("Carry tolerance around the mean", "平均飛行距離的單側容差"),
  goal_match: pair("Goal match benchmark", "目標達成比例"),
  start: pair("Start direction classification boundary", "起飛方向分類界線"),
};
const units = { carry: "yd", offline: "yd", apex: "ft", ball_speed: "mph", club_speed: "mph",
  spin: "rpm", smash: "", impact_offset: "mm", impact_height: "mm", curve: "yd",
  swing_radius: "in", low_point: "in", centeredness_mm: "mm" };
const unitZh = { yd: " 碼", ft: " 呎", mph: " 英里／小時", rpm: " 轉／分", mm: " 毫米", in: " 吋", "°": "°", "": "" };
const mirrored = new Set(["offline", "launch_dir", "spin_axis", "path", "face_angle", "f2p",
  "face_to_path", "curve", "swing_dir", "swing_direction", "d_plane_tilt"]);
const classifications = {
  Straight: pair("Straight", "直球"), Draw: pair("Draw", "Draw 小曲球"), Fade: pair("Fade", "Fade 小曲球"),
  Push: pair("Push", "推球"), Pull: pair("Pull", "拉球"), Hook: pair("Hook", "大曲球（Hook）"), Slice: pair("Slice", "大曲球（Slice）"),
  low: pair("Low", "低"), medium: pair("Medium", "中"), high: pair("High", "高"),
  PASS: pair("PASS", "通過"), FAIL: pair("FAIL", "未通過"), INSUFFICIENT_DATA: pair("Insufficient data", "資料不足"),
  on_target: pair("On target", "落在目標區"), miss: pair("Outside the target corridor", "落在目標區外"),
  insufficient_data: pair("Insufficient data", "資料不足"), pass: pair("PASS", "通過"), fail: pair("FAIL", "未通過"),
  match: pair("Match", "符合"), mismatch: pair("Mismatch", "不符合"), not_requested: pair("No explicit goal", "未指定目標"),
  NO_MEANINGFUL_VARIATION: pair("No meaningful route variation detected", "未發現明顯的球路變化"),
  ANGULAR_ONLY: pair("Angular variation only", "僅有角度變化"), MEANINGFUL_VARIATION: pair("Meaningful route variation", "有明顯的球路變化"),
};
const factors = { contact: ["impact_offset", "impact_height"], path: ["path"], face_angle: ["face_angle"],
  aoa: ["aoa"], dyn_loft: ["dyn_loft"], club_speed: ["club_speed"] };
const outcomeFields = {
  landing: ["offline", "landing"], carry: ["carry"], height: ["apex", "height_class", "height_band"],
  shape: ["shape", "spin_axis", "curve", "launch_dir"], start: ["launch_dir"], curve: ["curve", "spin_axis"],
  repeatability: ["launch_dir", "curve", "spin_axis", "offline"],
};
const outcomeRefs = {
  landing: ["accuracy"], height: ["height_goal"], shape: ["shape_goal", "shapes"], repeatability: ["repeatability"],
};
const outcomeLabels = {
  landing: labels.offline, carry: labels.carry, height: labels.apex, start: labels.launch_dir,
  shape: pair("Shot shape", "球形"), curve: labels.curve, repeatability: pair("Repeatability", "球路重現性"),
};
const benchmarkOutcomes = {
  landing_fraction: ["landing"], landing_pass: ["landing"], carry_fraction: ["carry"],
  goal_match: ["shape", "height"], start: ["start", "shape", "repeatability"], spin_axis: ["curve", "shape", "repeatability"],
};
const missing = pair("Not recorded", "未記錄");
const number = value => String(Number(value.toPrecision(10)));
const fail = () => { throw new Error("Ungrounded AI report"); };

function measurement(field, value, hand) {
  const unit = units[field] ?? "°";
  const display = number(hand === "left" && mirrored.has(field) ? -value : value);
  return pair(display + (unit && unit !== "°" ? " " : "") + unit, display + unitZh[unit]);
}

function joined(items) {
  return pair(items.map(item => item.en).join(" · "), items.map(item => item.zh).join("・"));
}

function labeled(label, value) {
  return pair(label.en + " " + value.en, label.zh + " " + value.zh);
}

function readingNote(field, shot, group, context) {
  if (shot.excluded.includes(field) || (group.suspect_club_speed.includes(shot.id) && ["club_speed", "smash"].includes(field))) {
    return pair("flagged", "已標註可疑");
  }
  if (["launch_dir", "face_angle", "path", "f2p"].includes(field) && group.conflicting_launch.includes(shot.id)) {
    return pair("launch and delivery readings conflict", "起飛方向與擊球數據不一致");
  }
  if (field === "face_angle" && shot.face_reference === "conflicting") return pair("conflicting face reference", "桿面角基準不一致");
  if (field === "curve" && shot.curve_source !== "tracked") return pair("tracking unverified", "追蹤來源未驗證");
  if (field === "offline" && shot.offline_source === "modeled") return pair("modeled", "模型估算");
  if (field === "spin_axis" && context.source_mode !== "trackman_outdoor") return pair("may be calculated", "可能為計算值");
  return null;
}

function shotField(field, shot, group, context) {
  if (field === "shape" || field === "landing" || field === "height_class") {
    return classifications[shot[field]] ?? missing;
  }
  if (field === "height_band") {
    if (!shot.height_band) return missing;
    const [low, high] = shot.height_band.map(number);
    return pair("Medium apex reference " + low + "–" + high + " ft", "中等彈道高度參考 " + low + "–" + high + " 呎");
  }
  const value = shot.readings[field];
  if (value === undefined) return labeled(labels[field], missing);
  const measured = labeled(labels[field], measurement(field, value, context.hand));
  const note = readingNote(field, shot, group, context);
  return note ? pair(measured.en + " (" + note.en + ")", measured.zh + "（" + note.zh + "）") : measured;
}

function officialFact(ref, group, context) {
  const { kind, field } = ref;
  if (kind === "mean") {
    if (!Object.hasOwn(group.means, field)) fail();
    return labeled(pair("Average " + labels[field].en.toLowerCase(), "平均" + labels[field].zh),
      measurement(field, group.means[field], context.hand));
  }
  if (kind === "consistency") {
    const official = group.consistency[field];
    if (!official) fail();
    const { status, method, observed, tolerance, count } = official;
    const label = pair("Official " + labels[field].en.toLowerCase() + " consistency", "正式" + labels[field].zh + "穩定度");
    const verdict = labeled(label, classifications[status]);
    const scope = pair(count + " valid", count + " 筆有效數據");
    if (observed == null || tolerance == null) return joined([verdict, scope]);
    const range = method === "TOTAL_RANGE";
    const actual = measurement(field, observed, "right");
    const limit = measurement(field, tolerance, "right");
    return joined([verdict, scope, pair(
      range ? "Max − min " + actual.en + " (limit " + limit.en + ")" : "Max deviation from mean " + actual.en + " (tolerance ±" + limit.en + ")",
      range ? "最高減最低 " + actual.zh + "（上限 " + limit.zh + "）" : "與平均值的最大偏差 " + actual.zh + "（容差 ±" + limit.zh + "）",
    )]);
  }
  if (kind === "coverage") {
    const readingField = { face_to_path: "f2p", swing_direction: "swing_dir" }[field] ?? field;
    const recorded = group.shots.filter(shot => Object.hasOwn(shot.readings, readingField));
    const officialCount = group.consistency[field]?.count;
    const label = labels[field];
    if (field === "centeredness_mm" && officialCount !== undefined) {
      return pair(label.en + " · " + officialCount + "/" + group.shots.length + " valid for official consistency",
        label.zh + "・" + officialCount + "/" + group.shots.length + " 球納入正式穩定度計算");
    }
    return pair(label.en + " · " + recorded.length + "/" + group.shots.length + " recorded",
      label.zh + "・" + recorded.length + "/" + group.shots.length + " 球有記錄");
  }
  if (kind === "benchmark") {
    const value = context.benchmarks[field];
    if (field === "start" || field === "spin_axis") {
      const label = field === "spin_axis" ? pair("Spin axis classification boundary", "旋轉軸分類界線") : labels.start;
      return pair(label.en + " ±" + number(value) + "°", label.zh + " ±" + number(value) + "°");
    }
    const display = number(value * 100) + "%";
    const carryBased = field === "landing_fraction";
    return labeled(labels[field], pair(display + (carryBased ? " of carry" : ""), display + (carryBased ? " 飛行距離" : "")));
  }
  if (kind === "accuracy") {
    const { on_target, eligible, verdict } = group.accuracy;
    return pair("Official landing accuracy " + classifications[verdict].en + " · " + on_target + "/" + eligible + " on target",
      "正式落點準確度 " + classifications[verdict].zh + "・" + on_target + "/" + eligible + " 球在目標區內");
  }
  if (kind === "pattern") {
    const result = group.patterns.find(item => item.outcome === field);
    if (!result) fail();
    const variant = result.variant;
    const count = result.count + "/" + result.eligible;
    const outcome = outcomeLabels[field];
    let direction = classifications[variant];
    if (typeof variant === "number") {
      if (field === "carry") direction = variant < 0 ? pair("Short", "偏短") : pair("Long", "偏長");
      else {
        const right = variant * (context.hand === "left" ? -1 : 1) > 0;
        direction = right ? pair("Right side", "偏右") : pair("Left side", "偏左");
      }
    }
    return joined([pair("Official " + outcome.en.toLowerCase() + " pattern", "正式" + outcome.zh + "型態"),
      ...(direction ? [direction] : []), pair(count, count)]);
  }
  if (kind === "shape_goal" || kind === "height_goal") {
    const { target, status, matched, eligible } = group[kind];
    const label = kind === "shape_goal" ? pair("Shape goal", "球形目標") : pair("Height goal", "彈道高度目標");
    if (target == null) return labeled(label, classifications[status]);
    const targetText = classifications[target];
    const result = classifications[status];
    return pair(label.en + " " + targetText.en + " · " + result.en + " · " + matched + "/" + eligible,
      label.zh + " " + targetText.zh + "・" + result.zh + "・" + matched + "/" + eligible);
  }
  if (kind === "repeatability") return classifications[group.repeatability];
  if (kind === "shot_count") return pair(group.shots.length + " shots", group.shots.length + " 球");
  const shapes = Object.entries(group.shapes).filter(([, count]) => count > 0);
  return shapes.length ? joined(shapes.map(([shape, count]) =>
    pair(classifications[shape].en + " × " + count, classifications[shape].zh + " × " + count))) : missing;
}

function resolveReference(ref, groups, context, allowMissing) {
  const group = groups.find(item => item.id === ref.group);
  if (!group) fail();
  if (ref.kind === "shot") {
    const shot = group.shots.find(item => item.id === ref.shot);
    if (!shot || new Set(ref.fields).size !== ref.fields.length) fail();
    if (!allowMissing && ref.fields.some(field => !Object.hasOwn(shot.readings, field) && shot[field] == null)) fail();
    const readings = joined(ref.fields.map(field => shotField(field, shot, group, context)));
    return { ref, group, shot, copy: pair("Shot " + shot.id + " · " + readings.en, "第 " + shot.id + " 球・" + readings.zh) };
  }
  const copy = officialFact(ref, group, context);
  if (groups.length > 1) {
    return { ref, group, copy: pair("Club group " + ref.group.slice(1) + " · " + copy.en,
      "球桿組別 " + ref.group.slice(1) + "・" + copy.zh) };
  }
  return { ref, group, copy };
}

const token = /\{\{([1-6])\}\}/g;
function renderCopy(copy, references) {
  const used = { en: new Set(), zh: new Set() };
  const output = {};
  for (const language of ["en", "zh"]) {
    const text = copy[language];
    const plain = text.replace(token, "").normalize("NFKC");
    // Quantities and shot labels must come from references rather than prose.
    if (/[\p{N}{}%°]/u.test(plain)
      || /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|hundred|thousand|half|quarter)\s+(?:shots?|swings?|percent|degrees?|yards?|feet|inches|mph|rpm)\b/i.test(plain)
      || /\bshot\s+(?:number\s+)?(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(plain)
      || /[零〇一二兩三四五六七八九十百千]+\s*(?:碼|呎|公尺|度|毫米|英里)|[零〇二兩三四五六七八九十百千]+\s*球|第\s*[零〇一二三四五六七八九十百千]+|百分之/u.test(plain)) fail();
    output[language] = text.replace(token, (_, index) => {
      const ref = references[Number(index) - 1];
      if (!ref) fail();
      used[language].add(index);
      return ref.copy[language];
    });
  }
  if (used.en.size !== used.zh.size || [...used.en].some(index => !used.zh.has(index))) fail();
  return { copy: output, citations: references.flatMap((entry, index) => used.en.has(String(index + 1)) ? [] : [entry.copy]) };
}

// This checks the provenance and the existence of contrasting same-shot evidence. It
// does not evaluate the golf inference or decide which factors deserve attention.
function associationLevel(factor, references, context) {
  const fields = factors[factor];
  const outcomes = ["carry", "offline", "apex", "launch", "launch_dir", "curve", "spin", "spin_axis", "ball_speed", "smash"];
  const pairs = references.filter(({ ref, shot }) => shot
    && fields.some(field => ref.fields.includes(field) && Object.hasOwn(shot.readings, field))
    && outcomes.some(field => ref.fields.includes(field) && Object.hasOwn(shot.readings, field)));
  if (!pairs.length) fail();
  for (const { group } of pairs) {
    const comparable = pairs.filter(entry => entry.group === group);
    for (const field of fields) {
      for (const outcome of outcomes) {
        const paired = comparable.filter(({ ref, shot }) =>
          ref.fields.includes(field) && ref.fields.includes(outcome)
          && Number.isFinite(shot.readings[field]) && Number.isFinite(shot.readings[outcome])
          && !readingNote(field, shot, group, context) && !readingNote(outcome, shot, group, context));
        if (new Set(paired.map(({ shot }) => shot.readings[field])).size > 1
          && new Set(paired.map(({ shot }) => shot.readings[outcome])).size > 1) return "supported_association";
      }
    }
  }
  return "plausible_relationship";
}

function outcomeGroups(outcome, references, context, allowBenchmark = false) {
  const relevant = references.filter(({ ref, shot, group }) => {
    const fields = outcomeFields[outcome];
    if (shot) return ref.fields.some(field => fields.includes(field) &&
      ((Object.hasOwn(shot.readings, field) && !readingNote(field, shot, group, context))
        || (shot[field] != null && shot[field] !== "insufficient_data")));
    if (ref.kind === "pattern") return ref.field === outcome;
    if (ref.kind === "benchmark") return allowBenchmark && benchmarkOutcomes[ref.field]?.includes(outcome);
    if (ref.kind === "mean") return fields.includes(ref.field);
    if (ref.kind === "consistency") return fields.includes(ref.field) && group.consistency[ref.field].status !== "INSUFFICIENT_DATA";
    if (!outcomeRefs[outcome]?.includes(ref.kind)) return false;
    if (ref.kind === "accuracy") return group.accuracy.eligible > 0;
    if (ref.kind === "height_goal" || ref.kind === "shape_goal") return group[ref.kind].target != null && group[ref.kind].eligible > 0;
    if (ref.kind === "repeatability") return group.repeatability !== "INSUFFICIENT_DATA";
    return Object.values(group.shapes).some(count => count > 0);
  });
  return new Set(relevant.map(({ group }) => group.id));
}

export function validateReport(raw, session) {
  const report = reportSchema.parse(JSON.parse(raw));
  const { groups, context } = session;
  const resolve = (item, allowMissing = false) => item.evidence.map(ref => resolveReference(ref, groups, context, allowMissing));
  const statement = (item, allowMissing = false) => renderCopy(item.copy, resolve(item, allowMissing));
  const selected = new Map();
  const focuses = report.improvement_focuses.map(item => {
    const references = resolve(item);
    const supportedGroups = outcomeGroups(item.outcome, references, context);
    const prior = selected.get(item.outcome) ?? new Set();
    if (!supportedGroups.size || [...supportedGroups].some(group => prior.has(group))) fail();
    selected.set(item.outcome, new Set([...prior, ...supportedGroups]));
    return { ...renderCopy(item.copy, references), outcome: item.outcome, groups: [...supportedGroups] };
  });
  const goal = report.next_session_goal;
  let nextGoal = null;
  if (goal) {
    const references = resolve(goal);
    const targetGroups = outcomeGroups(goal.outcome, references, context, true);
    if (![...targetGroups].some(group => selected.get(goal.outcome)?.has(group))) fail();
    nextGoal = { ...renderCopy(goal.copy, references), outcome: goal.outcome, groups: [...targetGroups] };
  }
  return {
    main_problem: statement(report.main_problem),
    evidence: report.evidence.map(item => statement(item)),
    strengths: report.strengths.map(item => statement(item)),
    physics_interpretation: report.physics_interpretation.map(item => {
      const references = resolve(item);
      const supported = associationLevel(item.factor, references, context) === "supported_association";
      return { ...renderCopy(item.copy, references), factor: item.factor,
        level: supported ? item.level : "plausible_relationship" };
    }),
    improvement_focuses: focuses,
    uncertainties: report.uncertainties.map(item => statement(item, true)),
    next_session_goal: nextGoal,
  };
}
