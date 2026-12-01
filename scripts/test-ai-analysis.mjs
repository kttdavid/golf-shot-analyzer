import assert from "node:assert/strict";
import { createServer } from "node:http";
import test from "node:test";
import OpenAI from "openai";
import { analyzeSession, createAnalysisEndpoint } from "../prototype/ai-analysis.mjs";
import { buildCatalog } from "../prototype/catalog.mjs";
import { MAX_BYTES, sessionSchema } from "../prototype/schema.mjs";

const baseline = {
  version: 1,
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
    repeatability: "MEANINGFUL_VARIATION", suspect_club_speed: [],
  }],
  priorities: [{
    id: "p1", group: "g1", outcome: "carry", characteristic: "INTERMITTENT", band: "SEVERE",
    shots: [1, 2], conflicting_shots: [],
    comparisons: [1, 2].map(affected => ({ factor: "contact", affected, reference: affected + 3,
      responses: ["ball_speed", "carry"], method: "RELATIVE" })),
    recommendations: [{ factor: "contact", direction: "STABILIZE", kind: "COMPARISON_SUPPORTED", consistency: true }],
  }],
};
const successful = output => ({ status: "completed", output_text: JSON.stringify(output) });
const plan = (catalog, choose = {}) => ({
  main_problem: catalog.priorities[0]?.id ?? null,
  evidence: catalog.facts.filter(fact => fact.type === "shot_flight").slice(0, 2).map(fact => fact.id),
  physics_interpretation: catalog.relationships.filter(item => item.level === "physics_compatible").slice(0, 1).map(item => item.id),
  improvement_focuses: catalog.priorities.map(priority => ({
    priority_id: priority.id, support_id: catalog.supports.find(item => item.priority === priority.id)?.id ?? null,
  })),
  uncertainties: [], next_session_goal: catalog.priorities[0]?.id ?? null, ...choose,
});
const mock = fn => ({ responses: { create: async options => {
  const input = JSON.parse(options.input[1].content);
  return successful(fn(input.catalog, options, input.session));
} } });
const analysis = (session, makePlan = catalog => plan(catalog)) => analyzeSession(session, { client: mock(makePlan), model: "test-model" });

test("binds checked shot facts, official outcomes, supported focus and both languages", async () => {
  const session = structuredClone(baseline);
  assert.ok(sessionSchema.safeParse(session).success);
  const report = await analysis(session, (catalog, request) => {
    assert.equal(request.model, "test-model");
    assert.equal(request.store, false);
    assert.equal(request.text.format.type, "json_schema");
    assert.equal(request.text.format.strict, true);
    assert.equal(request.text.format.schema.additionalProperties, false);
    assert.match(request.input[0].content, /Normal shots may legitimately be Draw or Fade/);
    return plan(catalog);
  });
  assert.match(report.evidence[0].en, /Shot 1.*Carry 198 yd/);
  assert.match(report.evidence[0].zh, /第 1 球.*飛行距離 198 碼/);
  assert.equal(report.physics_interpretation[0].level, "physics_compatible");
  assert.match(report.improvement_focuses[0].recommendation.en, /strike location consistency/);
  assert.equal(report.improvement_focuses[0].comparisons.length, 2);
  assert.match(report.next_session_goal.en, /±5%/);
  assert.deepEqual(session, baseline, "Prototype does not mutate the official data");
});

test("rejects invented facts and prose and withholds unapproved factor focus", async () => {
  await assert.rejects(analysis(baseline, catalog => plan(catalog, { evidence: ["Shot 900 carried 323"] })), { code: "invalid_model_report" });
  await assert.rejects(analysis(baseline, catalog => plan(catalog, { unsolicited: "change your wrist" })), { code: "invalid_model_report" });
  await assert.rejects(analysis(baseline, catalog => plan(catalog, { next_session_goal: "p2" })), { code: "invalid_model_report" });
  const report = await analysis(baseline, catalog => plan(catalog, { improvement_focuses: [{ priority_id: "p1", support_id: "s999" }] }));
  assert.equal(report.improvement_focuses[0].recommendation, null);
  assert.match(report.uncertainties.at(-1).en, /did not support a factor-specific change/);
});

