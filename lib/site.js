import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "site.json");

export const SITE_DEFAULTS = {
  phone: "+234 813 389 5222",
  email: "wynteknologies@gmail.com",
  whatsapp: "2348133895222",
  workspacePhoto: "/hero-workspace.jpg",
  workspaceCaption: "FIELD PHOTO / WYNTEK WORKSPACE",
  // Seeded from the env var so nothing changes for existing deployments
  // until an admin actually edits this from the Sites tab. Once saved
  // here, this value takes over from the env var (see
  // lib/hosting.js#getHostingPriceNgn) -- the env var still works as the
  // one-time starting point, not as an ongoing override.
  hostingPriceNgn: Math.max(0, Math.round(Number(process.env.HOSTING_MONTHLY_PRICE_NGN) || 5000)),
};

export async function getSite() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const saved = JSON.parse(raw);
    return { ...SITE_DEFAULTS, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    return { ...SITE_DEFAULTS };
  }
}

export async function saveSite(input) {
  const clean = {
    phone: String(input.phone || SITE_DEFAULTS.phone).trim().slice(0, 40),
    email: String(input.email || SITE_DEFAULTS.email).trim().slice(0, 150),
    whatsapp: String(input.whatsapp || SITE_DEFAULTS.whatsapp).replace(/\D/g, "").slice(0, 20),
    workspacePhoto: String(input.workspacePhoto || SITE_DEFAULTS.workspacePhoto).slice(0, 300),
    workspaceCaption: String(input.workspaceCaption || SITE_DEFAULTS.workspaceCaption)
      .trim()
      .slice(0, 80),
    // Clamped to a sane range rather than trusting the client outright --
    // 0 is allowed on purpose (a way to run hosting for free / promo).
    hostingPriceNgn: Math.max(
      0,
      Math.min(1000000, Math.round(Number(input.hostingPriceNgn) || SITE_DEFAULTS.hostingPriceNgn))
    ),
  };
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(clean, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
  return clean;
}
