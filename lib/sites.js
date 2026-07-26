import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import JSZip from "jszip";
import { resolveTemplate, templateKeyOrDefault } from "@/lib/templates";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

/*
 * Every purchased customizable site gets one record here: its own siteId,
 * its own password (so buyers never share Wyntek's internal admin
 * password), its config, and its content (listings or products). This is
 * what a deployed template talks to at runtime instead of a static,
 * hand-edited .js file -- see the WYNTEK_SITE_ID bootstrap in each
 * template's app.js.
 *
 * Storage: one JSON file per site (data/sites/<id>.json), same
 * atomic-write pattern as the rest of the app. Simple, and it means one
 * site's read/write traffic never contends with another's.
 */

const SITES_DIR = path.join(process.cwd(), "data", "sites");
const SITE_ID_RE = /^[a-f0-9]{12}$/;

function siteFile(siteId) {
  return path.join(SITES_DIR, `${siteId}.json`);
}

function safeEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const candidate = crypto.scryptSync(String(password || ""), salt, 64).toString("hex");
  return safeEqual(candidate, hash);
}

function generateSiteId() {
  return crypto.randomBytes(6).toString("hex"); // 48 bits -- not guessable, doesn't need to be huge
}

// Human-typeable on purpose: a real person reads this off a screen once and
// types it into their own site's login. No ambiguous characters (0/O, 1/I/l).
function generateSitePassword() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(10);
  let out = "";
  for (let i = 0; i < 10; i += 1) out += alphabet[bytes[i] % alphabet.length];
  return `${out.slice(0, 5)}-${out.slice(5)}`;
}