test("no eligible priority means no focus or manufactured ball-flight goal", async () => {
  const session = structuredClone(baseline);
  session.context.classification = "NEITHER";
  session.priorities = [];
  const report = await analysis(session);
  assert.match(report.main_problem.en, /No improvement priority/);
  assert.deepEqual(report.improvement_focuses, []);
  assert.equal(report.next_session_goal, null);
});

test("indoor spin provenance, missing strike axis and flagged launch cannot promote an association", async () => {
  const session = structuredClone(baseline);
  session.context.source_mode = "trackman_indoor";
  session.priorities[0].outcome = "landing";
  session.priorities[0].comparisons.forEach(item => { item.responses = ["spin_axis"]; });
  session.priorities[0].conflicting_shots = [1];
  delete session.groups[0].shots[0].readings.impact_height;
  const catalog = buildCatalog(session);
  assert.equal(catalog.supports.length, 0);
  assert.ok(catalog.relationships.every(item => item.level === "measured_observation"));
  assert.ok(catalog.relationships.every(item => !item.copy.en.includes("High/low strike 0")));
  const report = await analysis(session);
  assert.match(report.uncertainties.map(item => item.en).join(" "), /Indoor TrackMan.*conflicting directional readings on shots 1/);
});

test("invalid normal-shot intention and invalid comparison IDs never reach the model", async () => {
  const session = structuredClone(baseline);
  session.context.shape = "Straight";
  await assert.rejects(analysis(session, () => assert.fail("Unexpected API call")), { code: "invalid_session" });
  session.context.shape = null;
  session.priorities[0].comparisons[0].reference = 59;
  await assert.rejects(analysis(session, () => assert.fail("Unexpected API call")), { code: "invalid_session" });
});

async function httpTest(t, options) {
  const server = createServer(createAnalysisEndpoint(options));
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  return "http://127.0.0.1:" + server.address().port + "/api/ai-analysis";
}
const post = (url, input, headers = {}) => fetch(url, {
  method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(input),
});

test("loopback endpoint rejects wrong method, origin, media, size and schema", async t => {
  const url = await httpTest(t, { client: mock(() => assert.fail("Unexpected API call")) });
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await post(url, baseline, { origin: "https://external.invalid" })).status, 403);
  assert.equal((await post(url, baseline, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post(url, "a".repeat(MAX_BYTES))).status, 413);
  assert.equal((await post(url, { raw_csv: "skip validation" })).status, 400);
});

test("without a key the endpoint returns a safe setup error", async t => {
  const url = await httpTest(t, { apiKey: "" });
  const response = await post(url, baseline);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "not_configured" });
});

test("official SDK sends a Responses request and mock transport returns a validated report", async t => {
  let requested = false;
  const client = new OpenAI({ apiKey: "mock-key", fetch: async (url, options) => {
    assert.match(String(url), /\/v1\/responses$/);
    const request = JSON.parse(options.body);
    assert.equal(request.store, false);
    const data = JSON.parse(request.input[1].content);
    const specification = request.text.format;
    assert.equal(specification.name, "ai_golf_analyst_preview");
    requested = true;
    return Response.json({ id: "resp_mock", object: "response", status: "completed", output: [{
      type: "message", role: "assistant", content: [{ type: "output_text", text: JSON.stringify(plan(data.catalog)), annotations: [] }],
    }] });
  } });
  const url = await httpTest(t, { client, model: "gpt-4.1-mini" });
  const response = await post(url, baseline, { origin: new URL(url).origin });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.match((await response.json()).evidence[0].en, /Shot 1.*198 yd/);
  assert.ok(requested);
});
