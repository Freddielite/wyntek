import { getPurchases } from "@/lib/products-shop";
import { handleHostingChargeSuccess } from "@/lib/hosting";

export async function GET(request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") || url.searchParams.get("trxref");
  const origin = process.env.NEXT_PUBLIC_SITE_URL || url.origin;

  if (!secret || !reference) {
    return Response.redirect(`${origin}/?hosting=failed`, 302);
  }

  try {
    const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    const tx = data?.data;
    if (!data.status || tx?.status !== "success") {
      return Response.redirect(`${origin}/?hosting=failed`, 302);
    }

    // Same idempotent handler the webhook calls -- safe to run from both
    // paths, same reasoning as lib/fulfillment.js's dual-path design.
    const result = await handleHostingChargeSuccess(tx);
    const purchaseId = tx.metadata?.purchaseId;
    const purchases = await getPurchases();
    const purchase = purchases.find((p) => p.id === purchaseId);

    if (result.status === "error" || !purchase) {
      console.warn("[hosting verify] failed:", result.reason, "reference:", reference);
      return Response.redirect(`${origin}/?hosting=failed`, 302);
    }
    return Response.redirect(`${origin}/download/${purchase.token}?hosting=activated`, 302);
  } catch (err) {
    console.warn("[hosting verify] error:", err.name);
    return Response.redirect(`${origin}/?hosting=failed`, 302);
  }
}
