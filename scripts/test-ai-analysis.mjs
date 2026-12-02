import assert from "node:assert/strict";
import test from "node:test";
import { analyzeSession, createAnalysisEndpoint } from "../server/gemini.mjs";
import { MAX_BYTES, sessionSchema } from "../server/schema.mjs";

const baseline = {
  version: 2,
  context: { hand: "right", handicap: "mid", mode: "normal", shape: null, height: null,
    source_mode: "unknown", classification: "BOTH",
    benchmarks: { landing_fraction: 0.05, landing_pass: 0.7, carry_fraction: 0.05, goal_match: 0.7, start: 0.5, spin_axis: 1 } },
  groups: [{
    id: "g1", club: "driver",
    shots: Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      readings: { carry: i < 2 ? 198 : 243 + i, offline: i < 2 ? -27 : 1.5, ball_speed: i < 2 ? 133 : 149,
        apex: i < 2 ? 50 : 90, club_speed: 105, impact_offset: i < 2 ? -15 : 1, impact_height: 4,
        spin_axis: i < 2 ? -12 : -2.5, launch_dir: i < 2 ? -2.4 : 1, face_angle: i < 2 ? -2 : 1, path: 2.8 },
      excluded: [], shape: i < 2 ? "Hook" : "Draw", landing: i < 2 ? "miss" : "on_target",
      height_class: i < 2 ? "low" : "medium", height_band: [78, 100], face_reference: "local",
      curve_source: "unverified", offline_source: "unknown",
    })),
    means: { carry: 238.2 }, consistency: { carry: {
      status: "FAIL", method: "MEAN_BAND", count: 10, mean: 238.2, observed: 40.2, tolerance: 11.91,
    } },
    patterns: [], shapes: { Draw: 8, Hook: 2 },
    shape_goal: { target: null, matched: 0, eligible: 10, status: "not_requested" },
    height_goal: { target: null, matched: 0, eligible: 10, status: "not_requested" },
    accuracy: { on_target: 8, eligible: 10, verdict: "pass" },
    repeatability: "MEANINGFUL_VARIATION", suspect_club_speed: [], conflicting_launch: [],
  }],
};
const successful = output => ({ candidates: [{ finishReason: "STOP" }], text: JSON.stringify(output) });
const shot = (id, ...fields) => ({ kind: "shot", group: "g1", shot: id, fields });
const fact = (kind, field) => field ? { kind, group: "g1", field } : { kind, group: "g1" };
const statement = (en, zh, ...evidence) => ({ copy: { en, zh }, evidence });
const report = ({
  main_problem: statement("Most shots finished in play, with a few much shorter carries.", "大多數球落在目標區內，但有些球的飛行距離明顯較短。", fact("accuracy"), fact("consistency", "carry")),
  evidence: [
    statement("Compare the short shot with a more typical one: {{1}} versus {{2}}.",
      "比較短球和較典型的一球：{{1}} 對照 {{2}}。",
      shot(1, "carry", "ball_speed", "club_speed"), shot(4, "carry", "ball_speed", "club_speed")),
  ],
  strengths: [statement("Most shots landed in the corridor.", "大多數球落在目標區內。", fact("accuracy"))],
  physics_interpretation: [
    { ...statement("The shorter carry came with lower ball speed at the same club speed. The strike-location contrast is consistent with reduced energy transfer.",
      "飛行距離較短時，桿頭速度相同，球速卻較低。擊球位置的差異與能量轉移較少相符。",
      shot(1, "impact_offset", "impact_height", "ball_speed", "club_speed", "carry"),
      shot(4, "impact_offset", "impact_height", "ball_speed", "club_speed", "carry")),
      factor: "contact", level: "supported_association" },
  ],
  improvement_focuses: [
    { ...statement("Make the short misses less frequent by improving carry repeatability.", "提高飛行距離的重現性，減少明顯偏短的球。",
      fact("consistency", "carry")), outcome: "carry" },
  ],
  uncertainties: [],
  next_session_goal: {
    ...statement("With the same club, reduce the largest carry deviation and check it against {{1}}.",
      "使用同一支球桿，縮小飛行距離的最大偏差，並用 {{1}} 核對。", fact("benchmark", "carry_fraction")), outcome: "carry",
  },
});
const mock = fn => ({ models: { generateContent: async options =>
  successful(fn(JSON.parse(options.contents), options)) } });