async function readSiteRaw(siteId) {
  if (!SITE_ID_RE.test(siteId || "")) return null;
  try {
    const raw = await fs.readFile(siteFile(siteId), "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function writeSiteRaw(siteId, data) {
  await fs.mkdir(SITES_DIR, { recursive: true });
  const tmp = `${siteFile(siteId)}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, siteFile(siteId));
}

// content "kind" -- which field of the template's data file this site's
// items correspond to. Every real-estate tier uses "listings"; every
// ecommerce tier uses "products".
export function contentKindFor(templateKey) {
  const template = resolveTemplate(templateKey);
  return template.demoDataFile === "listings.js" ? "listings" : "products";
}

/**
 * Creates a new site for a successful purchase of a customizable product.
 * Idempotent per purchaseToken: calling it twice for the same purchase
 * returns the existing site instead of creating a second one, so a
 * double-fired webhook/retry can't orphan an extra site.
 */
export async function createSiteForPurchase({ templateKey, config, productId, purchaseToken, seedItems }) {
  if (purchaseToken) {
    const existing = await findSiteByPurchaseToken(purchaseToken);
    if (existing) return existing;
  }
  const key = templateKeyOrDefault(templateKey);
  const template = resolveTemplate(key);
  const siteId = generateSiteId();
  const password = generateSitePassword();
  const { salt, hash } = hashPassword(password);
  const site = {
    id: siteId,
    productId: productId || null,
    purchaseToken: purchaseToken || null,
    templateKey: key,
    kind: contentKindFor(key),
    // Rotation model: only ONE password is ever valid at a time. Each real
    // download (see issueNewSitePassword) replaces it outright -- an older
    // downloaded copy's password stops working the moment a newer download
    // happens, so a leaked/resold/outdated copy can't be used to log into
    // the live admin once a fresh download has been made.
    passwordSalt: salt,
    passwordHash: hash,
    // Kept in plaintext too (not just hashed) so the buyer's own
    // token-gated download page can always show the current one again.
    // This is a deliberate trade-off: this password only unlocks editing
    // *this one site's own content* (not payments, not other buyers'
    // data), and it's only ever readable through the same purchase-token
    // boundary that already gates the file download itself -- never
    // through a public API.
    password,
    config: template.sanitizeConfig(config || {}),
    items: Array.isArray(seedItems) ? seedItems : [],
    // "active" (normal), "locked" (admin login/writes blocked, storefront
    // keeps running as-is), or "revoked" (storefront itself 404s -- every
    // template's app.js already shows an "unlicensed" block screen on a
    // 404 from this endpoint). Set from the admin Sites tab.
    status: "active",
    lastLoginAt: null,
    // Set once the buyer registers their live domain (see setSiteDomain
    // below) -- lets every template resolve its own site by domain at
    // runtime instead of needing a siteId baked into a file, so hosting
    // changes never require the buyer to touch anything on their end.
    customDomain: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await writeSiteRaw(siteId, site);
  return { siteId, password, site };
}

// Purchases are rare enough (one per buyer) that a linear scan over
// data/sites is fine; this avoids needing a second index file to keep in
// sync. If that ever becomes a real bottleneck, add an index -- not before.
async function findSiteByPurchaseToken(purchaseToken) {
  let files;
  try {
    files = await fs.readdir(SITES_DIR);
  } catch {
    return null;
  }
  for (const file of files) {
    if (!file.endsWith(".json") || file.endsWith(".tmp")) continue;
    const siteId = file.replace(/\.json$/, "");
    const site = await readSiteRaw(siteId);
    if (site && site.purchaseToken === purchaseToken) {
      return { siteId, password: null, site }; // password unknown on lookup -- only known at creation time
    }
  }
  return null;
}

export async function getSitePublic(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  // Revoked = the storefront itself goes dark (every template's app.js
  // treats a missing site here as "not licensed"). Locked is intentionally
  // NOT checked here -- a locked site's storefront keeps running normally,
  // only admin login/writes are blocked (see isSiteAuthorized).
  if (site.status === "revoked") return null;
  return { config: site.config, items: site.items, kind: site.kind, templateKey: site.templateKey };
}

// "https://mystore.com", "MyStore.com/", "www.mystore.com" all need to
// resolve to the same registration -- strips protocol, a leading "www.",
// path/query/hash, and trailing slash, lowercases the rest. Deliberately
// simple (no public-suffix-list handling) -- good enough for matching a
// buyer's own domain against what they typed in once.
export function normalizeDomain(input) {
  if (!input) return "";
  let d = String(input).trim().toLowerCase();
  d = d.replace(/^[a-z]+:\/\//, ""); // strip protocol
  d = d.split(/[/?#]/)[0]; // strip path/query/hash
  d = d.replace(/^www\./, "");
  d = d.replace(/:\d+$/, ""); // strip a port, if someone included one
  return d;
}

// Self-serve (from the download page, gated by the purchase token -- same
// trust boundary as everything else there) or admin-set. One domain per
// site; registering a new one silently replaces the *old registration on
// this same site* rather than erroring, since re-pointing a domain is a
// normal thing to do (moving hosts, fixing a typo) and there's no harm in
// the old value just stopping being valid.
//
// What this DOES reject: a domain another site has already claimed.
// Without this check, setSiteDomain had no ownership verification at all
// (the download token proves *a* purchase, not that the buyer controls the
// domain string they typed) -- any buyer could register any domain, and
// findSiteByDomain's linear scan would silently hand that domain's traffic
// to whichever site happened to be scanned first. That's a real takeover:
// a malicious buyer could squat a domain a different (possibly future)
// Wyntek customer legitimately owns. This does not by itself verify the
// caller owns the domain -- it only stops two different sites from both
// claiming it. Real ownership verification (a DNS TXT/CNAME challenge
// before the domain goes live) is the deeper fix and isn't in place yet.
export async function setSiteDomain(siteId, domain) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  const normalized = normalizeDomain(domain);
  if (!normalized) return null;
  const claimedBy = await findSiteByDomain(normalized);
  if (claimedBy && claimedBy.siteId !== siteId) {
    return { error: "taken" };
  }
  site.customDomain = normalized;
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return normalized;
}

// The runtime counterpart to findSiteByPurchaseToken -- this is what lets
// a generic, identical site.js resolve its own site by asking "what's
// registered at my own domain" instead of carrying a siteId. Same linear-
// scan trade-off as the other lookups in this file.
async function findSiteByDomain(domain) {
  const normalized = normalizeDomain(domain);
  if (!normalized) return null;
  let files;
  try {
    files = await fs.readdir(SITES_DIR);
  } catch {
    return null;
  }
  for (const file of files) {
    if (!file.endsWith(".json") || file.endsWith(".tmp")) continue;
    const siteId = file.replace(/\.json$/, "");
    const site = await readSiteRaw(siteId);
    if (site && site.customDomain === normalized) return { siteId, site };
  }
  return null;
}

// Same shape as getSitePublic, plus the resolved siteId (the caller --
// app.js for content, admin.js for which site to log into -- needs it for
// any follow-up call, like login or item writes). Returns the literal
// string "revoked" (not null) when a domain IS registered but that site
// has been revoked -- the caller needs to tell that apart from "no domain
// registered at all", since only the former should show the "not
// licensed" block screen; the latter should fall back quietly.
export async function getSitePublicByDomain(domain) {
  const found = await findSiteByDomain(domain);
  if (!found) return null;
  if (found.site.status === "revoked") return "revoked";
  const { site, siteId } = found;
  return { siteId, config: site.config, items: site.items, kind: site.kind, templateKey: site.templateKey };
}

const AUTH_MAX_FAILURES = 12;
const AUTH_WINDOW_MS = 15 * 60 * 1000;

/**
 * Checks the `x-site-password` header against this site's own password.
 * Same brute-force-lockout shape as the internal admin's isAuthorized().
 */
export async function isSiteAuthorized(request, siteId) {
  const provided = (request.headers.get("x-site-password") || "").trim();
  if (!provided) return false;
  if (!SITE_ID_RE.test(siteId || "")) return false;

  const ip = getClientIp(request);
  const failKey = `site-auth-fail:${siteId}:${ip}`;
  const status = rateLimit(failKey, AUTH_MAX_FAILURES, AUTH_WINDOW_MS, { record: false });
  if (status.limited) return false;

  const site = await readSiteRaw(siteId);
  if (!site || site.status === "locked" || site.status === "revoked") {
    rateLimit(failKey, AUTH_MAX_FAILURES, AUTH_WINDOW_MS);
    return false;
  }
  const ok = verifyPassword(provided, site.passwordSalt, site.passwordHash);
  if (!ok) rateLimit(failKey, AUTH_MAX_FAILURES, AUTH_WINDOW_MS);
  return ok;
}

export async function siteExists(siteId) {
  return Boolean(await readSiteRaw(siteId));
}

// Used by the login route to give buyers a real reason (not just "wrong
// password") when their site's admin has been locked or revoked.
export async function getSiteStatus(siteId) {
  const site = await readSiteRaw(siteId);
  return site ? site.status || "active" : null;
}

// Records a successful admin login so the Sites tab can show real activity
// instead of just "created" dates. Best-effort -- never blocks the login
// response on this write.
export async function recordSiteLogin(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return;
  site.lastLoginAt = new Date().toISOString();
  await writeSiteRaw(siteId, site).catch(() => {});
}

const SITE_STATUSES = ["active", "locked", "revoked"];

// Admin-only (callers must check isAuthorized themselves -- this file has
// no concept of the internal admin password). Locked = admin login/writes
// blocked, storefront keeps running. Revoked = storefront itself goes dark.
export async function setSiteStatus(siteId, status) {
  if (!SITE_STATUSES.includes(status)) return null;
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  site.status = status;
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return site.status;
}

// Every provisioned site, for the admin Sites tab. Purchases are rare
// enough per buyer that a linear scan is fine -- same trade-off already
// made by findSiteByPurchaseToken above. Excludes password/hash.
export async function listAllSites() {
  let files;
  try {
    files = await fs.readdir(SITES_DIR);
  } catch {
    return [];
  }
  const sites = [];
  for (const file of files) {
    if (!file.endsWith(".json") || file.endsWith(".tmp")) continue;
    const siteId = file.replace(/\.json$/, "");
    const site = await readSiteRaw(siteId);
    if (!site) continue;
    sites.push({
      id: site.id,
      productId: site.productId,
      purchaseToken: site.purchaseToken,
      templateKey: site.templateKey,
      kind: site.kind,
      itemCount: Array.isArray(site.items) ? site.items.length : 0,
      status: site.status || "active",
      createdAt: site.createdAt,
      updatedAt: site.updatedAt,
      lastLoginAt: site.lastLoginAt || null,
      customDomain: site.customDomain || null,
    });
  }
  sites.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return sites;
}

export async function getSiteMeta(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  return { templateKey: site.templateKey, kind: site.kind };
}

// Only for use by the purchase-token-gated download page -- never expose
// this through a public/CORS-enabled route. Returns the site's own admin
// password in plaintext (see the comment in createSiteForPurchase for why
// that's stored, and why it's an acceptable trade-off here).
export async function getSiteAdminInfo(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  return { id: site.id, password: site.password, templateKey: site.templateKey, customDomain: site.customDomain || null };
}

// Called once per actual file download (not per page view). Replaces the
// site's password outright -- whatever was issued to an earlier download
// stops working the moment this runs, so only the most recently
// downloaded copy of the site can log into the live admin. This is a
// deliberate choice: an old/leaked/resold copy of the zip becomes useless
// for admin access as soon as a fresh, legitimate download happens.
export async function issueNewSitePassword(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  const password = generateSitePassword();
  const { salt, hash } = hashPassword(password);
  site.passwordSalt = salt;
  site.passwordHash = hash;
  site.password = password;
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return password;
}

export async function updateSiteConfig(siteId, input) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  const template = resolveTemplate(site.templateKey);
  site.config = template.sanitizeConfig({ ...site.config, ...(input || {}) });
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return site.config;
}

export async function listSiteItems(siteId) {
  const site = await readSiteRaw(siteId);
  return site ? site.items : null;
}

export async function addSiteItem(siteId, input, sanitizeItem) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  const item = { id: crypto.randomBytes(6).toString("hex"), ...sanitizeItem(input) };
  site.items.push(item);
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return item;
}

export async function updateSiteItem(siteId, itemId, input, sanitizeItem) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;
  const idx = site.items.findIndex((i) => i.id === itemId);
  if (idx === -1) return null;
  site.items[idx] = { id: itemId, ...sanitizeItem(input) };
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return site.items[idx];
}

export async function deleteSiteItem(siteId, itemId) {
  const site = await readSiteRaw(siteId);
  if (!site) return false;
  const next = site.items.filter((i) => i.id !== itemId);
  if (next.length === site.items.length) return false;
  site.items = next;
  site.updatedAt = new Date().toISOString();
  await writeSiteRaw(siteId, site);
  return true;
}

// Per-site backup for hosting subscribers -- same JSZip pattern as the
// internal app/api/backup/route.js, but scoped to just this site's own
// record and its own uploaded images, not the whole data/ folder. Gating
// (isSiteAuthorized + isSiteHostingActive) is the caller's job; this just
// builds the zip. Returns null if the site doesn't exist.
export async function buildSiteBackup(siteId) {
  const site = await readSiteRaw(siteId);
  if (!site) return null;

  const zip = new JSZip();
  // The site's full record as stored on disk (config + items). Includes
  // the password hash/salt/plaintext, same as the file this backs up --
  // that's not a new exposure here, since reaching this endpoint at all
  // already requires knowing this site's own password (see the /backup
  // route), the same trust boundary as every other per-site admin action.
  zip.file("site.json", JSON.stringify(site, null, 2));

  const uploadsDir = path.join(process.cwd(), "public", "uploads", "sites", siteId);
  let entries = [];
  try {
    entries = await fs.readdir(uploadsDir, { withFileTypes: true });
  } catch {
    entries = [];
  }
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    zip.file(`uploads/${entry.name}`, await fs.readFile(path.join(uploadsDir, entry.name)));
  }

  zip.file(
    "README.txt",
    [
      `Wyntek site backup - ${siteId} - ${new Date().toISOString()}`,
      "",
      "site.json is this site's full record: its settings and all of its",
      `${site.kind === "listings" ? "listings" : "products"}.`,
      "uploads/ contains every photo uploaded through this site's own admin.",
      "",
      "This is a data backup, not a self-serve restore tool -- contact",
      "Wyntek if you ever need to restore your site from one of these.",
    ].join("\n")
  );

  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

export { SITE_ID_RE };
