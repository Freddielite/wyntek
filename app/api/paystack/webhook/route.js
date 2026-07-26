import crypto from "crypto";
import { fulfillTransaction } from "@/lib/fulfillment";
import {
  handleHostingChargeSuccess,
  handleSubscriptionCreate,
  handleSubscriptionDisable,
  handleInvoicePaymentFailed,
} from "@/lib/hosting";

// Paystack calls this directly, server-to-server, whenever a transaction
// completes -- independent of whether the buyer's browser ever makes it
// back to /api/checkout/verify. checkout/verify is still the fast path
// that gets a paying buyer straight to their download the instant they
// pay; this is the one that can't be skipped, since it doesn't depend on
// the buyer's tab staying open, their connection surviving the redirect,
// or anything else client-side.
//
// Setup: Paystack dashboard -> Settings -> API Keys & Webhooks -> paste
//   https://yourdomain.com/api/paystack/webhook
// as the webhook URL. Needs PAYSTACK_SECRET_KEY set (same key already used
// everywhere else) -- that's what both this endpoint and Paystack use to
// sign/verify the payload, so no separate secret to configure.

// Constant-time comparison so a byte-by-byte mismatch on the signature
// can't be timed. Mirrors safeEqual() in lib/projects.js.
function safeEqualHex(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.warn("[paystack webhook] PAYSTACK_SECRET_KEY not set; rejecting webhook");
    return new Response("Not configured", { status: 503 });
  }

  // Read the raw body -- the signature is computed over the exact bytes
  // Paystack sent, so this has to happen before any JSON parsing.
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature") || "";
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest("hex");

  if (!signature || !safeEqualHex(signature, expected)) {
    console.warn("[paystack webhook] invalid signature");
    return new Response("Invalid signature", { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  // Only a successful charge needs fulfilling. Every other event type
  // (refunds, transfers, etc.) is acknowledged and ignored except the
  // hosting-subscription lifecycle events below -- still 200 either way,
  // so Paystack doesn't keep retrying something we were never going to
  // act on.
  const eventType = event?.event;

  if (eventType === "subscription.create") {
    const result = await handleSubscriptionCreate(event.data || {}).catch((err) => ({
      status: "error",
      reason: err.message,
    }));
    if (result.status === "error") console.warn("[paystack webhook] subscription.create:", result.reason);
    return Response.json({ received: true });
  }
  if (eventType === "subscription.disable") {
    const result = await handleSubscriptionDisable(event.data || {}).catch((err) => ({
      status: "error",
      reason: err.message,
    }));
    if (result.status === "error") console.warn("[paystack webhook] subscription.disable:", result.reason);
    return Response.json({ received: true });
  }
  if (eventType === "invoice.payment_failed") {
    const result = await handleInvoicePaymentFailed(event.data || {}).catch((err) => ({
      status: "error",
      reason: err.message,
    }));
    if (result.status === "error") console.warn("[paystack webhook] invoice.payment_failed:", result.reason);
    return Response.json({ received: true });
  }

  if (eventType !== "charge.success") {
    return Response.json({ received: true });
  }

  const tx = event.data || {};

  // A hosting-subscription's own charge.success (tagged via metadata at
  // initialize time in lib/hosting.js) is NOT a product purchase -- route
  // it separately instead of letting fulfillTransaction below try to look
  // up a productId that was never set.
  if (tx.metadata?.purpose === "hosting-subscription") {
    const result = await handleHostingChargeSuccess(tx).catch((err) => ({ status: "error", reason: err.message }));
    if (result.status === "error") console.warn("[paystack webhook] hosting charge.success:", result.reason, tx.reference);
    return Response.json({ received: true });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  try {
    const result = await fulfillTransaction(tx, { origin });
    if (result.status === "error") {
      // Logged for visibility, but still 200: these (unknown product,
      // amount mismatch) are cases a retry won't fix, and a non-2xx here
      // just makes Paystack hammer the endpoint with repeat retries.
      console.warn("[paystack webhook] fulfillment error:", result.reason, "reference:", tx.reference);
    }
    return Response.json({ received: true });
  } catch (err) {
    console.error("[paystack webhook] unexpected error:", err);
    // A 500 here does make Paystack retry, which is what we want for a
    // genuine unexpected failure (e.g. disk full) rather than a
    // this-will-never-succeed case.
    return new Response("Internal error", { status: 500 });
  }
}
