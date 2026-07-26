import http from "http";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { renderTemplateScreenshot, renderUrlScreenshot } from "./render.js";
import { notifyRenderFailure } from "../lib/notify.js";

/*
 * Runs the exact same rendering Next's API routes used to do in-process,
 * but as its own process so it can be supervised, restarted, and can crash
 * independently of checkout/admin/the storefront (see
 * wyntek-handover-sites-subscriptions-leads.md, item 5).
 *
 * Start it with: node worker/server.js
 * Or under PM2 (recommended for production): pm2 start ecosystem.config.js
 *
 * The main app talks to it over plain HTTP on localhost -- set
 * SCREENSHOT_SERVICE_URL=http://127.0.0.1:4100 in .env.local so
 * lib/screenshot.js knows to forward requests here instead of rendering
 * in-process. If that env var is unset, lib/screenshot.js falls back to
 * rendering in-process itself (the old behavior) -- so nothing breaks if
 * this worker isn't running, e.g. in local dev.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Minimal .env.local loader -- this process is started directly with
// `node`, not through Next, so it never gets Next's automatic .env.local
// loading. Doesn't overwrite anything already set in the real environment
// (e.g. by PM2's `env` block or the shell).
async function loadDotEnvLocal() {
  const envPath = path.join(__dirname, "..", ".env.local");
  let raw;
  try {
    raw = await fs.readFile(envPath, "utf8");
  } catch {
    return; // no .env.local -- fine, rely on real env vars
  }
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

await loadDotEnvLocal();

const PORT = Number(process.env.SCREENSHOT_WORKER_PORT || 4100);
// Loopback-only by default: this server does its own auth for nothing, so
// it should never be reachable from outside the box it runs on.
const HOST = process.env.SCREENSHOT_WORKER_HOST || "127.0.0.1";

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    let size = 0;
    const MAX = 2 * 1024 * 1024; // 2MB -- generous for a config payload
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX) {
        reject(new Error("Body too large"));
        req.destroy();
        return;
      }
      data += chunk;
    });
    req.on("end", () => {
      if (!data) return resolve(null);
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
}

function sendImage(res, buffer, degraded) {
  res.writeHead(200, {
    "Content-Type": "image/jpeg",
    "Content-Length": buffer.length,
    "X-Preview-Degraded": degraded ? "1" : "0",
  });
  res.end(buffer);
}

async function handleRenderTemplate(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message || "Invalid request" });
  }
  if (!body || !body.templateKey) {
    return sendJson(res, 400, { error: "templateKey is required" });
  }
  const { templateKey, config, width, fullPage } = body;
  try {
    const { buffer, degraded } = await renderTemplateScreenshot({ templateKey, config, width, fullPage });
    return sendImage(res, buffer, degraded);
  } catch (err) {
    if (err?.message === "QUEUE_FULL") {
      notifyRenderFailure("Render queue is full (worker overloaded)", { templateKey }).catch(() => {});
      return sendJson(res, 503, { error: "QUEUE_FULL" });
    }
    console.error("[screenshot-worker] render-template failed:", err);
    notifyRenderFailure(`Template render failed: ${err.message || err}`, { templateKey }).catch(() => {});
    return sendJson(res, 500, { error: "Render failed" });
  }
}

async function handleRenderUrl(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err.message || "Invalid request" });
  }
  if (!body || !body.url) {
    return sendJson(res, 400, { error: "url is required" });
  }
  const { url, width, fullPage } = body;
  try {
    const { buffer, degraded } = await renderUrlScreenshot(url, { width, fullPage });
    return sendImage(res, buffer, degraded);
  } catch (err) {
    if (err?.message === "QUEUE_FULL") {
      notifyRenderFailure("Render queue is full (worker overloaded)", { url }).catch(() => {});
      return sendJson(res, 503, { error: "QUEUE_FULL" });
    }
    console.error("[screenshot-worker] render-url failed:", err);
    notifyRenderFailure(`URL render failed: ${err.message || err}`, { url }).catch(() => {});
    return sendJson(res, 500, { error: "Render failed" });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/health") {
      return sendJson(res, 200, { ok: true });
    }
    if (req.method === "POST" && req.url === "/render-template") {
      return await handleRenderTemplate(req, res);
    }
    if (req.method === "POST" && req.url === "/render-url") {
      return await handleRenderUrl(req, res);
    }
    return sendJson(res, 404, { error: "Not found" });
  } catch (err) {
    console.error("[screenshot-worker] unhandled error:", err);
    try {
      sendJson(res, 500, { error: "Internal error" });
    } catch {
      // response likely already sent/closed
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[screenshot-worker] listening on http://${HOST}:${PORT}`);
});

// Crash-resistance at the process level is handled by the supervisor
// (PM2/systemd/Docker restart policy -- see ecosystem.config.js), not by
// swallowing errors here. Still, log uncaught errors loudly before the
// process (intentionally) goes down, so the restart isn't a silent one.
process.on("uncaughtException", (err) => {
  console.error("[screenshot-worker] uncaughtException:", err);
  notifyRenderFailure(`Worker process crashed: ${err.message || err}`).finally(() => process.exit(1));
});
process.on("unhandledRejection", (err) => {
  console.error("[screenshot-worker] unhandledRejection:", err);
});
