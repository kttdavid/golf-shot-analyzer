import { GoogleGenAI } from "@google/genai/web";
import { z } from "zod";
import { coachingInstructions } from "./coaching-prompt.mjs";
import { validateReport } from "./report.mjs";
import { MAX_BYTES, cite, reportSchema, sessionSchema } from "./schema.mjs";

const DEFAULT_MODEL = "gemini-3.1-flash-lite";
const MODEL_CACHE_MS = 10 * 60 * 1000;
const { $schema, ...geminiSchema } = z.toJSONSchema(reportSchema, {
  reused: "ref",
  // Gemini constrains a subset of JSON Schema. The server runs the full validator.
  override: ({ zodSchema, jsonSchema }) => {
    if (zodSchema === cite) {
      // Flatten the repeated citation union for Gemini's constrained decoder.
      // validateReport still enforces the original union and allowed readings.
      delete jsonSchema.anyOf;
      Object.assign(jsonSchema, {
        type: "object", additionalProperties: false, required: ["kind", "group"],
        properties: {
          kind: { type: "string", enum: ["shot", "mean", "consistency", "coverage", "accuracy",
            "shape_goal", "height_goal", "repeatability", "shapes", "shot_count", "pattern", "benchmark"] },
          group: { type: "string", description: "A supplied club group ID." },
          shot: { type: "integer", description: "Required only for kind shot." },
          fields: { type: "array", items: { type: "string" }, description: "Required only for kind shot. Use supplied reading names." },
          field: { type: "string", description: "Required only for mean, consistency, coverage, pattern or benchmark." },
        },
      });
    }
    for (const key of ["pattern", "minLength", "maxLength"]) delete jsonSchema[key];
    if (Object.hasOwn(jsonSchema, "const")) {
      jsonSchema.enum = [jsonSchema.const];
      delete jsonSchema.const;
    }
  },
});

class AnalysisError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

function providerError(error, stage) {
  const status = error?.status;
  let reasons = [];
  try {
    const details = JSON.parse(error.message)?.error?.details;
    if (Array.isArray(details)) reasons = details.map(item => item?.reason);
  } catch {
    // SDK or transport errors do not always carry a Google error envelope.
  }
  const code = reasons.includes("API_KEY_INVALID") || reasons.includes("API_KEY_EXPIRED") || status === 401
    ? "gemini_key_rejected"
    : status === 403 ? "gemini_access_denied"
    : status === 404 ? "model_unavailable"
    : status === 400 ? (stage !== "model_lookup" ? "gemini_request_rejected" : "gemini_model_check_rejected")
    : status === 429 ? "ai_busy" : "ai_unavailable";
  // Keep provider text, credentials and shot data out of application logs.
  console.warn("Gemini request failed", { stage, status: Number.isInteger(status) ? status : null, code });
  return new AnalysisError(code === "ai_unavailable" ? 502 : 503, code);
}

function compactEvidence(session) {
  return session.groups.flatMap(group => {
    const references = [{ kind: "shot_count", group: group.id }];
    if (group.accuracy.eligible) references.push({ kind: "accuracy", group: group.id });
    if (Object.keys(group.shapes).length) references.push({ kind: "shapes", group: group.id });
    for (const field of ["carry", "apex", "offline", "launch_dir"]) {
      if (group.consistency[field]?.status && group.consistency[field].status !== "INSUFFICIENT_DATA") {
        references.push({ kind: "consistency", group: group.id, field });
      }
    }
    return references;
  });
}

function validateCompactReport(raw, session, references) {
  const compact = z.strictObject({
    ref: z.number().int().min(1).max(references.length),
    summary: z.strictObject({ en: z.string(), zh: z.string() }),
    observation: z.strictObject({ en: z.string(), zh: z.string() }),
  }).parse(JSON.parse(raw));
  const evidence = [references[compact.ref - 1]];
  const report = validateReport(JSON.stringify({
    main_problem: { copy: compact.summary, evidence },
    evidence: [{ copy: compact.observation, evidence }],
    strengths: [], physics_interpretation: [], improvement_focuses: [], uncertainties: [], next_session_goal: null,
  }), session);
  return { ...report, limited: true };
}

