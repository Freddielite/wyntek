import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { rateLimit, getClientIp } from "./rate-limit";

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_PASSWORD) {
  // Loud, unmissable warning: running in production with the well-known
  // default password. isAuthorized() below refuses to authorize with it,
  // but this log makes sure it doesn't happen silently.
  // eslint-disable-next-line no-console
  console.error(
    "[SECURITY] ADMIN_PASSWORD is not set. The admin dashboard will refuse " +
      "all logins until a real ADMIN_PASSWORD is configured in production."
  );
}

// Constant-time string comparison so a byte-by-byte mismatch can't be timed.
function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    // Still run a comparison of equal length so a length mismatch doesn't
    // itself leak timing information via an early return.
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

const DATA_FILE = path.join(process.cwd(), "data", "projects.json");

export async function getProjects() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const projects = JSON.parse(raw);
    return Array.isArray(projects) ? projects : [];
  } catch {
    return [];
  }
}

async function writeProjects(projects) {
  // Atomic write: write to a temp file, then rename over the original.
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(projects, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

function sanitize(input) {
  return {
    tag: String(input.tag || "").slice(0, 60).toUpperCase(),
    title: String(input.title || "").slice(0, 120),
    desc: String(input.desc || "").slice(0, 400),
    stats: Array.isArray(input.stats)
      ? input.stats.map((s) => String(s).slice(0, 40)).filter(Boolean).slice(0, 4)
      : [],
    image: String(input.image || "").slice(0, 300),
    link: String(input.link || "").slice(0, 300),
  };
}

export async function addProject(input) {
  const projects = await getProjects();
  const project = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    ...sanitize(input),
  };
  projects.push(project);
  await writeProjects(projects);
  return project;
}

export async function updateProject(id, input) {
  const projects = await getProjects();
  const index = projects.findIndex((p) => p.id === id);
  if (index === -1) return null;
  projects[index] = { id, ...sanitize(input) };
  await writeProjects(projects);
  return projects[index];
}

export async function deleteProject(id) {
  const projects = await getProjects();
  const next = projects.filter((p) => p.id !== id);
  if (next.length === projects.length) return false;
  await writeProjects(next);
  return true;
}

const AUTH_MAX_FAILURES = 20;
const AUTH_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

export function isAuthorized(request) {
  const provided = (request.headers.get("x-admin-password") || "").trim();
  if (provided.length === 0) return false;

  // Brute-force protection: an IP that has racked up too many wrong
  // passwords recently is locked out, regardless of what it sends now.
  // This is checked with `record: false` (peek only) so correct-password
  // requests from a legitimate admin session never get penalized.
  const ip = getClientIp(request);
  const failKey = `admin-auth-fail:${ip}`;
  const status = rateLimit(failKey, AUTH_MAX_FAILURES, AUTH_WINDOW_MS, { record: false });
  if (status.limited) return false;

  // Refuse the well-known default password once actually deployed. Without
  // this, a forgotten ADMIN_PASSWORD env var silently leaves the dashboard
  // wide open to anyone who has read the source (or this audit).
  if (usingDefaultPassword() && process.env.NODE_ENV === "production") return false;

  const expected = (process.env.ADMIN_PASSWORD || "wyntek-admin").trim();
  const ok = safeEqual(provided, expected);
  if (!ok) rateLimit(failKey, AUTH_MAX_FAILURES, AUTH_WINDOW_MS); // record the failed attempt
  return ok;
}

export function usingDefaultPassword() {
  return !process.env.ADMIN_PASSWORD;
}
