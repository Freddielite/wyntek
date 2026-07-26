import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { templateKeyOrDefault } from "@/lib/templates";

const PRODUCTS_FILE = path.join(process.cwd(), "data", "products.json");
const PURCHASES_FILE = path.join(process.cwd(), "data", "purchases.json");
export const FILES_DIR = path.join(process.cwd(), "data", "product-files");

async function readJson(file) {
  try {
    const raw = await fs.readFile(file, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeJson(file, data) {
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/* ---------- Products ---------- */

function sanitizeProduct(input) {
  return {
    title: String(input.title || "").trim().slice(0, 100),
    desc: String(input.desc || "").trim().slice(0, 400),
    price: Math.max(0, Math.round(Number(input.price) || 0)), // NGN, whole naira
    image: String(input.image || "").slice(0, 300),
    file: String(input.file || "").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 200),
    customizable: !!input.customizable,
    templateKey: !!input.customizable ? templateKeyOrDefault(input.templateKey) : "",
    highlights: Array.isArray(input.highlights)
      ? input.highlights.map((h) => String(h).slice(0, 40)).filter(Boolean).slice(0, 4)
      : [],
  };
}

export async function getProductsFull() {
  return readJson(PRODUCTS_FILE);
}

// Public view: never expose the file name
export async function getProductsPublic() {
  const products = await getProductsFull();
  return products.map(({ file, ...rest }) => ({ ...rest, available: !!file || rest.customizable }));
}

export async function addProduct(input) {
  const products = await getProductsFull();
  const product = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    ...sanitizeProduct(input),
  };
  products.unshift(product);
  await writeJson(PRODUCTS_FILE, products);
  return product;
}

export async function updateProduct(id, input) {
  const products = await getProductsFull();
  const i = products.findIndex((p) => p.id === id);
  if (i === -1) return null;
  products[i] = { id, createdAt: products[i].createdAt, ...sanitizeProduct(input) };
  await writeJson(PRODUCTS_FILE, products);
  return products[i];
}

export async function deleteProduct(id) {
  const products = await getProductsFull();
  const target = products.find((p) => p.id === id);
  const next = products.filter((p) => p.id !== id);
  if (next.length === products.length) return false;
  await writeJson(PRODUCTS_FILE, next);
  if (target?.file) {
    fs.unlink(path.join(FILES_DIR, target.file)).catch(() => {});
  }
  return true;
}

/* ---------- Purchases ---------- */

const DOWNLOAD_LIMIT = 5;
const EXPIRY_DAYS = 7;

export async function getPurchases() {
  return readJson(PURCHASES_FILE);
}

export async function findPurchaseByReference(reference) {
  const purchases = await getPurchases();
  return purchases.find((p) => p.reference === reference) || null;
}

export async function addPurchase({
  productId,
  email,
  reference,
  amount,
  configId = "",
  couponCode = "",
  siteId = "",
  hostingPlan = "none",
}) {
  const purchases = await getPurchases();
  const safeHostingPlan = hostingPlan === "monthly" ? "monthly" : "none";
  const purchase = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    token: crypto.randomBytes(24).toString("hex"),
    productId,
    email: String(email || "").slice(0, 150),
    reference: String(reference || "").slice(0, 100),
    amount: Number(amount) || 0,
    configId: String(configId || "").slice(0, 40),
    couponCode: String(couponCode || "").slice(0, 30),
    siteId: String(siteId || "").slice(0, 20),
    downloads: 0,
    // "none" | "monthly" -- whether this buyer opted into recurring site
    // hosting at checkout. hostingStatus tracks the Paystack subscription
    // itself (see lib/hosting.js): "none" (no hosting chosen), "pending"
    // (chose monthly, hasn't completed the subscription charge yet),
    // "active", "past_due" (a charge failed, grace period running),
    // "canceled" (Paystack confirmed the subscription won't renew).
    hostingPlan: safeHostingPlan,
    hostingStatus: safeHostingPlan === "monthly" ? "pending" : "none",
    hostingSubscriptionCode: "",
    hostingActivatedAt: null,
    hostingLastFailedAt: null,
    createdAt: new Date().toISOString(),
  };
  purchases.unshift(purchase);
  await writeJson(PURCHASES_FILE, purchases);
  return purchase;
}

export async function getPurchaseByToken(token) {
  if (!token || typeof token !== "string") return { error: "Invalid link" };
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.token === token);
  if (!purchase) return { error: "This download link is not valid." };
  const since = purchase.renewedAt || purchase.createdAt;
  const ageDays = (Date.now() - new Date(since).getTime()) / 86400000;
  if (ageDays > EXPIRY_DAYS) return { error: "This download link has expired." };
  if (purchase.downloads >= DOWNLOAD_LIMIT) return { error: "This link has reached its download limit." };
  return { purchase };
}

