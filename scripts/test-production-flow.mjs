import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import worker from "../dist/server/index.js";

const origin = "https://golf.example";
const marker = "local-file-not-for-gemini";
const key = "server-only-mock-test-key";
const csv = "shot,club,carry_yd,offline_yd,height_ft,ball_speed_mph,club_speed_mph,launch_direction,spin_axis\n"
  + Array.from({length:10}, (_, i) => [901+i, marker, i===0?193:239+i, i===0?-25:1.5, i===0?48:89,
    i===0?129:149, 105, 0.2, -0.8].join(",")).join("\n");

function node(tag = "") {
  const classes = new Set();
  let html;
  return {
    nodeName: tag.toUpperCase(), value: "", textContent: "", dataset: {}, style: {}, disabled: false,
    parentElement: { classList: { add() {}, remove() {}, toggle() {} } },
    get innerHTML() { return html ?? this.textContent.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"); },
    set innerHTML(value) { html = value; },
    classList: {
      add(...names) { names.forEach(name => classes.add(name)); },
      remove(...names) { names.forEach(name => classes.delete(name)); },
      contains(name) { return classes.has(name); },
      toggle(name, force = !classes.has(name)) { if (force) classes.add(name); else classes.delete(name); },
    },
    addEventListener() {}, setAttribute() {}, appendChild() {}, querySelectorAll() { return []; }, closest() { return null; },
  };
}

async function browserSession(send, shortTimeout, fixture = csv, handicap = "low") {
  const nodes = new Map();
  const document = {
    getElementById(id) {
      if (!nodes.has(id)) nodes.set(id, node());
      return nodes.get(id);
    },
    createElement: node,
    createTreeWalker() { return { nextNode() { return false; } }; },
    addEventListener() {},
    querySelectorAll() { return []; },
  };
  const context = vm.createContext({
    document, console, window: { scrollTo() {}, addEventListener() {} },
    localStorage: { getItem() { return null; }, setItem() {} },
    File, Blob, URL, Response, AbortController, NodeFilter: { SHOW_TEXT: 4 },
    setTimeout: (fn, ms) => setTimeout(fn, ms === 35000 && shortTimeout() ? 30 : ms), clearTimeout,
    fetch: send,
  });
  context.window.window = context.window;
  const index = await worker.fetch(new Request(origin));
  const html = await index.text();
  assert.match(html, /Your game, <span>decoded<\/span>/);
  assert.match(html, /analysis-privacy.*Google Gemini/);
  assert.doesNotMatch(html, /AI Analysis Preview|Rule-Based Report/);
  assert.ok(!html.includes(key));
  for (const [_, asset] of html.matchAll(/<script src="([^"]+)"><\/script>/g)) {
    const response = await worker.fetch(new Request(origin + asset), { GEMINI_API_KEY: key });
    const source = await response.text();
    assert.equal(response.status, 200);
    assert.ok(!source.includes(key));
    assert.doesNotMatch(source, /GEMINI_API_KEY|generativelanguage\.googleapis\.com|x-goog-api-key/);
    vm.runInContext(source, context, { filename: asset });
    Object.assign(context, context.window);
  }
  const $ = id => document.getElementById(id);
  for (const [id, value] of Object.entries({ "s-level": handicap, "s-hand": "right", "s-club": "Driver", "s-mode": "normal" })) {
    $(id).value = value;
    $(id).onchange({ target: $(id) });
  }
  for (const id of ["p2", "load"]) $(id).classList.add("hide");
  $("file").onchange({ target: { files: [new File([fixture], marker + ".csv", { type:"text/csv" })], value: "" } });
  await vm.runInContext("uploadQueue", context);
  $.referenceReport = async () => {
    const legacy = await readFile(new URL("./fixtures/legacy-phase3-renderer.js", import.meta.url), "utf8");
    vm.runInContext(legacy + "\ndrawLegacyPhase3A(phase3aDecision());", context);
  };
  return $;
}

