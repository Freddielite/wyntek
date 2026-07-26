import { promises as fs } from "fs";
import path from "path";
import {
  getProductsFull,
  getPurchases,
  setPurchaseHosting,
  findPurchaseByHostingSubscriptionCode,
  findLatestPendingHostingPurchaseByEmail,
} from "@/lib/products-shop";
import { setSiteStatus, createSiteForPurchase, contentKindFor } from "@/lib/sites";
import { getConfig } from "@/lib/customizer";
import { loadSeedItems } from "@/lib/site-items";
import { notifyHosting } from "@/lib/notify";
import { sendHostingActivatedEmail } from "@/lib/mail";
import { getSite } from "@/lib/site";

/*
 * The live admin (siteId + backend) used to be given away free with every
 * one-time purchase. This is the recurring-revenue lever on top of that:
 * buyers can opt into monthly hosting at checkout, billed via Paystack's
 * Subscriptions API.
 *
 * Design choice worth flagging explicitly: this is a SEPARATE recurring
 * charge from the one-time script price, not a single combined
 * subscription. Paystack's plan-based subscriptions charge the exact same
 * `plan.amount` every cycle -- there's no way to make the first charge
 * (script + hosting) differ from every renewal (hosting only) within one
 * plan. Combining them would either overcharge every month, or require a
 * second plan just for renewals, which is worse. So: the product purchase
 * stays a normal one-off transaction (unchanged), and hosting is its own
 * Paystack plan/subscription, kicked off as a second step right after
 * checkout (see app/api/hosting/subscribe).
 */

const PLAN_CACHE_FILE = path.join(process.cwd(), "data", "hosting-plan.json");

// The monthly price now lives in site settings (admin-editable, see the
// Sites tab) rather than only an env var. The env var still seeds the
// initial value (see SITE_DEFAULTS in lib/site.js) but once an admin
// saves a price from the UI, that saved value is what's actually used
// going forward -- this function is the one place that decides which.
export async function getHostingPriceNgn() {
  const site = await getSite();
  const value = Number(site?.hostingPriceNgn);
  if (Number.isFinite(value) && value >= 0) return Math.round(value);
  return Math.max(0, Math.round(Number(process.env.HOSTING_MONTHLY_PRICE_NGN) || 5000));
}

// When true (the default): a site is only ever provisioned once hosting
// is actually active (see handleHostingChargeSuccess below) -- a
// one-time buyer gets just the zip, no live admin, until they subscribe.
// Set this to "false" only if you deliberately want to go back to giving
// every customizable purchase a free live admin, no hosting required.
export const REQUIRE_HOSTING_FOR_SITE =
  String(process.env.REQUIRE_HOSTING_FOR_SITE ?? "true").trim().toLowerCase() !== "false";

// Paystack itself does NOT retry a failed subscription charge until the
// NEXT billing cycle (a full month later) -- see "Subscriptions aren't
// retried" in their docs. So relying only on subscription.disable would
// mean a full month of free access after a card fails. This grace period
// is what actually enforces non-payment on a sane timescale; see
// enforceHostingGraceForSite, called from the site's own login route.
export const HOSTING_GRACE_DAYS = Math.max(0, Number(process.env.HOSTING_GRACE_DAYS) || 3);

async function readCachedPlanCode(currentPrice) {
  if (process.env.PAYSTACK_HOSTING_PLAN_CODE) return process.env.PAYSTACK_HOSTING_PLAN_CODE;
  try {
    const raw = await fs.readFile(PLAN_CACHE_FILE, "utf8");
    const data = JSON.parse(raw);
    // If the configured price ever changes, the cached plan (created at
    // the old price) is stale -- fall through and create a fresh one
    // rather than silently keep billing the old amount.
    if (data.amount === currentPrice) return data.planCode || null;
    return null;
  } catch {
    return null;
  }
}

