// ============================================================
//  SwiftDrop Express - ELITE backend (real, dynamic)
//  A tiny zero-dependency Node server that powers live tracking
//  and the owner dashboard. Shipments persist to shipments-data.json.
//
//  RUN IT:
//    node api/server.js         (defaults to port 4000)
//    PORT=8080 node api/server.js
//
//  Point config.js -> apiBase at this server's URL, or host both
//  behind the same domain so apiBase can stay "" (same origin).
//
//  This needs a real Node host (VPS, Render, Railway) - NOT static
//  cPanel. That's the elite difference: it's a running application.
// ============================================================
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 4000;
const ADMIN_KEY = process.env.SWIFTDROP_ADMIN_KEY || "swiftdrop-admin";
const DATA_FILE = path.join(__dirname, "shipments-data.json");
const STATUSES = ["Picked up", "In transit", "Out for delivery", "Delivered"];

function load() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch { return []; }
}
function save(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2));
}
function genCode() {
  return "SWD" + crypto.randomBytes(3).toString("hex").toUpperCase();
}
function now() {
  return new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
function historyFor(statusIndex, places) {
  return STATUSES.map((label, i) => ({
    label,
    place: places[i] || "",
    done: i <= statusIndex,
    at: i <= statusIndex ? now() : ""
  }));
}
function json(res, code, body) {
  const data = JSON.stringify(body);
  res.writeHead(code, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-admin-key",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS"
  });
  res.end(data);
}
function authed(req) {
  return (req.headers["x-admin-key"] || "") === ADMIN_KEY;
}
function readBody(req) {
  return new Promise((resolve) => {
    let b = ""; req.on("data", (c) => (b += c));
    req.on("end", () => { try { resolve(JSON.parse(b || "{}")); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const parts = url.pathname.replace(/^\/+|\/+$/g, "").split("/"); // e.g. ["api","shipments"]
  if (req.method === "OPTIONS") return json(res, 204, {});

  // PUBLIC: GET /api/track/:code
  if (req.method === "GET" && parts[0] === "api" && parts[1] === "track" && parts[2]) {
    const list = load();
    const s = list.find((x) => x.code.toUpperCase() === decodeURIComponent(parts[2]).toUpperCase());
    if (!s) return json(res, 404, { error: "No shipment found for that number." });
    return json(res, 200, { shipment: { code: s.code, recipient: s.recipient, destination: s.destination, status: s.status, updated: s.updated, history: s.history } });
  }

  // PUBLIC: GET /api/stats
  if (req.method === "GET" && parts[0] === "api" && parts[1] === "stats") {
    const list = load();
    const delivered = list.filter((s) => /deliver/i.test(s.status)).length;
    return json(res, 200, { total: list.length, delivered, active: list.length - delivered });
  }

  // OWNER: everything below needs the admin key
  if (parts[0] === "api" && parts[1] === "shipments") {
    if (!authed(req)) return json(res, 401, { error: "Unauthorized" });
    const list = load();

    if (req.method === "GET") return json(res, 200, { shipments: list });

    if (req.method === "POST") {
      const b = await readBody(req);
      if (!b.destination) return json(res, 400, { error: "Destination is required" });
      const places = Array.isArray(b.places) ? b.places : [];
      const shipment = {
        id: crypto.randomBytes(6).toString("hex"),
        code: b.code && String(b.code).trim() ? String(b.code).trim().toUpperCase() : genCode(),
        recipient: String(b.recipient || "").slice(0, 100),
        destination: String(b.destination).slice(0, 160),
        statusIndex: 0,
        status: STATUSES[0],
        updated: now(),
        history: historyFor(0, places),
        places
      };
      list.unshift(shipment);
      save(list);
      return json(res, 201, { shipment });
    }

    // PATCH /api/shipments/:id  -> advance or set status
    if (req.method === "PATCH" && parts[2]) {
      const b = await readBody(req);
      const i = list.findIndex((s) => s.id === parts[2]);
      if (i === -1) return json(res, 404, { error: "Not found" });
      let idx = list[i].statusIndex;
      if (b.action === "advance") idx = Math.min(STATUSES.length - 1, idx + 1);
      else if (typeof b.statusIndex === "number") idx = Math.max(0, Math.min(STATUSES.length - 1, b.statusIndex));
      list[i].statusIndex = idx;
      list[i].status = STATUSES[idx];
      list[i].updated = now();
      list[i].history = historyFor(idx, list[i].places || []);
      save(list);
      return json(res, 200, { shipment: list[i] });
    }

    // DELETE /api/shipments/:id
    if (req.method === "DELETE" && parts[2]) {
      const next = list.filter((s) => s.id !== parts[2]);
      save(next);
      return json(res, 200, { ok: true });
    }
  }

  json(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log("SwiftDrop Express API running on port " + PORT));
