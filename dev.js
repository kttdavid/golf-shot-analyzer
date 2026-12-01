const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const port = Number(option("--port", process.env.PORT || 3000));
const host = option("--host", process.env.HOST || "127.0.0.1");
const publicRoot = path.join(__dirname, "public");
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
};

const aiEnabled = args.includes("--ai");
const previewAssets = {
  "/ai-payload.js": "payload.js",
  "/ai-preview.js": "preview.js",
  "/ai-preview.css": "preview.css",
};

async function start() {
  if (aiEnabled && host !== "127.0.0.1" && host !== "localhost") {
    throw new Error("The AI preview must bind to a loopback address.");
  }
  const provider = process.env.AI_PROVIDER || "openai";
  const analysis = aiEnabled ? (await import("./prototype/ai-analysis.mjs")).createAnalysisEndpoint({ provider }) : null;
  http.createServer((request, response) => {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (analysis && pathname === "/api/ai-analysis") {
      void analysis(request, response);
      return;
    }
    if (aiEnabled && Object.hasOwn(previewAssets, pathname)) {
      const filename = previewAssets[pathname];
      fs.readFile(path.join(__dirname, "prototype", filename), (error, content) => {
        if (error) return response.writeHead(500).end("Preview asset unavailable");
        response.setHeader("content-type", contentTypes[path.extname(filename)]);
        response.end(content);
      });
      return;
    }
    const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const filePath = path.resolve(publicRoot, relativePath);

    if (!filePath.startsWith(`${publicRoot}${path.sep}`)) {
      response.writeHead(403).end("Forbidden");
      return;
    }

    fs.readFile(filePath, (error, content) => {
      if (error) {
        response.writeHead(error.code === "ENOENT" ? 404 : 500).end("Not found");
        return;
      }
      response.setHeader("content-type", contentTypes[path.extname(filePath)] || "application/octet-stream");
      if (aiEnabled && relativePath === "index.html") {
        response.end(content.toString("utf8")
          .replace("</head>", '<link rel="stylesheet" href="/ai-preview.css">\n</head>')
          .replace("</body>", () => `<script src="/ai-payload.js"></script><script src="/ai-preview.js" data-provider="${provider}"></script>\n</body>`));
      } else {
        response.end(content);
      }
    });
  }).listen(port, host, () => console.log(`http://${host}:${port}`));
}

start().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