async function cachePlanCode(planCode, amount) {
  await fs.writeFile(
    PLAN_CACHE_FILE,
    JSON.stringify({ planCode, amount, createdAt: new Date().toISOString() }, null, 2),
    "utf8"
  );
}

// Creates the Paystack Plan the first time it's needed (or the first time
// after the admin changes the price), then reuses the same plan_code
// after that (or set PAYSTACK_HOSTING_PLAN_CODE to pin a specific one
// yourself, e.g. one already created in the dashboard).
export async function ensureHostingPlan() {
  const price = await getHostingPriceNgn();
  const cached = await readCachedPlanCode(price);
  if (cached) return cached;

  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error("PAYSTACK_SECRET_KEY not set");

  const res = await fetch("https://api.paystack.co/plan", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Wyntek Site Hosting (Monthly)",
      interval: "monthly",
      amount: price * 100,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.status || !data.data?.plan_code) {
    throw new Error(data.message || "Could not create the Paystack hosting plan");
  }
  await cachePlanCode(data.data.plan_code, price);
  return data.data.plan_code;
}

// Starts the recurring charge for a buyer who already made a purchase
// with hostingPlan === "monthly". Reuses transaction/initialize (same
// endpoint checkout uses) but with `plan` set -- Paystack then charges
// the plan's amount (ignoring whatever `amount` is passed) and
// auto-subscribes the customer once they pay. See:
// https://paystack.com/docs/payments/subscriptions/#adding-plan-code-to-a-transaction
export async function initializeHostingSubscription({ email, purchaseId, origin }) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return { error: "Payments are not set up yet." };

  let planCode;
  try {
    planCode = await ensureHostingPlan();
  } catch (err) {
    return { error: err.message || "Could not set up the hosting plan." };
  }
  const price = await getHostingPriceNgn();

  try {
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        amount: price * 100,
        plan: planCode,
        // A dedicated callback -- NOT the main checkout/verify -- since
        // this transaction's metadata has no productId, and the main
        // verify route would misread it as an unknown-product purchase.
        callback_url: `${origin}/api/hosting/verify`,
        metadata: { purpose: "hosting-subscription", purchaseId },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.status || !data.data?.authorization_url) {
      return { error: data.message || "Could not start the hosting subscription." };
    }
    return { url: data.data.authorization_url };
  } catch (err) {
    return { error: err.message || "Could not reach the payment provider." };
  }
}

/* ------------------------------------------------------------------------
 * Webhook handlers -- called from app/api/paystack/webhook (both this and
 * the browser-redirect path in app/api/hosting/verify can call these; both
 * are idempotent, same pattern as lib/fulfillment.js's dual-path design.
 * ---------------------------------------------------------------------- */

