import { promises as fs } from "fs";
import fsSync from "fs";
import path from "path";
import { pickHex, pickEnum } from "@/lib/templates";

// Where uploaded (self-registered) templates live.
export const UPLOADED_DIR = path.join(process.cwd(), "data", "uploaded-templates");
const REGISTRY_FILE = path.join(process.cwd(), "data", "uploaded-templates.json");

// Files every uploaded template must contain to function like the built-ins.
const REQUIRED_FILES = ["index.html", "style.css", "app.js", "config.js"];

/* ----------------------------- manifest ----------------------------- */

const CONTROL_TYPES = ["text", "textarea", "color", "select", "toggle", "number", "list", "object-list"];

// Validate a manifest object. Returns { ok, error } or { ok:true, manifest }.
export function validateManifest(raw) {
  if (!raw || typeof raw !== "object") return { ok: false, error: "template.json is missing or invalid." };
  const key = String(raw.key || "").trim();
  if (!/^[a-zA-Z][a-zA-Z0-9-]{1,40}$/.test(key)) {
    return { ok: false, error: "Manifest 'key' must be letters/numbers/dashes, starting with a letter (e.g. 'barbershop' or 'logisticsPro')." };
  }
  const label = String(raw.label || "").trim();
  if (!label) return { ok: false, error: "Manifest 'label' is required." };
  const dataFile = String(raw.dataFile || "").trim();
  if (!/^[a-zA-Z0-9._-]+\.js$/.test(dataFile)) {
    return { ok: false, error: "Manifest 'dataFile' must be a .js filename (e.g. 'services.js')." };
  }
  if (!raw.defaultConfig || typeof raw.defaultConfig !== "object") {
    return { ok: false, error: "Manifest 'defaultConfig' object is required." };
  }
  if (!Array.isArray(raw.controls) || raw.controls.length === 0) {
    return { ok: false, error: "Manifest 'controls' must be a non-empty array." };
  }
  // Optional: marketing copy the admin "Add script" form can auto-fill from,
  // so the author doesn't have to retype title/description/price/highlights
  // by hand after uploading. Entirely optional — everything here has a
  // sensible fallback (or is just omitted) if not provided.
  let listing = null;
  if (raw.listing && typeof raw.listing === "object") {
    const title = String(raw.listing.title || "").trim();
    const description = String(raw.listing.description || "").trim();
    const price = Number(raw.listing.price);
    const highlights = Array.isArray(raw.listing.highlights)
      ? raw.listing.highlights.map((h) => String(h).slice(0, 60)).filter(Boolean).slice(0, 8)
      : [];
    listing = {
      title: title ? title.slice(0, 80) : null,
      description: description ? description.slice(0, 600) : null,
      price: Number.isFinite(price) && price >= 0 ? price : null,
      highlights,
    };
  }
  for (const c of raw.controls) {
    if (!c || !CONTROL_TYPES.includes(c.type)) {
      return { ok: false, error: `Each control needs a valid type (${CONTROL_TYPES.join(", ")}).` };
    }
    if (!c.path || typeof c.path !== "string") {
      return { ok: false, error: "Each control needs a 'path' (e.g. 'colors.primary')." };
    }
    if (c.type === "select" && !Array.isArray(c.options)) {
      return { ok: false, error: "Select controls need an 'options' array of [value,label] pairs." };
    }
    if (c.type === "number") {
      if (c.min != null && typeof c.min !== "number") return { ok: false, error: "Number control 'min' must be a number." };
      if (c.max != null && typeof c.max !== "number") return { ok: false, error: "Number control 'max' must be a number." };
    }
    if (c.type === "list") {
      if (c.maxItems != null && typeof c.maxItems !== "number") return { ok: false, error: "List control 'maxItems' must be a number." };
      if (c.itemMaxLength != null && typeof c.itemMaxLength !== "number") return { ok: false, error: "List control 'itemMaxLength' must be a number." };
    }
    if (c.type === "object-list") {
      if (!Array.isArray(c.fields) || c.fields.length === 0) {
        return { ok: false, error: "object-list controls need a non-empty 'fields' array of { key, label }." };
      }
      for (const f of c.fields) {
        if (!f || typeof f.key !== "string" || !f.key) {
          return { ok: false, error: "Each object-list field needs a string 'key'." };
        }
      }
      if (c.maxItems != null && typeof c.maxItems !== "number") return { ok: false, error: "object-list 'maxItems' must be a number." };
    }
  }
  return {
    ok: true,
    manifest: {
      key,
      label: label.slice(0, 80),
      dataFile,
      defaultConfig: raw.defaultConfig,
      controls: raw.controls.map((c) => ({
        type: c.type,
        path: String(c.path).slice(0, 80),
        label: String(c.label || c.path).slice(0, 60),
        options: c.type === "select" ? c.options.slice(0, 12) : undefined,
        maxLength: Number(c.maxLength) || undefined,
        min: c.type === "number" && typeof c.min === "number" ? c.min : undefined,
        max: c.type === "number" && typeof c.max === "number" ? c.max : undefined,
        maxItems: (c.type === "list" || c.type === "object-list") && typeof c.maxItems === "number" ? c.maxItems : undefined,
        itemMaxLength: c.type === "list" && typeof c.itemMaxLength === "number" ? c.itemMaxLength : undefined,
        fields:
          c.type === "object-list"
            ? c.fields.slice(0, 12).map((f) => ({
                key: String(f.key).slice(0, 40),
                label: String(f.label || f.key).slice(0, 60),
                maxLength: Number(f.maxLength) || undefined,
              }))
            : undefined,
      })),
      files: Array.isArray(raw.files) ? raw.files.filter((f) => typeof f === "string") : null,
      listing,
    },
  };
}

