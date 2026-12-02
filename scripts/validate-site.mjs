import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const hosting = JSON.parse(
  await readFile(path.join(root, "dist", ".openai", "hosting.json"), "utf8"),
);
const worker = await readFile(
  path.join(root, "dist", "server", "index.js"),
  "utf8",
);
const html = await readFile(path.join(root, "public", "index.html"), "utf8");
const styles = await readFile(path.join(root, "public", "styles.css"), "utf8");
const app = await readFile(path.join(root, "public", "app.js"), "utf8");
const i18n = await readFile(path.join(root, "public", "i18n.js"), "utf8");
const localeWindow = { addEventListener() {} };
runInNewContext(i18n, { window: localeWindow });
const translate = localeWindow.__tz;
const reportCopy = localeWindow.__reportCopy;
const shotCopySource = await readFile(path.join(root, "public", "shot-model.js"), "utf8");
for (const [, id] of (app + shotCopySource).matchAll(/['"]((?:summary|example)\.[a-zA-Z]+)['"]/g)) {
  assert.equal(typeof reportCopy[id], "function", "Missing Traditional Chinese copy for " + id);
}
const eventTypes = [...shotCopySource.matchAll(/^\s+(\w+):\{one:/gm)].map(match => match[1]);
assert.ok(eventTypes.length > 0);
for (const type of eventTypes) {
  assert.match(reportCopy["summary.event"]({ type, count: 1 }), /^有一球/);
}
assert.equal(reportCopy["summary.startUnsteady"](), "這組球的起飛方向不太穩。");
assert.equal(reportCopy["example.start"]({ shot: 9, launch: -4.3, face: -4.7 }), "第 9 球起飛偏左 4.3°，當時桿面角度是 -4.7°。");
assert.equal(reportCopy["example.height"]({ shot: 9, apex: 59, direction: "lowest", spin: 4200 }), "第 9 球飛得最低，最高點是 59 呎。這球的轉速 4200 rpm。");
const pairedNode = {
  nodeType: 3,
  parentNode: { dataset: { reportEn: "Your Hybrid start direction is not steady.", reportZh: reportCopy["summary.startUnsteady"]() } },
  nodeValue: "Your Hybrid start direction is not steady.",
};
localeWindow.__zhDeco(pairedNode);
assert.equal(pairedNode.nodeValue, "這組球的起飛方向不太穩。");
assert.equal(pairedNode.__z.en, "Your Hybrid start direction is not steady.");
assert.equal(translate("Height is steady on the remaining shots"), "其餘球的彈道高度穩定");
assert.equal(translate("Peaks 59–77 ft (average 71 ft). Outside the noted shot, height range: 10 ft (3.3 yards)."), "全部球的最高點介於 59–77 呎，平均 71 呎。其餘球的最高點相差 10 呎（3.3 碼）。");
assert.equal(translate("Strike-location variation may be contributing to flight height, curve, strike quality."), "擊球點的變化可能與彈道高度、球路弧度、擊球品質有關。");
assert.match(translate("Horizontal strike spot and vertical strike spot consistency is ±13.2 mm and ±6.8 mm, above the ±5.7 mm limit."), /^擊球點左右變動 ±13\.2 mm，上下變動 ±6\.8 mm/);
const strikeSummary = {
  nodeType: 3,
  parentNode: { id: "sum", nodeName: "P" },
  nodeValue: "Your Mid iron (5-7) height is not steady. Your Mid iron (5-7) sample includes a clear contact-related distance loss. One costly short-carry miss also stood out.",
};
localeWindow.__zhDeco(strikeSummary);
assert.equal(strikeSummary.nodeValue, "這組球的彈道高度不太穩。有一球沒打紮實，飛行距離也明顯偏短。");
assert.equal(translate("Average low point is 2.5 in after the ball; target is 0–4 in before the ball. Consistency is ±2.3 in against a ±3 in limit."), "平均最低點在通過球後 2.5 吋；目標是 到球前 0–4 吋。穩定度 ±2.3 吋，上限 ±3 吋。");
assert.equal(translate("Target: 1 in before to 2 in after the ball"), "目標：到球前 1 吋至通過球後 2 吋");
assert.equal(translate("⚠ Too high for this club"), "⚠ 高於這支球桿的一般範圍");
assert.equal(translate("⚠ Too low for this club"), "⚠ 低於這支球桿的一般範圍");
assert.equal(translate("⚠ Low point is before the ball"), "⚠ 最低點在球前");
assert.equal(translate("Low-point delivery may be contributing to carry distance and flight height."), "揮桿最低點可能影響飛行距離、彈道高度。");
assert.equal(translate("Low-point delivery may be contributing to strike quality."), "揮桿最低點可能影響擊球品質。");
assert.equal(translate("No CSV selected"), "尚未選擇 CSV 檔");
assert.equal(translate("Goal: height range within 4 yards."), "目標：各球最高點相差不超過 4 碼。");
assert.equal(translate("Goal: medium flight; height range within 4 yards."), "目標：中彈道，各球最高點相差不超過 4 碼。");
assert.equal(translate("Range (Max − Min): 18 ft."), "範圍（最大值 − 最小值）：18 呎。");
assert.equal(translate("Mean ± Tolerance"), "平均值 ± 容許值");
assert.equal(translate("Average strike is 11.2 mm toward the heel and 8.7 mm low, 14.2 mm from face centre."), "平均擊球點偏跟端 11.2 mm、偏低 8.7 mm，離桿面中心 14.2 mm。");
assert.equal(translate("Average strike is 12 mm toward the toe and 8 mm high, outside the driver target zone."), "平均擊球點偏趾端 12 mm、偏高 8 mm，超出一號木目標區。");
assert.equal(translate("Average strike is 8 mm low, 8 mm from face centre."), "平均擊球點偏低 8 mm，離桿面中心 8 mm。");
assert.match(translate("Mostly draw spin (6 of 10 shots), curve amount varies up to ±2.9°."), /±2\.9°。$/);
assert.match(translate("10 of 10 shots matched your medium-flight goal; peaks 77–98 ft; height range 21 ft (7 yards)."), /77–98 呎/);
assert.equal(translate("Medium flight 77–102 ft"), "中彈道 77–102 呎");
assert.equal(translate("Swing geometry: possible causes"), "揮桿幾何數據：可能相關的因素");
assert.match(translate("Average 3.5 in after the ball · Consistency ±1.5 in · Consistency goal within ±1.75 in"), /球後 3\.5 吋.*±1\.75 吋/);
const summary = {
  nodeType: 3,
  parentNode: { id: "sum", nodeName: "P" },
  nodeValue: "The curve on your Short iron (8-PW) shots changes too much shot to shot. Your Short iron (8-PW) flight matches your medium-flight goal, but height is not steady. One big left miss also stood out.",
};
localeWindow.__zhDeco(summary);
assert.doesNotMatch(summary.nodeValue, /[A-Za-z]{3,}/);
assert.match(summary.nodeValue, /彎曲方向或幅度.*中彈道.*一球明顯偏左/);
const shotModel = await readFile(path.join(root, "public", "shot-model.js"), "utf8");

const { default: deployedWorker } = await import(pathToFileURL(path.join(root, "dist", "server", "index.js")));
for (const route of ["/ai-preview.js", "/ai-payload.js", "/ai-preview.css", "/server/gemini.mjs"]) {
  const response = await deployedWorker.fetch(new Request("https://test.invalid" + route));
  assert.equal(response.status, 404, "Prototype and server source are not public routes");
}
const api = await deployedWorker.fetch(new Request("https://test.invalid/api/ai-analysis"));
assert.equal(api.status, 405, "Production Worker includes the analysis endpoint");
assert.equal(api.headers.get("allow"), "POST");
const phase3Assets = Object.fromEntries(await Promise.all(["phase3a.js", "phase3b.js", "phase3a-report.js", "analysis-payload.js"].map(async name =>
  ["/" + name, await readFile(path.join(root, "public", name), "utf8")])));
const servedAssets = {...phase3Assets,"/":html,"/app.js":app,"/shot-model.js":shotModel,"/i18n.js":i18n,"/styles.css":styles};
for (const [route, expected] of Object.entries(servedAssets)) {
  const response = await deployedWorker.fetch(new Request("https://test.invalid" + route));
  assert.equal(response.status, 200, "Worker serves " + route);
  const body = await response.text();
  assert.equal(body, expected, "Worker serves the exact tested source for " + route);
  assert.doesNotMatch(body, /ANTHROPIC_API_KEY|GEMINI_API_KEY|OPENAI_API_KEY|x-goog-api-key/);
}

assert.equal(hosting.project_id, "appgprj_6aff76f11fb48191bee526a4aea6a060");
assert.equal(hosting.static, undefined, "Sites builds must deploy the Worker rather than a static directory");
assert.match(worker, /Golf Shot Analyzer/);
assert.doesNotMatch(worker, /\/api\/analyze|golf-shot-analyzer-rho\.vercel\.app/);
assert.match(html, /Tap or drag your shot CSV here/);
assert.doesNotMatch(html, /value="unsure"|Help me find what to improve/);
assert.doesNotMatch(app, /Help me find what to improve/);
assert.doesNotMatch(i18n, /Help me find what to improve|幫我找出要改善的地方/);
assert.match(html, /<script src="\/shot-model\.js"><\/script>/);
assert.match(shotModel, /const GRAPH=Object\.freeze/);
assert.match(shotModel, /function analyzeSession\(source,options=/);
assert.match(shotModel, /kind:'hypothesis'/);
assert.match(shotModel, /function notableEvents\(shots,options=/);
assert.match(shotModel, /function flightResultDescription\(type,signals\)/);
assert.doesNotMatch(shotModel, /other flight-height results/);
assert.match(shotModel, /function eventDependency\(type,items,shots,options\)/);
assert.match(shotModel, /function eventBaselineStable\(type,items,shots,options\)/);
assert.match(worker, /\/shot-model\.js/);
assert.match(app, /const decision=phase3aDecision\(\)/);
assert.match(app, /drawPhase3A\(decision,duplicates,report,impact\)/);
assert.match(app, /function outcomeSummary\(shots,club,consistency\)/);
assert.match(shotModel, /function evaluateConsistency\(/);
assert.doesNotMatch(app, /Measured outcome checks/);
assert.doesNotMatch(app, /function drawOutcomeChecks\(\)/);
assert.match(app, /Why it matters here:<\/b>/);
assert.match(html, /Ball-flight assessments/);
assert.match(html, /See official consistency checks/);
assert.doesNotMatch(html, /We traced each ball-flight priority back/);
assert.doesNotMatch(html, /Why this is happening/);
assert.match(styles, /\.factor-priority\{/);
assert.match(i18n, /'Priority 1':'優先重點 1','Priority 2':'優先重點 2'/);
assert.match(app, /Key example:<\/b>/);
assert.match(app, /function drawNotable\(events\)/);
assert.match(app, /function reportConfidence\(events\)/);
assert.match(app, /How reliable is this analysis\?/);
assert.match(app, /The numbers suggest a possible reason, but one shot cannot prove it\./);
assert.doesNotMatch(app, /Notable-shot result/);
assert.match(html, /id="notable-section"/);
assert.match(styles, /#notable-section>h2\{font-size:20px\}/);
assert.match(html, /<h2>Shots summary<\/h2>/);
assert.match(html, /<h2>What you do well<\/h2>[\s\S]*id="strong"/);
assert.match(html, /<h2>What should I improve\?<\/h2>[\s\S]*id="weak"/);
assert.match(app, /class="card summary-card outcome-priority"/);
assert.match(app, /class="strength-list"/);
assert.doesNotMatch(app, /<h3>✅ What you do well<\/h3>/);
assert.match(html, /One shot that stands out from an otherwise stable pattern\./);
assert.match(app, /function outcomePriorities\(\)/);
assert.match(app, /function buildPracticePlan\(/);
assert.match(app, /const plan=d\.practicePlan\|\|\[\],actions=practiceActions\(plan\)/);
assert.match(app, /function drawFlight\(actions\).*drawBridge\(actions\)/);
assert.match(app, /data-practice-id=/);
assert.match(app, /function pairedDeliveryEvidence\(/);
assert.doesNotMatch(worker, /7-iron-11-shots-6106-6116|golf_driver_10_shots|golf_5_hybrid_10_shots|golf_8_iron_10_shots/);
assert.match(app, /Your next-session focus/);
assert.match(app, /function priorityActionTitleHtml\(priority\)/);
assert.match(app, /function shapePriorityDetail\(r\)/);
assert.doesNotMatch(app, /function priorityActionPhrase/);
assert.match(app, /reportCopyHtml\(d.summary\|\|'',d.summaryZh\)/);
assert.doesNotMatch(app, /<span>Monitor<\/span>/);
assert.doesNotMatch(app, /getElementById\('wksub'\)|\$\('wksub'\)/);
assert.doesNotMatch(html, /id="wksub"/);
assert.doesNotMatch(app, /Pattern problem/);
assert.doesNotMatch(app, /Consistency problem/);
assert.match(app, /function lowPointProfile\(clubName,mean,consistency\)/);
assert.match(app, /face_to_path:\['f2p','f2p'\]/);
assert.match(app, /Center your strike/);
assert.match(app, /Horizontal strike spot/);
assert.match(app, /Vertical strike spot/);
assert.match(app, /Too low on the face/);
assert.match(app, /Driver target: 6 mm heel to 12 mm toe/);
assert.match(app, /Move into driver strike zone/);
assert.match(app, /Consistency rating:/);
assert.doesNotMatch(app, /const LAWS=\[\['Strike spot','centeredness_mm'/);
assert.match(app, /This speed still counts toward consistency/);
assert.doesNotMatch(app, /sample\.json\(PROMPT/);
assert.match(app, /Medium flight/);
assert.match(app, /three feet equal one yard/);
assert.match(app, /maxHeight\+' ft'/);
assert.match(app, /maxCarry\+' yd'/);
assert.match(app, /stroke-width="2\.2" stroke-linecap="round"/);
assert.doesNotMatch(app, /stroke-width="2" stroke-dasharray="4 3"/);
assert.match(html, /accept="\.csv,text\/csv"/);
assert.doesNotMatch(html, /accept="image\/\*/);
assert.doesNotMatch(worker, /ANTHROPIC_API_KEY|OPENAI_API_KEY/);
assert.doesNotMatch(worker, /unknown-club-11-shots/);
assert.doesNotMatch(html, /claude-shim/);

console.log("Site artifact is valid");
