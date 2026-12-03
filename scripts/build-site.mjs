import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const output = path.join(root, "dist");
const workerOutput = path.join(output, "server", "index.js");
const hostingOutput = path.join(output, ".openai", "hosting.json");

await rm(output, { recursive: true, force: true });
execFileSync(process.execPath, [path.join(root, "scripts", "test-diagnosis.mjs")], {
  cwd: root,
  stdio: "inherit",
});

const [html, styles, glossaryImage, csv, hosting] = await Promise.all([
  readFile(path.join(root, "public", "index.html"), "utf8"),
  readFile(path.join(root, "public", "styles.css"), "utf8"),
  readFile(path.join(root, "public", "gear-effect.jpg")),
  readFile(path.join(root, "shot-data-10-shots.csv"), "utf8"),
  readFile(path.join(root, ".openai", "hosting.json"), "utf8"),
]);
const scriptRoutes = [...html.matchAll(/<script src="(\/[a-z0-9-]+\.js)"><\/script>/g)].map(match => match[1]);
const scripts = Object.fromEntries(await Promise.all(scriptRoutes.map(async route =>
  [route, await readFile(path.join(root, "public", route.slice(1)), "utf8")])));

const worker = `const INDEX_HTML = ${JSON.stringify(html)};
const STYLES = ${JSON.stringify(styles)};
const SCRIPTS = ${JSON.stringify(scripts)};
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

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method !== "GET" && request.method !== "HEAD") {
      return response("Method not allowed", "text/plain; charset=utf-8", 405);
    }

    if (url.pathname === "/" || url.pathname === "/index.html") {
      return response(request.method === "HEAD" ? null : INDEX_HTML, "text/html; charset=utf-8");
    }

    const textAssets = {
      ...Object.fromEntries(Object.entries(SCRIPTS).map(([route, body]) => [route, [body, "text/javascript; charset=utf-8"]])),
      "/styles.css": [STYLES, "text/css; charset=utf-8"],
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
  },
};
`;

await mkdir(path.dirname(workerOutput), { recursive: true });
await mkdir(path.dirname(hostingOutput), { recursive: true });
await Promise.all([
  writeFile(workerOutput, worker),
  writeFile(hostingOutput, hosting),
]);

console.log(`Built ${path.relative(root, workerOutput)}`);
