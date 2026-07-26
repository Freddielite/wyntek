// Turns an already-confirmed Paystack transaction into a local purchase:
// creates the buyer's live site (for customizable products), records the
// purchase, redeems the coupon if one was used, emails the download link,
// and pings Telegram.
//
// Two independent paths can reach this with the *same* reference:
//   1. checkout/verify -- the buyer's browser redirecting back after paying
//   2. the Paystack webhook -- a server-to-server call that doesn't depend
//      on the browser making it back at all
// Whichever gets here first does the work; the other just confirms the
// purchase already exists. See the in-process lock below for what keeps
// that from racing into two purchases when both arrive at nearly the same
// moment.

import { getProductsFull, addPurchase, findPurchaseByReference } from "@/lib/products-shop";
import { checkCoupon, redeemCoupon } from "@/lib/coupons";
import { getConfig } from "@/lib/customizer";
import { createSiteForPurchase, contentKindFor } from "@/lib/sites";
import { loadSeedItems } from "@/lib/site-items";
import { notifyNewSale } from "@/lib/notify";
import { sendDownloadLinkEmail } from "@/lib/mail";
import { REQUIRE_HOSTING_FOR_SITE } from "@/lib/hosting";

// Keyed by reference, so a redirect and a webhook landing back-to-back for
// the same payment serialize onto the same in-flight work instead of both
// reading "no purchase yet" and both creating one. Good enough for the
// single-server deployment this runs on today -- if this ever moves to
// multiple instances behind a load balancer, this needs to become a real
// lock (e.g. a DB unique constraint on `reference`), same caveat as the
// rate limiter in lib/rate-limit.js.
const inFlight = new Map();

export async function fulfillTransaction(tx, opts = {}) {
  const reference = tx?.reference;
  if (!reference) return { status: "error", reason: "missing_reference" };

  if (inFlight.has(reference)) return inFlight.get(reference);

  const promise = doFulfill(tx, opts).finally(() => inFlight.delete(reference));
  inFlight.set(reference, promise);
  return promise;
}

async function doFulfill(tx, { origin } = {}) {
  const reference = tx.reference;

  const existing = await findPurchaseByReference(reference);
  if (existing) return { status: "exists", purchase: existing };

  if (tx.status !== "success") {
    return { status: "error", reason: `transaction status is "${tx.status}", not success` };
  }

  const productId = tx.metadata?.productId;
  const products = await getProductsFull();
  const product = products.find((p) => p.id === productId);
  if (!product) {
    return { status: "error", reason: `unknown product "${productId}" for reference ${reference}` };
  }

  // Never trust the amount paid alone -- re-derive the expected price
  // server-side, accounting for a coupon if one was applied at checkout.
  const couponCode = tx.metadata?.couponCode || "";
  let expectedPrice = product.price;
  if (couponCode) {
    const couponResult = await checkCoupon(couponCode, product.price);
    if (couponResult.valid) expectedPrice = couponResult.discountedPrice;
  }
  if (tx.amount < expectedPrice * 100) {
    return { status: "error", reason: `amount mismatch for reference ${reference}` };
  }

  const configId = tx.metadata?.configId || "";
  const hostingPlan = tx.metadata?.hostingPlan === "monthly" ? "monthly" : "none";

  // Customizable products (real estate / e-commerce templates) get a real,
  // admin-manageable site the moment payment clears -- UNLESS
  // REQUIRE_HOSTING_FOR_SITE is on, in which case the live admin is a
  // hosting-subscriber perk, not a free add-on, and provisioning is
  // deferred until the hosting charge actually succeeds (see
  // lib/hosting.js's handleHostingChargeSuccess). A provisioning hiccup
  // shouldn't block a paid buyer from getting their download -- log it and
  // let the purchase go through; worst case they get the static zip
  // without a live admin yet.
  let siteId = "";
  if (product.customizable && !REQUIRE_HOSTING_FOR_SITE) {
    try {
      const savedConfig = configId ? await getConfig(configId) : null;
      const kind = contentKindFor(product.templateKey);
      const seedItems = await loadSeedItems(product.templateKey, kind);
      const { siteId: newSiteId } = await createSiteForPurchase({
        templateKey: product.templateKey,
        config: savedConfig?.config || {},
        productId: product.id,
        purchaseToken: reference,
        seedItems,
      });
      siteId = newSiteId;
    } catch (err) {
      console.warn("[sites] failed to auto-provision site for reference", reference, err);
    }
  }

  const purchase = await addPurchase({
    productId: product.id,
    email: tx.customer?.email || "",
    reference,
    amount: tx.amount / 100,
    configId,
    couponCode,
    siteId,
    hostingPlan,
  });
  if (couponCode) await redeemCoupon(couponCode);

  // Belt-and-suspenders: the buyer usually lands on the download page
  // directly via the browser redirect, but they get emailed the link too
  // now -- the only way to reach them at all if the webhook is what ends
  // up doing the fulfilling (browser closed, redirect never happened).
  const base = origin || process.env.NEXT_PUBLIC_SITE_URL || "";
  const link = base ? `${base}/download/${purchase.token}` : "";
  let emailResult = { sent: false, reason: "no site origin available to build the link" };
  if (link && purchase.email) {
    emailResult = await sendDownloadLinkEmail({ to: purchase.email, productTitle: product.title, link });
    if (!emailResult.sent) console.warn("[mail] download link email not sent:", emailResult.reason);
  }

  const notifyResult = await notifyNewSale({ productTitle: product.title, email: purchase.email, amount: purchase.amount });
  if (notifyResult.sent) {
    console.log("[telegram] Sale notification sent for", reference);
  } else {
    console.warn("[telegram] Sale notification NOT sent:", notifyResult.reason);
  }

  return { status: "created", purchase, link, emailResult };
}