// Same lookup but with no expiry/download-limit checks — used for disputes,
// since a buyer should be able to report an issue even after their link expires.
export async function getPurchaseRawByToken(token) {
  if (!token || typeof token !== "string") return null;
  const purchases = await getPurchases();
  return purchases.find((p) => p.token === token) || null;
}

// Admin action: resets the download count and restarts the 7-day expiry
// window, without touching the original createdAt (which revenue reporting
// relies on). Used to fix "my link broke / expired" disputes.
export async function renewPurchase(purchaseId) {
  const purchases = await getPurchases();
  const i = purchases.findIndex((p) => p.id === purchaseId);
  if (i === -1) return null;
  purchases[i].downloads = 0;
  purchases[i].renewedAt = new Date().toISOString();
  await writeJson(PURCHASES_FILE, purchases);
  return purchases[i];
}

export async function recordDownload(token) {
  const purchases = await getPurchases();
  const i = purchases.findIndex((p) => p.token === token);
  if (i === -1) return;
  purchases[i].downloads += 1;
  await writeJson(PURCHASES_FILE, purchases);
}

// Self-heal path: a purchase made before site auto-provisioning existed
// (or where creation silently failed) has no siteId. Rather than needing
// a manual admin fix, the download route creates the missing site the
// next time it's requested and calls this to attach it permanently.
export async function setPurchaseSiteId(purchaseId, siteId) {
  const purchases = await getPurchases();
  const i = purchases.findIndex((p) => p.id === purchaseId);
  if (i === -1) return null;
  purchases[i].siteId = String(siteId || "").slice(0, 20);
  await writeJson(PURCHASES_FILE, purchases);
  return purchases[i];
}

// General-purpose patch for the hosting fields on a purchase -- see
// lib/hosting.js, which is the only caller. Kept generic (not one setter
// per field) since a single webhook event often needs to update 2-3
// fields atomically (e.g. hostingStatus + hostingLastFailedAt together).
export async function setPurchaseHosting(purchaseId, patch) {
  const purchases = await getPurchases();
  const i = purchases.findIndex((p) => p.id === purchaseId);
  if (i === -1) return null;
  purchases[i] = { ...purchases[i], ...patch };
  await writeJson(PURCHASES_FILE, purchases);
  return purchases[i];
}

// Paystack's subscription.disable / invoice.payment_failed webhooks don't
// carry our own metadata (metadata belongs to the transaction, not the
// subscription resource) -- this is how those get linked back to a
// purchase, once handleSubscriptionCreate has recorded the code once.
export async function findPurchaseByHostingSubscriptionCode(subscriptionCode) {
  const purchases = await getPurchases();
  return purchases.find((p) => p.hostingSubscriptionCode === subscriptionCode) || null;
}

// subscription.create fires right after the hosting-subscription charge
// succeeds, but without our metadata -- correlate by email instead,
// picking the most recent purchase that chose monthly hosting and hasn't
// been linked to a subscription code yet.
export async function findLatestPendingHostingPurchaseByEmail(email) {
  const purchases = await getPurchases();
  return (
    purchases
      .filter((p) => p.email === email && p.hostingPlan === "monthly" && !p.hostingSubscriptionCode)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0] || null
  );
}

// Admin action: after Paystack confirms a refund went through, mirror it on
// the matching local purchase record (if one exists -- a transaction can be
// refunded even if, e.g., a dispute created it manually and no purchase row
// was ever recorded) so Customers/purchases views reflect it without a
// second trip to Paystack.
export async function markPurchaseRefunded(reference, { amount, refundedAt } = {}) {
  const purchases = await getPurchases();
  const i = purchases.findIndex((p) => p.reference === reference);
  if (i === -1) return null;
  purchases[i].refunded = true;
  purchases[i].refundAmount = Number(amount) || purchases[i].amount;
  purchases[i].refundedAt = refundedAt || new Date().toISOString();
  await writeJson(PURCHASES_FILE, purchases);
  return purchases[i];
}

