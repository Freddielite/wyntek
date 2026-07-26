import { getPurchaseRawByToken, getProductsFull } from "@/lib/products-shop";
import { initializeHostingSubscription, getHostingPriceNgn } from "@/lib/hosting";

// Uses the same download token as auth -- no separate account system
// exists here, and getPurchaseRawByToken has no expiry/download-limit
// checks (unlike getPurchaseByToken), so activating hosting still works
// even after the 7-day download link itself would've expired. Activating
// hosting is a distinct action from downloading the file.
export async function POST(request) {
  const body = await request.json().catch(() => null);
  const token = body?.token;
  if (!token) {
    return Response.json({ error: "Missing token" }, { status: 400 });
  }

  const purchase = await getPurchaseRawByToken(token);
  if (!purchase) {
    return Response.json({ error: "Purchase not found" }, { status: 404 });
  }
  // Server-side enforcement, not just the UI hiding the option -- hosting
  // only ever applies to a customizable product (there's no site/admin
  // concept for a plain static script), regardless of what a direct API
  // call might try to claim.
  const product = (await getProductsFull()).find((p) => p.id === purchase.productId);
  if (!product?.customizable) {
    return Response.json({ error: "This product doesn't support hosting." }, { status: 400 });
  }
  // Not blocked on hostingPlan === "monthly" -- a customer who bought
  // without hosting can self-serve upgrade later too, same flow as
  // someone who chose it at checkout but hasn't finished activating.
  if (purchase.hostingStatus === "active") {
    return Response.json({ error: "Hosting is already active for this purchase." }, { status: 400 });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const result = await initializeHostingSubscription({ email: purchase.email, purchaseId: purchase.id, origin });
  if (result.error) {
    return Response.json({ error: result.error }, { status: 502 });
  }
  return Response.json({ url: result.url, price: await getHostingPriceNgn() });
}
