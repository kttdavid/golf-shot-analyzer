import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { coachingInstructions } from "./coaching-prompt.mjs";
import { validateReport } from "./report.mjs";
import { MAX_BYTES, reportSchema, sessionSchema } from "./schema.mjs";

const openAIFormat = zodTextFormat(reportSchema, "ai_golf_analyst_preview");
const { $schema, ...geminiSchema } = z.toJSONSchema(reportSchema, {
  reused: "ref",
  // Gemini accepts a JSON Schema subset. Full validation still happens here.
  override: ({ jsonSchema }) => {
    for (const key of ["pattern", "minLength", "maxLength"]) delete jsonSchema[key];
    if (Object.hasOwn(jsonSchema, "const")) {
      jsonSchema.enum = [jsonSchema.const];
      delete jsonSchema.const;
    }
  },
});

async function generateReport(client, provider, model, session, signal) {
  const contents = JSON.stringify(session);
  if (provider === "gemini") {
    const response = await client.models.generateContent({
      model, contents,
      config: {
        systemInstruction: coachingInstructions,
        responseMimeType: "application/json",
        responseJsonSchema: geminiSchema,
        maxOutputTokens: 6500,
        abortSignal: signal,
      },
    });
    return response.candidates?.[0]?.finishReason === "STOP" ? response.text : null;
  }
  const response = await client.responses.create({
    model, store: false, max_output_tokens: 4500,
    input: [
      { role: "developer", content: coachingInstructions },
      { role: "user", content: contents },
    ],
    text: { format: openAIFormat },
  }, { signal });
  return response.status === "completed" ? response.output_text : null;
}

class PreviewError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const invalid = () => new PreviewError(502, "invalid_model_report");
export async function analyzeSession(input, { client, provider = "openai", model, signal }) {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) throw new PreviewError(400, "invalid_session");
  if (!client) throw new PreviewError(503, "not_configured");
  const session = parsed.data;
  let reportText;
  try {
    reportText = await generateReport(client, provider, model, session, signal);
  } catch {
    throw new PreviewError(502, "ai_unavailable");
  }
  if (!reportText) throw invalid();
  try {
    return validateReport(reportText, session);
  } catch {
    throw invalid();
  }
}

export function createAnalysisEndpoint({
  provider = process.env.AI_PROVIDER || "openai", apiKey, model, client,
} = {}) {
  if (!["openai", "gemini"].includes(provider)) throw new Error("Set AI_PROVIDER to openai or gemini.");
  const gemini = provider === "gemini";
  const key = apiKey ?? (gemini ? process.env.GEMINI_API_KEY : process.env.OPENAI_API_KEY);
  const selectedModel = model || (gemini
    ? process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"
    : process.env.OPENAI_MODEL || "gpt-4.1-mini");
  let sdk = client;
  if (!sdk && key) {
    sdk = gemini
      ? new GoogleGenAI({
        apiKey: key, enterprise: false, apiVersion: "v1beta",
        httpOptions: { baseUrl: "https://generativelanguage.googleapis.com", timeout: 25000, retryOptions: { attempts: 1 } },
      })
      : new OpenAI({ apiKey: key, baseURL: "https://api.openai.com/v1", timeout: 25000, maxRetries: 0 });
  }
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
      const report = await analyzeSession(input, { client: sdk, provider, model: selectedModel, signal: cancellation.signal });
      if (!cancellation.signal.aborted) send(200, report);
    } catch (error) {
      if (cancellation.signal.aborted) return;
      if (error instanceof PreviewError) return send(error.status, { error: error.code });
      send(500, { error: "preview_failed" });
    }
  };
}