const expectedCopy = "The typical carry held up, with a short miss.";
function mockReport() {
  const cite = { kind:"shot", group:"g1", shot:1, fields:["carry"] };
  const accuracy = { kind:"accuracy", group:"g1" };
  const statement = (en, zh, reference) => ({ copy:{en,zh}, evidence:[reference] });
  return {
    main_problem: statement(expectedCopy, "大多數球的飛行距離穩定，但有一球特別短。", cite),
    evidence: [statement("The short miss is visible here: {{1}}.", "偏短的一球可見於 {{1}}。", cite)],
    strengths: [statement("Most shots stayed in the target corridor.", "大多數球落在目標區內。", accuracy)],
    improvement_focuses: [{ ...statement("Reduce the short carry misses.", "減少飛行距離偏短的球。", cite), outcome:"carry" }],
    physics_interpretation: [], uncertainties: [], next_session_goal: null,
  };
}

test("the shipped Worker supports CSV → Gemini → report and keeps failures out of the report", async t => {
  let requests = 0;
  let providerRequests = 0;
  let active = "pending";
  let release;
  let providerStarted;
  const started = new Promise(resolve => { providerStarted = resolve; });
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = input instanceof Request ? input : new Request(input, options);
    const url = new URL(request.url);
    assert.equal(url.origin, "https://generativelanguage.googleapis.com");
    assert.equal(request.headers.get("x-goog-api-key"), key);
    providerRequests++;
    if (request.method === "GET") return Response.json({
      name:"models/gemini-3.1-flash-lite", supportedGenerationMethods:["generateContent"],
    });
    const requestBody = await request.json();
    const payloadText = requestBody.contents[0].parts[0].text;
    assert.ok(!payloadText.includes(marker));
    assert.ok(!payloadText.includes(key));
    const session = JSON.parse(payloadText);
    assert.equal(session.context.handicap, "low");
    assert.equal(session.groups[0].shots.length, 10);
    assert.equal(session.groups[0].shots[0].id, 1);
    assert.equal(session.groups[0].shots[0].readings.carry, 193);
    assert.equal(session.groups[0].accuracy.on_target, 9);
    assert.equal(session.groups[0].consistency.carry.method, "MEAN_BAND");
    assert.equal(session.groups[0].consistency.carry.status, "FAIL");
    assert.equal(session.groups[0].consistency.apex.method, "TOTAL_RANGE");
    if (active === "pending") await new Promise(resolve => { release = resolve; providerStarted(); });
    if (active === "failure") {
      return Response.json({ error:{ code:429, message:"test quota", status:"RESOURCE_EXHAUSTED" } }, { status:429 });
    }
    if (active === "limited" && !requestBody.generationConfig.responseJsonSchema) {
      const compact = { ref: 2, summary: { en: "Total distance was inconsistent.", zh: "總距離不穩。" },
        observation: { en: "Most shots stayed in the target corridor.", zh: "大多數球落在目標區內。" } };
      return Response.json({ candidates:[{ finishReason:"STOP", content:{ role:"model", parts:[{text:JSON.stringify(compact)}] } }] });
    }
    if (active === "invalid" || active === "limited") {
      const report = mockReport();
      report.evidence[0].evidence[0].shot = 60;
      return Response.json({ candidates:[{ finishReason:"STOP", content:{ role:"model", parts:[{text:JSON.stringify(report)}] } }] });
    }
    return Response.json({ candidates:[{ finishReason:"STOP", content:{ role:"model", parts:[{text:JSON.stringify(mockReport())}] } }] });
  });
  const $ = await browserSession((route, options) => {
    requests++;
    assert.equal(route, "/api/ai-analysis");
    if (active === "browser-timeout") {
      return new Promise((_, reject) => options.signal.addEventListener("abort", () => reject(options.signal.reason), { once:true }));
    }
    const headers = { ...options.headers, origin, "oai-authenticated-user-id":"mock-signed-in-visitor" };
    return worker.fetch(new Request(origin + route, { ...options, headers }), { GEMINI_API_KEY:key });
  }, () => active === "browser-timeout");
  assert.equal(requests, 0);
  assert.equal(providerRequests, 0);
  assert.equal($("go").disabled, false);
  const click = $("go").onclick();
  await Promise.race([started, click.then(() => assert.fail("Analysis stopped before Gemini generation. " + $("err").innerHTML))]);
  assert.equal($("load").classList.contains("hide"), false);
  assert.equal($("p2").classList.contains("hide"), true);
  assert.equal($("go").disabled, true);
  release();
  await click;
  assert.equal($("p2").classList.contains("hide"), false);
  assert.match($("sum").innerHTML, /9 of 10 measured shots landed on target/);
  assert.match($("analysis-evidence").innerHTML, /The typical carry held up/);
  assert.match($("analysis-evidence").innerHTML, /Shot 1 · Carry 193 yd/);
  assert.match($("analysis-evidence").innerHTML, /第 1 球・飛行距離 193 碼/);
  assert.match($("weak").innerHTML, /Reduce the short carry misses/);
  assert.match($("strong").innerHTML, /9 of 10 measured shots landed on target/);
  assert.match($("weak").innerHTML, /Technical analysis/);
  assert.match($("disp").innerHTML, /<svg/);
  assert.match($("cons").innerHTML, /Mean ± Tolerance/);
  assert.match($("gl-list").innerHTML, /Carry/);
  assert.equal(requests, 1);

  const officialSummary = $("sum").innerHTML;
  const originalStrengths = $("strong").innerHTML;
  const priorities = [...$("weak").innerHTML.matchAll(/data-improvement-id="([^"]+)"/g)].map(match => match[1]);
  assert.ok(priorities.length > 0);
  active = "limited";
  await $("go").onclick();
  assert.equal($("p2").classList.contains("hide"), false);
  assert.equal($("sum").innerHTML, officialSummary);
  assert.equal($("strong").innerHTML, originalStrengths);
  assert.deepEqual([...$("weak").innerHTML.matchAll(/data-improvement-id="([^"]+)"/g)].map(match => match[1]), priorities);
  assert.match($("weak").innerHTML, /Technical analysis/);
  assert.match($("analysis-evidence").innerHTML, /Most shots stayed in the target corridor/);
  assert.doesNotMatch($("analysis-evidence").innerHTML, /Total distance|總距離/i);

  for (const [mode, message] of [["failure", /Gemini is busy/], ["invalid", /response could not be verified/],
    ["browser-timeout", /Gemini took too long/]]) {
    active = mode;
    await $("go").onclick();
    assert.equal($("load").classList.contains("hide"), true);
    assert.equal($("p2").classList.contains("hide"), true);
    assert.equal($("p1").classList.contains("hide"), false);
    assert.match($("err").innerHTML, message);
    assert.equal($("go").disabled, false);
  }
});