// The hosting-subscription's own charge.success (NOT a normal product
// purchase's -- those still go through lib/fulfillment.js unchanged).
// Distinguished by metadata.purpose, checked by the caller before this is
// invoked.
export async function handleHostingChargeSuccess(tx) {
  const purchaseId = tx?.metadata?.purchaseId;
  if (!purchaseId) return { status: "error", reason: "missing purchaseId in metadata" };

  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.id === purchaseId);
  if (!purchase) return { status: "error", reason: `unknown purchase ${purchaseId}` };

  const wasAlreadyActive = purchase.hostingStatus === "active";

  await setPurchaseHosting(purchaseId, {
    // Covers a buyer upgrading from "none" via the self-serve flow, not
    // just one who already chose "monthly" at checkout -- without this,
    // the Subscribers admin list would keep showing them as "NOT
    // SUBSCRIBED" even after a real charge succeeded.
    hostingPlan: "monthly",
    hostingStatus: "active",
    hostingActivatedAt: purchase.hostingActivatedAt || new Date().toISOString(),
    hostingLastFailedAt: null,
  });

  if (!purchase.siteId) {
    // REQUIRE_HOSTING_FOR_SITE was on, so provisioning was withheld until
    // now -- create the site for the first time.
    try {
      const product = (await getProductsFull()).find((p) => p.id === purchase.productId);
      const entry = purchase.configId ? await getConfig(purchase.configId) : null;
      const templateKey = entry?.templateKey || product?.templateKey;
      const kind = contentKindFor(templateKey);
      const seedItems = await loadSeedItems(templateKey, kind);
      const { siteId } = await createSiteForPurchase({
        templateKey,
        config: entry?.config || {},
        productId: purchase.productId,
        purchaseToken: purchase.reference,
        seedItems,
      });
      await setPurchaseHosting(purchaseId, { siteId });
      await notifyHosting(`🌐 Hosting activated + site provisioned for ${purchase.email}`);
    } catch (err) {
      console.warn("[hosting] failed to provision site after activation for purchase", purchaseId, err);
      await notifyHosting(`⚠️ Hosting paid but site provisioning failed for ${purchase.email} — check logs.`);
    }
  } else if (!wasAlreadyActive) {
    // Site already existed (REQUIRE_HOSTING_FOR_SITE is off, or this was
    // previously soft-locked for a lapsed payment) -- make sure it's
    // unlocked now that hosting is paid up.
    await setSiteStatus(purchase.siteId, "active").catch(() => {});
    await notifyHosting(`🌐 Hosting ${purchase.hostingActivatedAt ? "reactivated" : "activated"} for ${purchase.email}`);
  }

  return { status: "ok" };
}

// subscription.create -- fired right after the charge above, but as a
// separate event whose payload doesn't carry our metadata (metadata
// belongs to the transaction, not the subscription resource). Correlate
// by email: the most recent purchase for that email that chose monthly
// hosting and doesn't have a subscription code recorded yet.
export async function handleSubscriptionCreate(data) {
  const subscriptionCode = data?.subscription_code || data?.subscription?.subscription_code;
  const email = data?.customer?.email;
  if (!subscriptionCode || !email) {
    return { status: "error", reason: "missing subscription_code or customer email" };
  }

  const purchase = await findLatestPendingHostingPurchaseByEmail(email);
  if (!purchase) return { status: "error", reason: `no pending hosting purchase for ${email}` };

  await setPurchaseHosting(purchase.id, { hostingSubscriptionCode: subscriptionCode });
  return { status: "ok" };
}

// subscription.disable -- Paystack's own final word that this
// subscription won't be charged again (cancelled, or "complete" if it had
// an invoice_limit -- this plan has none, so in practice this only fires
// on cancellation). Lock the site right away; no additional grace needed,
// Paystack has already given up retrying by the time this fires.
export async function handleSubscriptionDisable(data) {
  const subscriptionCode = data?.subscription_code || data?.subscription?.subscription_code;
  if (!subscriptionCode) return { status: "error", reason: "missing subscription_code" };

  const purchase = await findPurchaseByHostingSubscriptionCode(subscriptionCode);
  if (!purchase) return { status: "error", reason: `no purchase for subscription ${subscriptionCode}` };

  await setPurchaseHosting(purchase.id, { hostingStatus: "canceled" });
  if (purchase.siteId) await setSiteStatus(purchase.siteId, "locked").catch(() => {});
  await notifyHosting(`🚫 Hosting subscription cancelled for ${purchase.email} — site locked.`);
  return { status: "ok" };
}

// invoice.payment_failed -- a single failed renewal attempt. Just records
// the failure and alerts; HOSTING_GRACE_DAYS after this timestamp is when
// enforceHostingGraceForSite (called from the site's own login route)
// actually locks it.
export async function handleInvoicePaymentFailed(data) {
  const subscriptionCode = data?.subscription?.subscription_code || data?.subscription_code;
  if (!subscriptionCode) return { status: "error", reason: "missing subscription_code" };

  const purchase = await findPurchaseByHostingSubscriptionCode(subscriptionCode);
  if (!purchase) return { status: "error", reason: `no purchase for subscription ${subscriptionCode}` };

  await setPurchaseHosting(purchase.id, {
    hostingStatus: "past_due",
    hostingLastFailedAt: new Date().toISOString(),
  });
  await notifyHosting(
    `⚠️ Hosting payment failed for ${purchase.email} — grace period ${HOSTING_GRACE_DAYS}d before admin locks.`
  );
  return { status: "ok" };
}