const analysis = (session, makeReport = () => report) => analyzeSession(session, { client: mock(makeReport), model: "test-model" });

test("passes model-written coaching through verified bilingual citations and official facts", async () => {
  const session = structuredClone(baseline);
  const result = await analysis(session, (data, request) => {
    assert.deepEqual(data, session);
    assert.equal(data.catalog, undefined);
    assert.equal(data.priorities, undefined);
    assert.equal(request.model, "test-model");
    assert.equal(request.config.responseMimeType, "application/json");
    assert.equal(request.config.responseJsonSchema.additionalProperties, false);
    assert.match(request.config.systemInstruction, /functional Normal Shot Draw or Fade/);
    assert.match(request.config.systemInstruction, /never type them/i);
    return report;
  });
  assert.match(result.evidence[0].copy.en, /Compare the short shot.*Shot 1.*Carry 198 yd.*Shot 4.*Carry 246 yd/);
  assert.match(result.evidence[0].copy.zh, /第 1 球.*飛行距離 198 碼.*第 4 球.*飛行距離 246 碼/);
  assert.equal(result.evidence[0].citations.length, 0);
  assert.match(result.main_problem.citations[0].en, /PASS.*8\/10/);
  assert.match(result.main_problem.citations[1].en, /FAIL.*Max deviation from mean 40\.2 yd/);
  assert.equal(result.physics_interpretation[0].level, "supported_association");
  assert.match(result.physics_interpretation[0].copy.en, /energy transfer/);
  assert.match(result.next_session_goal.copy.en, /5%/);
  assert.deepEqual(session, baseline);
});

test("blocks invented numbers, unknown shot refs, missing readings and mismatched citation markers", async () => {
  const edits = [
    response => { response.evidence[0].copy.en = "Shot 40 carried 333 yards."; },
    response => { response.evidence[0].copy.zh = "第十球的飛行距離是三百碼。"; },
    response => { response.evidence[0].copy.en = "That shot carried two hundred yards."; },
    response => { response.evidence[0].evidence[0].shot = 59; },
    response => { response.evidence[0].evidence[0].fields = ["swing_plane"]; },
    response => { response.evidence[0].copy.zh = "短球值得比較：{{1}}。"; },
    response => { response.improvement_focuses[0].evidence = [fact("coverage", "path")]; },
    response => { response.next_session_goal.outcome = "landing"; },
    response => { response.improvement_focuses = Array(3).fill(response.improvement_focuses[0]); },
  ];
  for (const edit of edits) {
    const response = structuredClone(report);
    edit(response);
    await assert.rejects(analysis(baseline, () => response), { code: "invalid_model_report" });
  }
});

test("functional normal Draw can receive observations and no focus or goal", async () => {
  const session = structuredClone(baseline);
  const group = session.groups[0];
  group.shapes = { Draw: 10 };
  group.accuracy.on_target = 10;
  group.consistency.carry.status = "PASS";
  session.context.classification = "NEITHER";
  for (const shot of group.shots) {
    shot.shape = "Draw";
    shot.landing = "on_target";
  }
  const result = await analysis(session, () => ({
    main_problem: statement("The draw is serving your normal shot.", "Draw 小曲球符合你的慣用球路需求。", fact("shapes"), fact("accuracy")),
    evidence: [statement("The ball curved back into the target corridor.", "球彎回目標區。", fact("accuracy"))],
    strengths: [], physics_interpretation: [], improvement_focuses: [], uncertainties: [], next_session_goal: null,
  }));
  assert.deepEqual(result.improvement_focuses, []);
  assert.equal(result.next_session_goal, null);
  assert.match(result.main_problem.citations[0].en, /Draw × 10/);
});

