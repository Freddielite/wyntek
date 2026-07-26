import { refundTransaction } from "@/lib/paystack";
import { markPurchaseRefunded } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  // Refunds move real money and can't be undone -- cap how many an admin
  // session can fire off in a burst (fat-fingered clicks, a compromised
  // password) separately from the general admin auth gate.
  const ip = getClientIp(request);
  const { limited } = rateLimit(`paystack-refund:${ip}`, 15, 60 * 1000);
  if (limited) {
    return Response.json({ error: "Too many refund requests. Slow down a little." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const reference = String(body?.reference || "").trim();
  if (!reference) {
    return Response.json({ error: "Missing transaction reference." }, { status: 400 });
  }
  const amount = body?.amount ? Number(body.amount) : undefined;
  if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) {
    return Response.json({ error: "Invalid refund amount." }, { status: 400 });
  }

  try {
    const result = await refundTransaction({ reference, amount, note: body?.note });
    const purchase = await markPurchaseRefunded(reference, { amount: result.amount });
    return Response.json({ refund: result, purchase });
  } catch (err) {
    if (err.code === "NO_SECRET") {
      return Response.json({ error: "PAYSTACK_SECRET_KEY is not set." }, { status: 400 });
    }
    console.warn("[paystack] refund failed:", err.message);
    return Response.json({ error: err.message || "Refund failed." }, { status: 502 });
  }
}
