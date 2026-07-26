import { getProductsFull } from "@/lib/products-shop";
import { getConfig } from "@/lib/customizer";
import { checkCoupon } from "@/lib/coupons";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function POST(request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    return Response.json(
      { error: "Payments are not set up yet. Please contact us on WhatsApp to buy this script." },
      { status: 503 }
    );
  }
  const body = await request.json().catch(() => null);
  const { productId, email, configId, couponCode, hostingPlan } = body || {};
  const safeHostingPlan = hostingPlan === "monthly" ? "monthly" : "none";
  if (!EMAIL_RE.test(email || "")) {
    return Response.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  const products = await getProductsFull();
  const product = products.find((p) => p.id === productId);
  const purchasable = product && product.price > 0 && (product.file || product.customizable);
  if (!purchasable) {
    return Response.json({ error: "This script is not available right now." }, { status: 404 });
  }
  const finalHostingPlan = product.customizable ? safeHostingPlan : "none";
  let safeConfigId = "";
  if (configId) {
    const entry = await getConfig(configId);
    if (entry) safeConfigId = entry.id;
  }

  // Coupon is re-validated here, server-side, against the product's real
  // price — the client never gets to say what the discounted amount is.
  let finalPrice = product.price;
  let appliedCoupon = "";
  if (couponCode) {
    const couponResult = await checkCoupon(couponCode, product.price);
    if (!couponResult.valid) {
      return Response.json({ error: couponResult.error }, { status: 400 });
    }
    finalPrice = couponResult.discountedPrice;
    appliedCoupon = couponResult.coupon.code;
  }

  const origin =
    process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

  try {
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email,
        amount: finalPrice * 100, // kobo
        currency: "NGN",
        callback_url: `${origin}/api/checkout/verify`,
        metadata: {
          productId: product.id,
          productTitle: product.title,
          configId: safeConfigId,
          couponCode: appliedCoupon,
          hostingPlan: finalHostingPlan,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.status || !data.data?.authorization_url) {
      console.warn("[paystack] initialize failed:", data.message || res.status);
      return Response.json({ error: "Could not start the payment. Please try again." }, { status: 502 });
    }
    return Response.json({ url: data.data.authorization_url });
  } catch (err) {
    console.warn("[paystack] initialize error:", err.name);
    return Response.json({ error: "Could not reach the payment provider. Please try again." }, { status: 502 });
  }
}
