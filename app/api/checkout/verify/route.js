import { findPurchaseByReference } from "@/lib/products-shop";
import { fulfillTransaction } from "@/lib/fulfillment";

export async function GET(request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") || url.searchParams.get("trxref");
  const origin = process.env.NEXT_PUBLIC_SITE_URL || url.origin;

  if (!secret || !reference) {
    return Response.redirect(`${origin}/?payment=failed`, 302);
  }

  // If Paystack redirects twice -- or the webhook already fulfilled this
  // reference first -- reuse the existing purchase instead of re-verifying.
  const existing = await findPurchaseByReference(reference);
  if (existing) {
    return Response.redirect(`${origin}/download/${existing.token}`, 302);
  }

  try {
    // This call is what actually confirms the payment succeeded -- the
    // `reference` here comes from the buyer's own browser, so it's never
    // trusted on its own, only what Paystack's API says about it.
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        headers: { Authorization: `Bearer ${secret}` },
        signal: AbortSignal.timeout(15000),
      }
    );
    const data = await res.json().catch(() => ({}));
    const tx = data?.data;
    if (!data.status || tx?.status !== "success") {
      return Response.redirect(`${origin}/?payment=failed`, 302);
    }

    // Shared with the Paystack webhook (app/api/paystack/webhook) -- keeps
    // both paths behaving identically and, via its in-process lock,
    // guarantees a sale is recorded exactly once even if the webhook for
    // this same reference lands at nearly the same moment.
    const result = await fulfillTransaction(tx, { origin });
    if (result.status === "error") {
      console.warn("[paystack] verify fulfillment error:", result.reason);
      return Response.redirect(`${origin}/?payment=failed`, 302);
    }
    return Response.redirect(`${origin}/download/${result.purchase.token}`, 302);
  } catch (err) {
    console.warn("[paystack] verify error:", err.name);
    return Response.redirect(`${origin}/?payment=failed`, 302);
  }
}
