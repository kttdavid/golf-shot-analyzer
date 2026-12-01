import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { buildCatalog, omittedFocus, pair } from "./catalog.mjs";
import { MAX_BYTES, reportSchema, sessionSchema } from "./schema.mjs";

const instructions = `You are an experienced golf coach interpreting a small launch-monitor session.
Select and order the most useful supplied evidence for the player's goal. All official calculations
and candidate priorities come from the app. Do not recalculate, reclassify, or use other thresholds.
Return only catalog IDs. Prefer coverage and high-impact ball flight over a striking but isolated number.
Normal shots may legitimately be Draw or Fade. Distinguish start, lateral curve, and final landing.
Signed horizontal readings use the app’s handedness-normalized frame. Reverse them for physical
left/right in a left-handed session. Toe/heel and high/low strike coordinates remain club-local.
Use exact affected/reference pairs. Do not combine competing explanations from different shots or directions.
Consider contact (both strike axes; wood gear effect can compete), club path in relation to face,
face orientation, attack angle with dynamic loft, and club speed with ball speed and efficiency.
Low apex against the speed reference is a measured observation even without a selected height goal.
Honor provenance, handedness, and conflicts. Indoor or unverified spin axis cannot independently confirm
face-to-path. Retain uncertainty. A physics-compatible relationship alone never warrants a factor focus.
Choose at most two priorities. For each focus use a support ID only if that specific focus is supported.
Use null for main_problem and next_session_goal and no focuses/interpretations if there is no selected priority.
Use no swing prescriptions, drills, ideal targets, prose, shot numbers, or numeric claims in your response.
The local report will render verified readings and recommendations in both languages.`;

const format = zodTextFormat(reportSchema, "ai_golf_analyst_preview");
class PreviewError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const invalid = () => new PreviewError(502, "invalid_model_report");
const withoutCopy = entries => entries.map(({ copy, title, goal, ...rest }) => rest);

function resolve(ids, catalog) {
  if (new Set(ids).size !== ids.length) throw invalid();
  const entries = new Map(catalog.map(entry => [entry.id, entry]));
  return ids.map(id => {
    const entry = entries.get(id);
    if (!entry) throw invalid();
    return entry;
  });
}

function validatedReport(raw, catalog) {
  let parsed;
  try {
    parsed = reportSchema.parse(JSON.parse(raw));
  } catch {
    throw invalid();
  }
  const { priorities, facts, relationships, supports, uncertainties } = catalog;
  const [main] = resolve(parsed.main_problem == null ? [] : [parsed.main_problem], priorities);
  if ((priorities.length > 0) !== Boolean(main)) throw invalid();
  const evidence = resolve(parsed.evidence, facts);
  const interpretations = resolve(parsed.physics_interpretation, relationships);
  const focus = resolve(parsed.improvement_focuses.map(item => item.priority_id), priorities);
  const [goal] = resolve(parsed.next_session_goal == null ? [] : [parsed.next_session_goal], priorities);
  const scope = new Set([main?.id, ...focus.map(priority => priority.id)]);
  const groups = new Set(priorities.filter(priority => scope.has(priority.id)).map(priority => priority.group));
  if (interpretations.some(item => !scope.has(item.priority)) || (goal && (!scope.has(goal.id) || !goal.goal))
    || (main && evidence.some(item => !groups.has(item.group)))) throw invalid();
  let withheld = false;
  const focuses = parsed.improvement_focuses.map((item, index) => {
    const chosen = focus[index];
    const supported = supports.find(option => option.id === item.support_id && option.priority === chosen.id);
    if (item.support_id && !supported) withheld = true;
    // A report cannot recommend a factor without showing the checked comparisons.
    return { outcome: chosen.title, recommendation: supported?.copy ?? null,
      comparisons: supported ? resolve(supported.comparison_ids, relationships).slice(0, 2).map(item => item.copy) : [] };
  });
  const selected = resolve(parsed.uncertainties, uncertainties);
  const selectedIds = new Set(selected.map(item => item.id));
  const notes = [...selected, ...uncertainties.filter(item => item.mandatory && !selectedIds.has(item.id))].map(item => item.copy);
  return {
    main_problem: main?.title ?? pair("No improvement priority stands out.", "這組球目前沒有突出的改善重點。"),
    evidence: evidence.map(item => item.copy),
    physics_interpretation: interpretations.map(item => ({ level: item.level, description: item.copy })),
    improvement_focuses: focuses,
    uncertainties: withheld ? [...notes, omittedFocus] : notes,
    next_session_goal: goal?.goal ?? main?.goal ?? null,
  };
}

export async function analyzeSession(input, { client, model, signal }) {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) throw new PreviewError(400, "invalid_session");
  if (!client) throw new PreviewError(503, "not_configured");
  const session = parsed.data;
  const catalog = buildCatalog(session);
  let response;
  try {
    response = await client.responses.create({
      model, store: false, max_output_tokens: 1600,
      input: [
        { role: "developer", content: instructions },
        { role: "user", content: JSON.stringify({
          session,
          catalog: {
            priorities: withoutCopy(catalog.priorities), facts: withoutCopy(catalog.facts),
            relationships: withoutCopy(catalog.relationships), supports: withoutCopy(catalog.supports),
            uncertainties: catalog.uncertainties.map(({ id, mandatory }) => ({ id, mandatory })),
          },
        }) },
      ],
      text: { format },
    }, { signal });
  } catch {
    throw new PreviewError(502, "ai_unavailable");
  }
  if (response.status !== "completed" || !response.output_text) throw invalid();
  return validatedReport(response.output_text, catalog);
}

export function createAnalysisEndpoint({
  apiKey = process.env.OPENAI_API_KEY, model = process.env.OPENAI_MODEL || "gpt-4.1-mini", client,
} = {}) {
  const sdk = client ?? (apiKey ? new OpenAI({ apiKey, baseURL: "https://api.openai.com/v1", timeout: 25000, maxRetries: 0 }) : null);
  return async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff" }).end(JSON.stringify(body));
    };
    if (request.method !== "POST") return send(405, { error: "post_required" });
    // No cross-site spend or access. A browser must come from the same local
    // origin. CLI requests to the loopback address need no Origin header.
    const host = request.headers.host ?? "";
    const origin = request.headers.origin;
    if (!/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i.test(host) || (origin && origin !== "http://" + host)) {
      return send(403, { error: "local_only" });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] ?? "")) {
      return send(415, { error: "json_required" });
    }
    if (Number(request.headers["content-length"]) > MAX_BYTES) return send(413, { error: "session_too_large" });
    const cancellation = new AbortController();
    response.once("close", () => cancellation.abort());
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of request.iterator({ destroyOnReturn: false })) {
        size += chunk.length;
        if (size > MAX_BYTES) {
          request.resume();
          return send(413, { error: "session_too_large" });
        }
        chunks.push(chunk);
      }
      let input;
      try {
        input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      } catch {
        return send(400, { error: "invalid_session" });
      }
      const report = await analyzeSession(input, { client: sdk, model, signal: cancellation.signal });
      if (!cancellation.signal.aborted) send(200, report);
    } catch (error) {
      if (cancellation.signal.aborted) return;
      if (error instanceof PreviewError) return send(error.status, { error: error.code });
      send(500, { error: "preview_failed" });
    }
  };
}
