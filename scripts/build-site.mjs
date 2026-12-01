import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";

const root = path.resolve(import.meta.dirname, "..");
const output = path.join(root, "dist");
const workerOutput = path.join(output, "server", "index.js");
const hostingOutput = path.join(output, ".openai", "hosting.json");

await rm(output, { recursive: true, force: true });
if (!process.argv.includes("--skip-tests")) {
  execFileSync(process.execPath, [path.join(root, "scripts", "test-diagnosis.mjs")], { cwd: root, stdio: "inherit" });
  execFileSync(process.execPath, ["--test", path.join(root, "scripts", "test-ai-analysis.mjs")], { cwd: root, stdio: "inherit" });
}

const [html, styles, i18n, shotModel, phase3a, phase3b, phase3aReport, app, analysisPayload, glossaryImage, csv, hosting] = await Promise.all([
  readFile(path.join(root, "public", "index.html"), "utf8"),
  readFile(path.join(root, "public", "styles.css"), "utf8"),
  readFile(path.join(root, "public", "i18n.js"), "utf8"),
  readFile(path.join(root, "public", "shot-model.js"), "utf8"),
  readFile(path.join(root, "public", "phase3a.js"), "utf8"),
  readFile(path.join(root, "public", "phase3b.js"), "utf8"),
  readFile(path.join(root, "public", "phase3a-report.js"), "utf8"),
  readFile(path.join(root, "public", "app.js"), "utf8"),
  readFile(path.join(root, "public", "analysis-payload.js"), "utf8"),
  readFile(path.join(root, "public", "gear-effect.jpg")),
  readFile(path.join(root, "shot-data-10-shots.csv"), "utf8"),
  readFile(path.join(root, ".openai", "hosting.json"), "utf8"),
]);

const worker = `import { createAnalysisEndpoint } from "./server/gemini.mjs";
const analyze = createAnalysisEndpoint();
const INDEX_HTML = ${JSON.stringify(html)};
const STYLES = ${JSON.stringify(styles)};
const I18N = ${JSON.stringify(i18n)};
const SHOT_MODEL = ${JSON.stringify(shotModel)};
const PHASE3A = ${JSON.stringify(phase3a)};
const PHASE3B = ${JSON.stringify(phase3b)};
const PHASE3A_REPORT = ${JSON.stringify(phase3aReport)};
const APP = ${JSON.stringify(app)};
const ANALYSIS_PAYLOAD = ${JSON.stringify(analysisPayload)};
const GLOSSARY_IMAGE_BASE64 = ${JSON.stringify(glossaryImage.toString("base64"))};
const SHOT_DATA_CSV = ${JSON.stringify(csv)};

const headers = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'self'; img-src 'self' blob: data:; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; connect-src 'self';",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
};

function response(body, contentType, status = 200) {
  return new Response(body, {
    status,
    headers: { ...headers, "content-type": contentType },
  });
}

export async function fetchSite(request, env, options) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ai-analysis") return analyze(request, env, options);

    if (request.method !== "GET" && request.method !== "HEAD") {
      return response("Method not allowed", "text/plain; charset=utf-8", 405);
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return response(request.method === "HEAD" ? null : INDEX_HTML, "text/html; charset=utf-8");
    }

    const textAssets = {
      "/styles.css": [STYLES, "text/css; charset=utf-8"],
      "/i18n.js": [I18N, "text/javascript; charset=utf-8"],
      "/shot-model.js": [SHOT_MODEL, "text/javascript; charset=utf-8"],
      "/phase3a.js": [PHASE3A, "text/javascript; charset=utf-8"],
      "/phase3b.js": [PHASE3B, "text/javascript; charset=utf-8"],
      "/phase3a-report.js": [PHASE3A_REPORT, "text/javascript; charset=utf-8"],
      "/app.js": [APP, "text/javascript; charset=utf-8"],
      "/analysis-payload.js": [ANALYSIS_PAYLOAD, "text/javascript; charset=utf-8"],
    };
    if (textAssets[url.pathname]) {
      const [body, type] = textAssets[url.pathname];
      return response(request.method === "HEAD" ? null : body, type);
    }

    if (url.pathname === "/gear-effect.jpg") {
      const bytes = Uint8Array.from(atob(GLOSSARY_IMAGE_BASE64), c => c.charCodeAt(0));
      return response(request.method === "HEAD" ? null : bytes, "image/jpeg");
    }

    if (url.pathname === "/downloads/golf-shot-data-10-shots.csv") {
      const downloadHeaders = {
        ...headers,
        "content-disposition": "attachment; filename=golf-shot-data-10-shots.csv",
      };
      return new Response(request.method === "HEAD" ? null : SHOT_DATA_CSV, {
        headers: { ...downloadHeaders, "content-type": "text/csv; charset=utf-8" },
      });
    }

    if (url.pathname === "/favicon.ico") {
      return new Response(null, { status: 204, headers });
    }

    return response("Not found", "text/plain; charset=utf-8", 404);
}

export default {
  fetch(request, env) { return fetchSite(request, env); },
};
`;

await mkdir(path.dirname(workerOutput), { recursive: true });
await mkdir(path.dirname(hostingOutput), { recursive: true });
await Promise.all([
  build({
    stdin: { contents: worker, resolveDir: root, sourcefile: "golf-site-worker.mjs" },
    outfile: workerOutput, bundle: true, format: "esm", platform: "browser", target: "es2022",
  }),
  writeFile(hostingOutput, hosting),
]);

console.log(`Built ${path.relative(root, workerOutput)}`);