// Read/write a nested path like "colors.primary" on an object.
function getPath(obj, p) {
  return p.split(".").reduce((o, k) => (o == null ? o : o[k]), obj);
}
function setPath(obj, p, val) {
  const keys = p.split(".");
  let node = obj;
  while (keys.length > 1) {
    const k = keys.shift();
    if (typeof node[k] !== "object" || node[k] == null) node[k] = {};
    node = node[k];
  }
  node[keys[0]] = val;
}

// Generic sanitizer built from the manifest: start from defaults, then for each
// declared control coerce the incoming value by its type. Anything not declared
// as a control falls back to the manifest default (so buyers can only change
// what the template author exposed).
export function sanitizeFromManifest(manifest, input = {}) {
  const out = JSON.parse(JSON.stringify(manifest.defaultConfig || {}));
  const c = input || {};
  for (const ctrl of manifest.controls) {
    const def = getPath(out, ctrl.path);
    const val = getPath(c, ctrl.path);
    if (ctrl.type === "color") {
      setPath(out, ctrl.path, pickHex(val, typeof def === "string" ? def : "#000000"));
    } else if (ctrl.type === "toggle") {
      setPath(out, ctrl.path, typeof val === "boolean" ? val : !!def);
    } else if (ctrl.type === "select") {
      const opts = (ctrl.options || []).map((o) => (Array.isArray(o) ? o[0] : o));
      setPath(out, ctrl.path, pickEnum(val, opts, def));
    } else if (ctrl.type === "number") {
      const n = Number(val);
      const fallbackN = Number(def);
      let num = Number.isFinite(n) ? n : Number.isFinite(fallbackN) ? fallbackN : 0;
      if (typeof ctrl.min === "number") num = Math.max(ctrl.min, num);
      if (typeof ctrl.max === "number") num = Math.min(ctrl.max, num);
      setPath(out, ctrl.path, num);
    } else if (ctrl.type === "list") {
      const maxItems = ctrl.maxItems || 20;
      const itemMax = ctrl.itemMaxLength || 60;
      const arr = Array.isArray(val) ? val : Array.isArray(def) ? def : [];
      setPath(
        out,
        ctrl.path,
        arr.slice(0, maxItems).map((x) => String(x == null ? "" : x).slice(0, itemMax))
      );
    } else if (ctrl.type === "object-list") {
      const maxItems = ctrl.maxItems || 20;
      const fields = Array.isArray(ctrl.fields) ? ctrl.fields : [];
      const arr = Array.isArray(val) ? val : Array.isArray(def) ? def : [];
      setPath(
        out,
        ctrl.path,
        arr.slice(0, maxItems).map((item) => {
          const o = {};
          for (const f of fields) {
            const raw = item && typeof item === "object" ? item[f.key] : undefined;
            o[f.key] = String(raw == null ? "" : raw).slice(0, f.maxLength || 60);
          }
          return o;
        })
      );
    } else {
      // text / textarea
      const max = ctrl.maxLength || (ctrl.type === "textarea" ? 400 : 120);
      const s = val == null ? (def == null ? "" : String(def)) : String(val);
      setPath(out, ctrl.path, s.slice(0, max));
    }
  }
  return out;
}

/* --------------------------- registry I/O --------------------------- */