test("accepts a new low-flight interpretation without a selected height goal or rule-engine factor", async () => {
  const session = structuredClone(baseline);
  const group = session.groups[0];
  group.shots[0].readings.dyn_loft = 6.5;
  group.shots[0].readings.launch = 6;
  group.shots[3].readings.dyn_loft = 12.5;
  group.shots[3].readings.launch = 10.5;
  group.consistency.apex = { status: "FAIL", method: "TOTAL_RANGE", count: 10, mean: 82, observed: 40, tolerance: 18 };
  const refs = [shot(1, "dyn_loft", "launch", "apex", "height_band"), shot(4, "dyn_loft", "launch", "apex")];
  const result = await analysis(session, () => ({
    ...report,
    physics_interpretation: [{ ...statement("Lower delivered loft coincided with lower launch and apex. Compare this relationship on more shots before drawing a conclusion.",
      "較低的動態仰角伴隨較低的起飛仰角及彈道最高點。可再多比較幾球，再下結論。", ...refs),
      factor: "dyn_loft", level: "supported_association" }],
    improvement_focuses: [{ ...statement("Reduce the low-flight misses.", "減少彈道明顯偏低的球。", ...refs), outcome: "height" }],
    next_session_goal: { ...statement("On the same club and target, track whether fewer shots finish below the speed-based apex band.",
      "使用同一球桿和目標，記錄低於桿頭速度對應高度範圍的球是否減少。", ...refs), outcome: "height" },
  }));
  assert.equal(result.physics_interpretation[0].factor, "dyn_loft");
  assert.equal(result.physics_interpretation[0].level, "supported_association");
  assert.match(result.next_session_goal.citations[0].en, /Medium apex reference 78–100 ft/);
  const rangeResponse = await analysis(session, () => ({ ...report,
    evidence: [statement("The flight height varied more than the carry alone reveals.", "彈道高度有變化，從飛行距離看不出全部情況。", fact("consistency", "apex"))] }));
  assert.match(rangeResponse.evidence[0].citations[0].en, /Max − min 40 ft \(limit 18 ft\)/);
});

test("keeps conflicting or calculated directional data preliminary and displays physical handedness", async () => {
  const session = structuredClone(baseline);
  session.context.hand = "left";
  session.context.source_mode = "trackman_indoor";
  session.groups[0].conflicting_launch = [1];
  const response = structuredClone(report);
  response.physics_interpretation = [{
    ...statement("The reported tilt could be related to delivery, but the start readings conflict.",
      "記錄的旋轉軸傾角可能與擊球有關，但起飛方向讀值不一致。",
      shot(1, "face_angle", "spin_axis", "launch_dir", "offline"), shot(4, "face_angle", "spin_axis")),
    factor: "face_angle", level: "supported_association",
  }];
  response.uncertainties = [statement("Strike-axis coverage limits the comparison.", "擊球位置數據的涵蓋率限制了對照。", shot(1, "impact_height"))];
  delete session.groups[0].shots[0].readings.impact_height;
  const result = await analysis(session, () => response);
  const interpretation = result.physics_interpretation[0];
  assert.equal(interpretation.level, "plausible_relationship");
  assert.match(interpretation.citations[0].en, /readings conflict.*may be calculated.*Landing offset 27 yd/);
  assert.match(result.uncertainties[0].citations[0].zh, /未記錄/);
});

test("four relevant measurements on different shots do not equal paired evidence", async () => {
  const response = structuredClone(report);
  const item = response.physics_interpretation[0];
  item.evidence = [shot(1, "impact_offset", "ball_speed"), shot(2, "impact_offset"), shot(4, "ball_speed")];
  assert.equal((await analysis(baseline, () => response)).physics_interpretation[0].level, "plausible_relationship");
  item.evidence.shift();
  await assert.rejects(analysis(baseline, () => response), { code: "invalid_model_report" });
});

test("allows two separately grounded outcomes and preserves official direction when mirrored", async () => {
  const session = structuredClone(baseline);
  const group = session.groups[0];
  session.context.hand = "left";
  group.shots.slice(0, 8).forEach(shot => {
    shot.readings.offline = -27;
    shot.landing = "miss";
  });
  group.accuracy = { on_target: 2, eligible: 10, verdict: "fail" };
  group.patterns = [{ outcome: "landing", variant: -1, shots: [1, 2, 3, 4, 5, 6, 7, 8], count: 8, eligible: 10 }];
  const result = await analysis(session, () => ({
    ...report,
    evidence: [statement("Most shots finished to the right: {{1}}.", "大多數球落在右側：{{1}}。", fact("pattern", "landing"))],
    improvement_focuses: [
      { ...statement("Bring right-side finishes closer to the target corridor.", "讓偏右落點靠近目標區。", fact("pattern", "landing")),
        outcome: "landing" },
      ...report.improvement_focuses,
    ],
  }));
  assert.match(result.evidence[0].copy.en, /Right side.*8\/10/);
  assert.match(result.evidence[0].copy.zh, /偏右/);
  assert.equal(result.improvement_focuses.length, 2);
});

