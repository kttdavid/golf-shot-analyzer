import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { coachingInstructions } from "./coaching-prompt.mjs";
import { validateReport } from "./report.mjs";
import { MAX_BYTES, reportSchema, sessionSchema } from "./schema.mjs";

const format = zodTextFormat(reportSchema, "ai_golf_analyst_preview");
class PreviewError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
const invalid = () => new PreviewError(502, "invalid_model_report");
export async function analyzeSession(input, { client, model, signal }) {
  const parsed = sessionSchema.safeParse(input);
  if (!parsed.success) throw new PreviewError(400, "invalid_session");
  if (!client) throw new PreviewError(503, "not_configured");
  const session = parsed.data;
  let response;
  try {
    response = await client.responses.create({
      model, store: false, max_output_tokens: 4500,
      input: [
        { role: "developer", content: coachingInstructions },
        { role: "user", content: JSON.stringify(session) },
      ],
      text: { format },
    }, { signal });
  } catch {
    throw new PreviewError(502, "ai_unavailable");
  }
  if (response.status !== "completed" || !response.output_text) throw invalid();
  try {
    return validateReport(response.output_text, session);
  } catch {
    throw invalid();
  }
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