// Called opportunistically from the site's own login route, not on a
// schedule -- there's no cron/queue in this project, so the simplest
// correct place to enforce the grace period is the one spot that actually
// needs the answer: "can this buyer still log into their live admin?"
// Returns true if the site was (just now) locked as a result.
export async function enforceHostingGraceForSite(siteId) {
  if (!siteId) return false;
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.siteId === siteId);
  if (!purchase || purchase.hostingStatus !== "past_due" || !purchase.hostingLastFailedAt) return false;

  const graceMs = HOSTING_GRACE_DAYS * 24 * 60 * 60 * 1000;
  const overdue = Date.now() - new Date(purchase.hostingLastFailedAt).getTime() > graceMs;
  if (!overdue) return false;

  await setSiteStatus(siteId, "locked").catch(() => {});
  return true;
}

// Gate for subscriber-only site features (e.g. per-site backups) that a
// template's own admin.js needs to check with nothing but a siteId + its
// own site password -- unlike enforceHostingGraceForSite, this is read-only
// and never locks anything, it just answers "is this site currently a paid
// hosting subscriber". Deliberately strict to "active" only: hostingPlan
// stays "monthly" forever once set (adminRemoveHosting/cancellation only
// flips hostingStatus), so checking hostingPlan alone would keep a
// cancelled subscriber's perk on. past_due is also excluded on purpose --
// they're still logged in (grace period hasn't locked them out yet), but a
// paying-perk like backups is a reasonable thing to hold back the moment a
// charge fails rather than only once the grace period fully expires.
export async function isSiteHostingActive(siteId) {
  if (!siteId) return false;
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.siteId === siteId);
  return Boolean(purchase && purchase.hostingPlan === "monthly" && purchase.hostingStatus === "active");
}

const ADMIN_HOSTING_STATUSES = ["active", "past_due", "canceled"];

// Manual override from the Sites tab -- for cases the automatic Paystack
// lifecycle doesn't cover: comping a site free, confirming a payment that
// came in outside Paystack (bank transfer, etc.), or cutting someone off
// immediately without waiting on a webhook. Same site-lock sync the real
// webhook handlers do, so the site's own state never drifts out of step
// with what the admin just set. Not idempotency-guarded like the webhook
// handlers -- an admin clicking the same button twice is just setting the
// same value twice, not a double-charge risk.
export async function adminSetHostingStatus(siteId, hostingStatus) {
  if (!ADMIN_HOSTING_STATUSES.includes(hostingStatus)) return null;
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.siteId === siteId);
  if (!purchase || purchase.hostingPlan !== "monthly") return null;

  const patch = { hostingStatus };
  if (hostingStatus === "active") {
    patch.hostingActivatedAt = purchase.hostingActivatedAt || new Date().toISOString();
    patch.hostingLastFailedAt = null;
  } else if (hostingStatus === "past_due") {
    patch.hostingLastFailedAt = new Date().toISOString();
  }
  await setPurchaseHosting(purchase.id, patch);

  // Keep the site's own lock state in sync, same as the automatic
  // handlers above. "past_due" deliberately does NOT lock immediately --
  // that's what the grace period is for. An admin who wants it locked
  // right now already has the Lock button in the Sites tab for that.
  if (hostingStatus === "active") {
    await setSiteStatus(siteId, "active").catch(() => {});
  } else if (hostingStatus === "canceled") {
    await setSiteStatus(siteId, "locked").catch(() => {});
  }

  await notifyHosting(`\uD83D\uDD27 Admin manually set hosting to "${hostingStatus}" for ${purchase.email}`);
  return { hostingStatus, purchaseId: purchase.id };
}

