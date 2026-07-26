import { pickHex, pickEnum, sanitizeImageUrl, resolveTemplate } from "@/lib/templates";
import { promises as fs } from "fs";
import path from "path";
import vm from "vm";

function str(v, max) {
  return String(v == null ? "" : v).slice(0, max);
}
function num(v, { min = -Infinity, max = Infinity, fallback = 0, int = false } = {}) {
  let n = Number(v);
  if (!Number.isFinite(n)) n = fallback;
  if (int) n = Math.round(n);
  return Math.min(Math.max(n, min), max);
}
function bool(v, fallback = false) {
  return typeof v === "boolean" ? v : fallback;
}
function strArray(v, { maxItems = 20, maxLen = 60 } = {}) {
  if (!Array.isArray(v)) return [];
  return v.map((s) => str(s, maxLen)).filter(Boolean).slice(0, maxItems);
}
// For <a href>, not something the server fetches -- just needs to not be a
// javascript:/data: URL that could execute in the visitor's browser.
function sanitizeLinkUrl(v, maxLen = 400) {
  const raw = str(v, maxLen).trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return "";
    return raw;
  } catch {
    return "";
  }
}

export function sanitizeListingItem(input = {}) {
  const c = input || {};
  const lat = Number(c.lat);
  const lng = Number(c.lng);
  return {
    title: str(c.title, 120) || "Untitled listing",
    price: num(c.price, { min: 0, max: 1e13 }),
    type: pickEnum(c.type, ["sale", "rent"], "sale"),
    beds: num(c.beds, { min: 0, max: 50, int: true }),
    baths: num(c.baths, { min: 0, max: 50, int: true }),
    sqft: num(c.sqft, { min: 0, max: 1e7, int: true }),
    city: str(c.city, 120),
    address: str(c.address, 200),
    lat: Number.isFinite(lat) && Math.abs(lat) <= 90 ? lat : null,
    lng: Number.isFinite(lng) && Math.abs(lng) <= 180 ? lng : null,
    emoji: str(c.emoji, 8) || "\ud83c\udfe0",
    color: pickHex(c.color, "#0F5132"),
    featured: bool(c.featured, false),
    exclusive: bool(c.exclusive, false),
    openAccess: bool(c.openAccess, false),
    tourUrl: sanitizeLinkUrl(c.tourUrl),
    amenities: strArray(c.amenities, { maxItems: 12, maxLen: 40 }),
    images: strArray(c.images, { maxItems: 12, maxLen: 500 }).map((u) => sanitizeImageUrl(u, 500)).filter(Boolean),
    description: str(c.description, 600),
  };
}

export function sanitizeProductItem(input = {}) {
  const c = input || {};
  const variants = c.variants && typeof c.variants === "object" ? c.variants : {};
  const sizes = strArray(variants.sizes, { maxItems: 20, maxLen: 12 });
  const colors = Array.isArray(variants.colors)
    ? variants.colors
        .slice(0, 20)
        .map((col) => ({ name: str(col?.name, 30), hex: pickHex(col?.hex, "#111827") }))
        .filter((col) => col.name)
    : [];
  return {
    name: str(c.name, 100) || "Untitled product",
    price: num(c.price, { min: 0, max: 1e13 }),
    compareAtPrice: c.compareAtPrice ? num(c.compareAtPrice, { min: 0, max: 1e13 }) : null,
    rating: num(c.rating, { min: 0, max: 5 }),
    reviewsCount: num(c.reviewsCount, { min: 0, max: 1e7, int: true }),
    emoji: str(c.emoji, 8) || "\ud83d\udce6",
    color: pickHex(c.color, "#6366F1"),
    category: str(c.category, 40),
    seller: str(c.seller, 80),
    verified: bool(c.verified, false),
    image: sanitizeImageUrl(c.image, 500),
    desc: str(c.desc, 400),
    stock: num(c.stock, { min: 0, max: 1e7, int: true }),
    variants: sizes.length || colors.length ? { ...(sizes.length ? { sizes } : {}), ...(colors.length ? { colors } : {}) } : undefined,
  };
}

export function sanitizeItemFor(kind, input) {
  return kind === "listings" ? sanitizeListingItem(input) : sanitizeProductItem(input);
}

// A newly purchased site shouldn't start with an empty admin -- it starts
// with the same sample listings/products the buyer previewed in the
// customizer, so there's already something to look at, edit, and delete
// rather than a blank screen. The demo file is our own trusted static
// asset (never user input), so evaluating it in a throwaway vm context to
// pull out the array it assigns is safe.
export async function loadSeedItems(templateKey, kind) {
  try {
    const template = resolveTemplate(templateKey);
    const file = path.join(template.coreDir, template.demoDataFile);
    const code = await fs.readFile(file, "utf8");
    const sandbox = { window: {} };
    vm.createContext(sandbox);
    vm.runInContext(code, sandbox, { timeout: 1000 });
    const raw = kind === "listings" ? sandbox.window.SITE_LISTINGS : sandbox.window.SITE_PRODUCTS;
    const list = Array.isArray(raw) ? raw : [];
    return list.map((item) => sanitizeItemFor(kind, item));
  } catch {
    return [];
  }
}
