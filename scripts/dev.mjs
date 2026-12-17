// Local dev server: serves the game and runs api/judge.js the same way Vercel does.
// Run: npm run dev   (put ANTHROPIC_API_KEY in .env to try the Claude judge locally)

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const PORT = Number(process.env.PORT) || 5288;
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon",
};
const BLOCKED = ["node_modules", ".git", ".env", ".vercel", ".claude"];
const api = await import("../api/judge.js");

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname === "/api/judge") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
      const request = new Request(url, { method: req.method, headers, body: req.method === "POST" ? Buffer.concat(chunks) : undefined });
      const handler = api[req.method];
      const response = handler ? await handler(request) : new Response("Method not allowed", { status: 405 });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = normalize(join(root, path));
    const parts = path.split("/");
    if (!file.startsWith(root) || parts.some(p => BLOCKED.some(b => p === b || p.startsWith(".env")))) { res.writeHead(404); res.end("Not found"); return; }
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(data);
  } catch (err) {
    res.writeHead(err.code === "ENOENT" || err.code === "EISDIR" ? 404 : 500);
    res.end(err.code === "ENOENT" ? "Not found" : "Server error");
  }
}).listen(PORT, () => console.log(`Fake ID running at http://localhost:${PORT}${sep === "\\" ? "" : ""}`));