test("invalid normal-shot intention and invalid flag IDs never reach the model", async () => {
  const session = structuredClone(baseline);
  session.context.shape = "Straight";
  await assert.rejects(analysis(session, () => assert.fail("Unexpected API call")), { code: "invalid_session" });
  session.context.shape = null;
  session.groups[0].conflicting_launch = [59];
  await assert.rejects(analysis(session, () => assert.fail("Unexpected API call")), { code: "invalid_session" });
});

const origin = "https://golf.example";
const path = origin + "/api/ai-analysis";
const validHeaders = { "content-type": "application/json", origin, "oai-authenticated-user-id": "ci-user" };
function post(input = baseline, headers = validHeaders) {
  return new Request(path, { method: "POST", headers, body: JSON.stringify(input) });
}

test("production endpoint rejects wrong method, origin, anonymous use, media, size and schema", async () => {
  const endpoint = createAnalysisEndpoint();
  assert.equal((await endpoint(new Request(path), {})).status, 405);
  assert.equal((await endpoint(post(baseline, { ...validHeaders, origin: "https://external.invalid" }), {})).status, 403);
  const { ["oai-authenticated-user-id"]: ignored, ...anonymous } = validHeaders;
  assert.equal((await endpoint(post(baseline, anonymous), {})).status, 401);
  assert.equal((await endpoint(post(baseline, { ...validHeaders, "content-type": "text/plain" }), {})).status, 415);
  assert.equal((await endpoint(post("a".repeat(MAX_BYTES)), {})).status, 413);
  assert.equal((await endpoint(post({ raw_csv: "skip validation" }), {})).status, 400);
  const unavailable = await endpoint(post(), {});
  assert.equal(unavailable.status, 503);
  assert.deepEqual(await unavailable.json(), { error: "not_configured" });
  assert.equal((await endpoint(post(), { GEMINI_API_KEY: "mock", GEMINI_MODEL: "a/b?x=y" })).status, 503);
});

test("Google GenAI verifies the configured model and sends the shared prompt and schema", async t => {
  let modelChecks = 0;
  let generations = 0;
  const name = "models/gemini-test-configured";
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = input instanceof Request ? input : new Request(input, options);
    assert.equal(new URL(request.url).origin, "https://generativelanguage.googleapis.com");
    assert.equal(request.headers.get("x-goog-api-key"), "mock-gemini-key");
    if (request.method === "GET") {
      assert.ok(request.url.endsWith("/" + name));
      modelChecks++;
      return Response.json({ name, supportedGenerationMethods: ["generateContent"] });
    }
    assert.ok(request.url.endsWith("/" + name + ":generateContent"));
    const body = await request.json();
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), baseline);
    assert.match(body.systemInstruction.parts[0].text, /functional Normal Shot Draw or Fade/);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    const schema = body.generationConfig.responseJsonSchema;
    assert.equal(schema.additionalProperties, false);
    assert.equal(schema.properties.improvement_focuses.maxItems, 2);
    assert.ok(schema.properties.strengths);
    assert.match(JSON.stringify(schema), /"enum":\["shot","mean","consistency"/);
    assert.doesNotMatch(JSON.stringify(schema), /"\$schema"|"const"|"maxLength"/);
    generations++;
    return Response.json({ candidates: [{
      finishReason: "STOP", content: { role: "model", parts: [{ text: JSON.stringify(report) }] },
    }] });
  });
  const endpoint = createAnalysisEndpoint();
  for (let index = 0; index < 2; index++) {
    const response = await endpoint(post(), { GEMINI_API_KEY: "mock-gemini-key", GEMINI_MODEL: "gemini-test-configured" });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const actual = await response.json();
    assert.match(actual.evidence[0].copy.en, /Shot 1.*198 yd/);
    assert.match(actual.evidence[0].copy.zh, /第 1 球.*198 碼/);
    assert.match(actual.strengths[0].citations[0].en, /PASS.*8\/10/);
  }
  assert.equal(modelChecks, 1);
  assert.equal(generations, 2);
});