// Adds a buyer to hosting who never opted in at checkout (or opted in,
// never finished the Paystack step, and the admin is comping them
// instead of waiting on that). This is the one hosting action that isn't
// keyed by siteId, because a buyer with no hosting may not have a site
// yet at all under REQUIRE_HOSTING_FOR_SITE -- provisions one now if so,
// the same way handleHostingChargeSuccess does for a real payment. No
// Paystack subscription gets created here; this is purely a local,
// comped/manual grant. If real recurring billing is wanted for this
// buyer later, they (or the admin) still need the real Activate-hosting
// flow -- this just switches on access immediately.
export async function adminAddHosting(purchaseId) {
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.id === purchaseId);
  if (!purchase) return null;

  await setPurchaseHosting(purchaseId, {
    hostingPlan: "monthly",
    hostingStatus: "active",
    hostingActivatedAt: purchase.hostingActivatedAt || new Date().toISOString(),
    hostingLastFailedAt: null,
  });

  let siteId = purchase.siteId;
  if (!siteId) {
    try {
      const product = (await getProductsFull()).find((p) => p.id === purchase.productId);
      const entry = purchase.configId ? await getConfig(purchase.configId) : null;
      const templateKey = entry?.templateKey || product?.templateKey;
      const kind = contentKindFor(templateKey);
      const seedItems = await loadSeedItems(templateKey, kind);
      const created = await createSiteForPurchase({
        templateKey,
        config: entry?.config || {},
        productId: purchase.productId,
        purchaseToken: purchase.reference,
        seedItems,
      });
      siteId = created.siteId;
      await setPurchaseHosting(purchaseId, { siteId });
    } catch (err) {
      console.warn("[hosting] admin-add: failed to provision site for purchase", purchaseId, err);
      await notifyHosting(`⚠️ Admin tried to add hosting for ${purchase.email}, but site provisioning failed.`);
      return null;
    }
  } else {
    await setSiteStatus(siteId, "active").catch(() => {});
  }

  // The customer has no way of knowing this happened otherwise -- this was
  // the actual "nothing seemed to happen" gap. Deliberately links to their
  // download page rather than emailing the password directly (email isn't
  // an end-to-end secure channel); the download page shows the real
  // password over HTTPS, gated by their own unguessable token, same trust
  // model as every other password reveal in this app.
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "";
  if (origin) {
    const product = (await getProductsFull()).find((p) => p.id === purchase.productId);
    await sendHostingActivatedEmail({
      to: purchase.email,
      productTitle: product?.title || "your script",
      link: `${origin}/download/${purchase.token}`,
    }).catch(() => {});
  } else {
    console.warn("[hosting] NEXT_PUBLIC_SITE_URL is not set -- could not email the buyer a working link");
  }

  await notifyHosting(`\uD83D\uDD27 Admin manually added hosting for ${purchase.email}`);
  return { hostingStatus: "active", purchaseId, siteId };
}

// The inverse -- takes a buyer off hosting (whether they were a real
// paying subscriber or a comped one from adminAddHosting above). Locks
// their site the same way a genuine subscription cancellation does; the
// site record and its content aren't deleted, same as every other
// deactivation in this app.
export async function adminRemoveHosting(purchaseId) {
  const purchases = await getPurchases();
  const purchase = purchases.find((p) => p.id === purchaseId);
  if (!purchase || purchase.hostingPlan !== "monthly") return null;

  await setPurchaseHosting(purchaseId, { hostingStatus: "canceled" });
  if (purchase.siteId) await setSiteStatus(purchase.siteId, "locked").catch(() => {});

  await notifyHosting(`\uD83D\uDD27 Admin manually removed hosting for ${purchase.email}${purchase.siteId ? " -- site locked" : ""}`);
  return { hostingStatus: "canceled", purchaseId };
}