test("the driver fixture keeps the original report when Gemini returns only a summary", async t => {
  const fixture = await readFile(new URL("./fixtures/golf_driver_10_shots.csv", import.meta.url), "utf8");
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const request = input instanceof Request ? input : new Request(input, options);
    if (request.method === "GET") return Response.json({
      name: "models/gemini-fixture", supportedGenerationMethods: ["generateContent"],
    });
    const body = await request.json();
    const session = JSON.parse(body.contents[0].parts[0].text);
    assert.equal(session.context.handicap, "mid");
    assert.equal(session.groups[0].accuracy.on_target, 5);
    assert.equal(session.groups[0].shots[0].readings.carry, 151.7);
    assert.equal(session.groups[0].shots[0].readings.total, undefined);
    const compact = {
      ref: 2,
      summary: { en: "Total distance varied.", zh: "總距離有變動。" },
      observation: { en: "The shots had mixed landing results.", zh: "落點表現有好有壞。" },
    };
    const output = body.generationConfig.responseJsonSchema ? {} : compact;
    return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text: JSON.stringify(output) }] } }] });
  });
  const $ = await browserSession((route, options) => worker.fetch(new Request(origin + route, { ...options, headers: {
    ...options.headers, origin, "oai-authenticated-user-id": "mock-signed-in-visitor",
  } }), { GEMINI_API_KEY: key, GEMINI_MODEL: "gemini-fixture" }), () => false, fixture, "mid");
  await $("go").onclick();
  assert.equal($("p2").classList.contains("hide"), false);
  assert.doesNotMatch($("analysis-evidence").innerHTML, /total distance|總距離/i);
  assert.match($("analysis-evidence").innerHTML, /mixed landing results/);
  assert.match($("weak").innerHTML, /Technical analysis/);
  assert.match($("sum").innerHTML, /5 of 10 measured shots landed on target/);
  const sections = ["sum", "strong", "weak", "notable", "bridge", "cons", "disp", "flight"];
  const current = sections.map(id => $(id).innerHTML);
  await $.referenceReport();
  assert.deepEqual(current, sections.map(id => $(id).innerHTML));
});