export async function analyzeSession(input, { client, model, signal }) {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) throw new AnalysisError(400, "invalid_session");
  const session = parsed.data;
  const contents = JSON.stringify(session);
  const config = {
    systemInstruction: coachingInstructions,
    responseMimeType: "application/json",
    maxOutputTokens: 6500,
    abortSignal: signal,
  };
  let response;
  try {
    response = await client.models.generateContent({
      model, contents, config: { ...config, responseJsonSchema: geminiSchema },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    const failure = providerError(error, "generation");
    if (failure.code !== "gemini_request_rejected") throw failure;
    try {
      // Some models reject a constrained schema while accepting JSON mode.
      // Use the same deadline and full local validation for both paths.
      response = await client.models.generateContent({
        model, contents, config: { ...config, systemInstruction: coachingInstructions
          + "\nReturn only a JSON object following this schema: " + JSON.stringify(geminiSchema) },
      });
    } catch (retryError) {
      if (signal?.aborted) throw retryError;
      throw providerError(retryError, "generation_without_constraint");
    }
  }
  const verify = candidate => {
    if (candidate.candidates?.[0]?.finishReason !== "STOP" || !candidate.text) {
      throw new AnalysisError(502, "invalid_model_report");
    }
    return validateReport(candidate.text, session);
  };
  try {
    return verify(response);
  } catch (error) {
    console.warn("Gemini report verification failed", {
      reason: error?.name === "ZodError" ? "schema" : error instanceof SyntaxError ? "json" : response.candidates?.[0]?.finishReason === "STOP" ? "grounding" : "incomplete",
    });
    if (signal?.aborted) throw error;
  }
  if (response.promptFeedback?.blockReason || response.candidates?.[0]?.finishReason === "SAFETY") {
    throw new AnalysisError(502, "invalid_model_report");
  }
  const references = compactEvidence(session);
  const available = references.map((reference, index) => ({ ref: index + 1, ...reference }));
  let corrected;
  try {
    corrected = await client.models.generateContent({
      model, contents, config: {
        ...config,
        systemInstruction: "The previous report failed verification. Interpret the supplied golf session briefly. Return only JSON with this structure: "
          + '{"ref":1,"summary":{"en":"...","zh":"..."},"observation":{"en":"...","zh":"..."}}. '
          + "Pick one reference from this list: " + JSON.stringify(available)
          + ". Write a short overall summary and a distinct practical observation in English and Traditional Chinese. Both must be supported by the selected reference. Describe ball flight without numbers, shot labels, placeholders, or claims about causes. Carry distance ends at landing. Total distance including roll is unavailable. Respect the indicated shot intention.",

      },
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw providerError(error, "verification_retry");
  }
  try {
    if (corrected.candidates?.[0]?.finishReason !== "STOP" || !corrected.text) throw new Error("Incomplete report");
    return validateCompactReport(corrected.text, session, references);
  } catch {
    throw new AnalysisError(502, "invalid_model_report");
  }
}

async function readSession(request) {
  if (!request.body) throw new AnalysisError(400, "invalid_session");
  const reader = request.body.getReader();
  const buffer = new Uint8Array(MAX_BYTES);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.length > MAX_BYTES) {
        void reader.cancel().catch(() => {});
        throw new AnalysisError(413, "session_too_large");
      }
      buffer.set(value, length);
      length += value.length;
    }
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(buffer.subarray(0, length)));
  } finally {
    reader.releaseLock();
  }
}

export function createAnalysisEndpoint({ timeoutMs = 30000 } = {}) {
  let checkedModel;
  return async (request, env, { allowLocal = false } = {}) => {
    const json = (status, body) => Response.json(body, { status, headers: {
      "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      ...(status === 405 ? { Allow: "POST" } : {}),
    } });
    if (request.method !== "POST") return json(405, { error: "post_required" });
    const url = new URL(request.url);
    if (request.headers.get("origin") !== url.origin) return json(403, { error: "invalid_origin" });
    // Hosted requests pass through the existing Sites access policy. Local
    // preview is a server-only option and is bound to the loopback interface.
    if (!request.headers.get("oai-authenticated-user-id")
      && !(allowLocal && ["127.0.0.1", "localhost"].includes(url.hostname))) {
      return json(401, { error: "sign_in_required" });
    }
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return json(415, { error: "json_required" });
    }
    if (Number(request.headers.get("content-length")) > MAX_BYTES) return json(413, { error: "session_too_large" });

    let input;
    try {
      input = await readSession(request);
    } catch (error) {
      if (error instanceof AnalysisError) return json(error.status, { error: error.code });
      return json(400, { error: "invalid_session" });
    }
    if (!sessionSchema.safeParse(input).success) return json(400, { error: "invalid_session" });

    const key = env?.GEMINI_API_KEY?.trim();
    if (!key) return json(503, { error: "not_configured" });
    const model = env?.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
    if (!/^(?:models\/)?gemini-[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(model)) {
      return json(503, { error: "model_unavailable" });
    }
    const api = new GoogleGenAI({
      apiKey: key, enterprise: false, apiVersion: "v1beta",
      httpOptions: { baseUrl: "https://generativelanguage.googleapis.com", retryOptions: { attempts: 1 } },
    });
    const deadline = new AbortController();
    const signal = AbortSignal.any([request.signal, deadline.signal]);
    const timer = setTimeout(() => deadline.abort(), timeoutMs);
    let onAbort;
    const interrupted = new Promise((_, reject) => {
      onAbort = () => reject(new AnalysisError(504, "analysis_timeout"));
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    });
    const generate = async () => {
      if (checkedModel?.key !== key || checkedModel.model !== model || checkedModel.until <= Date.now()) {
        let info;
        try {
          info = await api.models.get({ model, config: { abortSignal: signal } });
        } catch (error) {
          if (signal.aborted) throw error;
          throw providerError(error, "model_lookup");
        }
        if (!info.supportedActions?.includes("generateContent")) throw new AnalysisError(503, "model_unavailable");
        checkedModel = { key, model, until: Date.now() + MODEL_CACHE_MS };
      }
      if (signal.aborted) throw new AnalysisError(504, "analysis_timeout");
      return analyzeSession(input, { client: api, model, signal });
    };
    try {
      return json(200, await Promise.race([generate(), interrupted]));
    } catch (error) {
      if (signal.aborted) return json(504, { error: "analysis_timeout" });
      if (error instanceof AnalysisError) return json(error.status, { error: error.code });
      return json(502, { error: "ai_unavailable" });
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
    }
  };
}
