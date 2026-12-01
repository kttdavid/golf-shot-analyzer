import http from "node:http";
import { Readable } from "node:stream";

const args = process.argv.slice(2);
const portFlag = args.indexOf("--port");
const port = Number((portFlag >= 0 ? args[portFlag + 1] : process.env.PORT) || 3000);
const host = "127.0.0.1";
const origin = `http://${host}:${port}`;

async function start() {
  const { fetchSite } = await import("./dist/server/index.js");
  const env = { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL };
  http.createServer(async (incoming, outgoing) => {
    const controller = new AbortController();
    outgoing.on("close", () => controller.abort());
    try {
      const url = new URL(origin);
      url.pathname = new URL(incoming.url, origin).pathname;
      const method = incoming.method;
      const body = method === "GET" || method === "HEAD" ? undefined : Readable.toWeb(incoming);
      const request = new Request(url, { method, body, duplex: "half", headers: incoming.headers, signal: controller.signal });
      const response = await fetchSite(request, env, { allowLocal: true });
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
      else outgoing.end();
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500);
      outgoing.end();
    }
  }).listen(port, host, () => console.log(origin));
}

start().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
