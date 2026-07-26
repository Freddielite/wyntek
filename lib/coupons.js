import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "coupons.json");

async function readCoupons() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeCoupons(coupons) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(coupons, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

export async function getCoupons() {
  return readCoupons();
}

export async function addCoupon({ code, type, value, maxUses, expiresAt }) {
  const cleanCode = String(code || "").trim().toUpperCase().slice(0, 30);
  if (!/^[A-Z0-9_-]{3,30}$/.test(cleanCode)) {
    return { error: "Code must be 3-30 characters: letters, numbers, - or _ only." };
  }
  const cleanType = type === "fixed" ? "fixed" : "percent";
  const cleanValue = Number(value);
  if (!cleanValue || cleanValue <= 0) {
    return { error: "Enter a discount value greater than 0." };
  }
  if (cleanType === "percent" && cleanValue > 100) {
    return { error: "Percentage discount can't exceed 100." };
  }

  const coupons = await readCoupons();
  if (coupons.some((c) => c.code === cleanCode)) {
    return { error: "That code already exists." };
  }

  const coupon = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    code: cleanCode,
    type: cleanType, // "percent" | "fixed"
    value: cleanValue,
    active: true,
    maxUses: Number(maxUses) > 0 ? Number(maxUses) : null, // null = unlimited
    uses: 0,
    expiresAt: expiresAt ? String(expiresAt).slice(0, 10) : "",
    createdAt: new Date().toISOString(),
  };
  coupons.unshift(coupon);
  await writeCoupons(coupons);
  return { coupon };
}

export async function updateCoupon(id, patch) {
  const coupons = await readCoupons();
  const i = coupons.findIndex((c) => c.id === id);
  if (i === -1) return null;
  if (typeof patch.active === "boolean") coupons[i].active = patch.active;
  await writeCoupons(coupons);
  return coupons[i];
}

export async function deleteCoupon(id) {
  const coupons = await readCoupons();
  const next = coupons.filter((c) => c.id !== id);
  if (next.length === coupons.length) return false;
  await writeCoupons(next);
  return true;
}

// Validates a code against a given price, WITHOUT consuming a use.
// Returns { valid, discountedPrice, coupon } or { valid: false, error }.
export async function checkCoupon(code, price) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) return { valid: false, error: "Enter a coupon code." };
  const coupons = await readCoupons();
  const coupon = coupons.find((c) => c.code === cleanCode);
  if (!coupon) return { valid: false, error: "That code isn't valid." };
  if (!coupon.active) return { valid: false, error: "That code is no longer active." };
  if (coupon.expiresAt && coupon.expiresAt < new Date().toISOString().slice(0, 10)) {
    return { valid: false, error: "That code has expired." };
  }
  if (coupon.maxUses !== null && coupon.uses >= coupon.maxUses) {
    return { valid: false, error: "That code has reached its usage limit." };
  }
  const discount = coupon.type === "fixed" ? coupon.value : (price * coupon.value) / 100;
  const discountedPrice = Math.max(0, Math.round(price - discount));
  return { valid: true, discountedPrice, coupon };
}

// Consumes a use — called only after a payment actually succeeds.
export async function redeemCoupon(code) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) return;
  const coupons = await readCoupons();
  const i = coupons.findIndex((c) => c.code === cleanCode);
  if (i === -1) return;
  coupons[i].uses = (coupons[i].uses || 0) + 1;
  await writeCoupons(coupons);
}