async function readRegistry() {
  try {
    const raw = await fs.readFile(REGISTRY_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
function readRegistrySync() {
  try {
    const raw = fsSync.readFileSync(REGISTRY_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
async function writeRegistry(list) {
  const tmp = `${REGISTRY_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(list, null, 2), "utf8");
  await fs.rename(tmp, REGISTRY_FILE);
}

export async function listUploadedTemplates() {
  return readRegistry();
}
export function listUploadedTemplatesSync() {
  return readRegistrySync();
}
export async function getUploadedTemplate(key) {
  const list = await readRegistry();
  return list.find((t) => t.key === key) || null;
}

// Turn a stored manifest into a registry entry shaped exactly like a built-in
// TEMPLATES entry, so every existing consumer works unchanged.
export function uploadedEntry(meta) {
  const coreDir = path.join(UPLOADED_DIR, meta.key);
  return {
    label: meta.label,
    coreDir,
    demoDataFile: meta.dataFile,
    files: meta.files && meta.files.length ? meta.files : ["index.html", "style.css", "app.js", meta.dataFile, "README.txt"],
    sanitizeConfig: (input) => sanitizeFromManifest(meta, input),
    uploaded: true,
    manifest: meta,
  };
}

// Map of all uploaded templates as registry entries (sync, for merging into
// the built-in TEMPLATES lookups).
export function uploadedEntriesMapSync() {
  const map = {};
  for (const meta of readRegistrySync()) map[meta.key] = uploadedEntry(meta);
  return map;
}

/* ---------------------------- registration ---------------------------- */

// Store a validated template: write files to disk, ensure site.js licensing +
// preview support, and add the manifest to the registry.
export async function registerUploadedTemplate(manifest, filesMap) {
  // filesMap: { [relPath]: Buffer }
  for (const req of REQUIRED_FILES) {
    if (!filesMap[req]) return { ok: false, error: `Zip is missing required file: ${req}` };
  }
  if (!filesMap[manifest.dataFile]) {
    return { ok: false, error: `Zip is missing the data file named in the manifest: ${manifest.dataFile}` };
  }

  const dir = path.join(UPLOADED_DIR, manifest.key);
  await fs.mkdir(dir, { recursive: true });
  for (const [rel, buf] of Object.entries(filesMap)) {
    if (rel === "template.json") continue; // manifest lives in the registry, not the served files
    const outPath = path.join(dir, rel);
    if (!outPath.startsWith(dir)) continue; // traversal guard
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, buf);
  }

  // Ensure index.html loads site.js before config.js, so the screenshot engine
  // can inject a preview site ID (bypassing the license gate) and the download
  // flow's generated site.js provisions the real site — identical to built-ins.
  const idxPath = path.join(dir, "index.html");
  let idx = await fs.readFile(idxPath, "utf8");
  if (!/src=["']site\.js["']/.test(idx)) {
    idx = idx.replace(/<script[^>]*src=["']config\.js["'][^>]*><\/script>/i,
      '<script src="site.js"></script>\n  <script src="config.js"></script>');
    await fs.writeFile(idxPath, idx);
  }

  const base = ["index.html", "style.css", "app.js", manifest.dataFile, "config.js"];
  // Conventional extras we recognize automatically if present, plus anything
  // the manifest author explicitly declared under "files" (e.g. a live
  // backend like api/server.js) — as long as it was actually in the zip.
  const conventionalExtras = ["README.txt", "admin/index.html", "admin/README.txt", "LICENSE.txt"];
  const declaredExtras = Array.isArray(manifest.files) ? manifest.files : [];
  const files = [
    ...new Set([
      ...base,
      ...conventionalExtras.filter((f) => filesMap[f]),
      ...declaredExtras.filter((f) => filesMap[f] && !base.includes(f)),
    ]),
  ];

  const list = await readRegistry();
  const meta = {
    key: manifest.key,
    label: manifest.label,
    dataFile: manifest.dataFile,
    defaultConfig: manifest.defaultConfig,
    controls: manifest.controls,
    files,
    listing: manifest.listing || null,
    uploadedAt: new Date().toISOString(),
  };
  const i = list.findIndex((t) => t.key === manifest.key);
  if (i === -1) list.unshift(meta);
  else list[i] = meta; // re-upload = update in place
  await writeRegistry(list);

  return { ok: true, meta, replaced: i !== -1 };
}

export async function deleteUploadedTemplate(key) {
  const list = await readRegistry();
  const next = list.filter((t) => t.key !== key);
  if (next.length === list.length) return false;
  await writeRegistry(next);
  await fs.rm(path.join(UPLOADED_DIR, key), { recursive: true, force: true }).catch(() => {});
  return true;
}
