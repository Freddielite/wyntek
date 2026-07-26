import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "preview-unlocks.json");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function readUnlocks() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeUnlocks(unlocks) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(unlocks, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

// Records the intent-gate email capture from the customizer's preview
// unlock (see app/customize/page.js + app/api/preview-unlock/route.js).
// This is a lead list, not a security mechanism: the preview is a
// server-rendered screenshot in both states, so there's no code exposure
// to trace here -- this just tells you who's engaging with the customizer.
export async function addPreviewUnlock(input) {
  const email = String(input.email || "").trim().slice(0, 150);
  const productId = String(input.productId || "").trim().slice(0, 100);
  const templateKey = String(input.templateKey || "").trim().slice(0, 60);

  if (!EMAIL_RE.test(email)) {
    return { error: "Please provide a valid email." };
  }

  const unlocks = await readUnlocks();
  const entry = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    email,
    productId,
    templateKey,
    createdAt: new Date().toISOString(),
  };
  unlocks.unshift(entry);
  await writeUnlocks(unlocks.slice(0, 2000));
  return { entry };
}

export async function getPreviewUnlocks() {
  return readUnlocks();
}
