import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.AGENTROUTER_API_KEY;
const BASE_URL = (process.env.AGENTROUTER_BASE_URL || "https://agentrouter.org/v1").replace(/\/+$/, "");
const MODEL = process.env.AGENTROUTER_MODEL || "gpt-5.5";

const server = http.createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "GET" && req.url === "/health") {
    return sendJson(res, 200, { ok: true, service: "agentrouter-render-test" });
  }

  if (req.method === "GET" && (req.url === "/" || req.url === "/index.html")) {
    try {
      const html = await readFile(path.join(__dirname, "public", "index.html"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    } catch {
      return sendJson(res, 500, { error: "Frontend file missing" });
    }
  }

  if (req.method === "POST" && req.url === "/api/test") {
    if (!API_KEY) return sendJson(res, 503, { error: "Missing AGENTROUTER_API_KEY environment variable." });

    try {
      const body = await readBody(req);
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt) return sendJson(res, 400, { error: "Please enter a test prompt." });
      if (prompt.length > 4000) return sendJson(res, 400, { error: "Prompt is too long (max 4000 characters)." });

      const started = Date.now();
      const upstream = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: "system", content: "You are a helpful assistant. Reply concisely." },
            { role: "user", content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 300
        }),
        signal: AbortSignal.timeout(60000)
      });

      const raw = await upstream.text();
      let data;
      try { data = JSON.parse(raw); } catch { data = { raw: raw.slice(0, 3000) }; }

      if (!upstream.ok) {
        return sendJson(res, upstream.status, {
          ok: false,
          status: upstream.status,
          elapsedMs: Date.now() - started,
          error: data?.error?.message || data?.message || data?.raw || `AgentRouter returned HTTP ${upstream.status}`,
          details: data
        });
      }

      const answer = data?.choices?.[0]?.message?.content;
      return sendJson(res, 200, {
        ok: true,
        model: data?.model || MODEL,
        elapsedMs: Date.now() - started,
        answer: typeof answer === "string" ? answer : JSON.stringify(data),
        usage: data?.usage || null
      });
    } catch (err) {
      const timeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return sendJson(res, timeout ? 504 : 502, {
        ok: false,
        error: timeout ? "AgentRouter request timed out." : (err?.message || "Request failed")
      });
    }
  }

  sendJson(res, 404, { error: "Not found" });
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 10000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try { resolve(JSON.parse(raw || "{}")); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`AgentRouter test server listening on ${PORT}`);
});