test("Gemini rejects ungrounded, truncated or blocked reports", async () => {
  const unsupported = structuredClone(report);
  unsupported.evidence[0].evidence[0].shot = 59;
  for (const response of [
    successful(unsupported),
    { candidates: [{ finishReason: "STOP" }], text: "{incomplete" },
    { candidates: [{ finishReason: "MAX_TOKENS" }], text: JSON.stringify(report) },
    { promptFeedback: { blockReason: "SAFETY" } },
  ]) {
    await assert.rejects(analyzeSession(baseline, { client: { models: { generateContent: async () => response } }, model: "test-model" }),
      { message: "invalid_model_report" });
  }
});

test("unavailable model and provider timeout return no coaching report", async t => {
  let mode = "missing";
  let generated = false;
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = input instanceof Request ? input : new Request(input, options);
    if (request.method === "GET") {
      if (mode === "missing") return Response.json({ error: { code: 404, message: "Not found", status: "NOT_FOUND" } }, { status: 404 });
      return Response.json({ name: "models/gemini-3.1-flash-lite", supportedGenerationMethods: ["generateContent"] });
    }
    generated = true;
    return new Promise(() => {});
  });
  const endpoint = createAnalysisEndpoint({ timeoutMs: 90 });
  const env = { GEMINI_API_KEY: "mock-gemini-key" };
  const missing = await endpoint(post(), env);
  assert.equal(missing.status, 503);
  assert.deepEqual(await missing.json(), { error: "model_unavailable" });
  assert.equal(generated, false);
  mode = "available";
  const expired = await endpoint(post(), env);
  assert.equal(expired.status, 504);
  assert.deepEqual(await expired.json(), { error: "analysis_timeout" });
  assert.equal(generated, true);
});

test("Gemini distinguishes invalid keys from rejected generation requests", async t => {
  let mode = "invalid-key";
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = input instanceof Request ? input : new Request(input, options);
    if (request.method === "GET" && mode === "bad-request") {
      return Response.json({ name: "models/gemini-3.1-flash-lite", supportedGenerationMethods: ["generateContent"] });
    }
    return Response.json({ error: { code: 400, details: mode === "invalid-key" ? [{ reason: "API_KEY_INVALID" }] : [] } }, { status: 400 });
  });
  const endpoint = createAnalysisEndpoint();
  const env = { GEMINI_API_KEY: "mock-key" };
  assert.deepEqual(await (await endpoint(post(), env)).json(), { error: "gemini_key_rejected" });
  mode = "bad-request";
  assert.deepEqual(await (await endpoint(post(), env)).json(), { error: "gemini_request_rejected" });
});

test("Gemini can retry a rejected constrained request in JSON mode with full validation", async () => {
  let calls = 0;
  let invalid = false;
  const client = { models: { generateContent: async ({ config }) => {
    calls++;
    if (config.responseJsonSchema) throw Object.assign(new Error("Schema rejected"), { status: 400 });
    assert.equal(config.responseMimeType, "application/json");
    assert.match(config.systemInstruction, /Return only (a JSON object following this schema|JSON with this structure)/);
    const output = structuredClone(report);
    if (invalid) output.evidence[0].evidence[0].shot = 60;
    return successful(output);
  } } };
  assert.ok((await analyzeSession(baseline, { client, model: "test-model" })).evidence.length);
  assert.equal(calls, 2);
  invalid = true;
  await assert.rejects(analyzeSession(baseline, { client, model: "test-model" }), { code: "invalid_model_report" });
  assert.equal(calls, 5);
});


test("a rejected citation triggers one verified rewrite", async () => {
  let calls = 0;
  const client = { models: { generateContent: async ({ config }) => {
    const output = structuredClone(report);
    if (++calls === 1) output.evidence[0].evidence[0].shot = 60;
    else {
      assert.match(config.systemInstruction, /previous report failed verification/);
      assert.equal(config.responseJsonSchema, undefined);
      return successful({ ref: 2, summary: { en: "Your landing pattern held together.", zh: "你的落點表現穩定。" },
        observation: { en: "Most shots found the target corridor.", zh: "大多數球落在目標區內。" } });
    }
    return successful(output);
  } } };
  const result = await analyzeSession(baseline, { client, model: "test-model" });
  assert.equal(result.limited, true);
  assert.match(result.evidence[0].citations[0].en, /8\/10 on target/);
  assert.equal(calls, 2);
});
