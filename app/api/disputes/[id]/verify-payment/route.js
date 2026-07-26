import { getDisputeById } from "@/lib/disputes";
import { findPurchaseByReference } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";

export async function POST(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const dispute = await getDisputeById(id);
  if (!dispute) {
    return Response.json({ error: "Dispute not found" }, { status: 404 });
  }
  if (!dispute.reference) {
    return Response.json({ error: "This dispute has no Paystack reference to check." }, { status: 400 });
  }

  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    return Response.json({ error: "PAYSTACK_SECRET_KEY is not set — can't check Paystack's records." }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(dispute.reference)}`,
      { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15000) }
    );
    const data = await res.json().catch(() => ({}));
    if (!data.status) {
      return Response.json({ found: false, reason: data.message || "Paystack has no record of that reference." });
    }
    const tx = data.data;
    const existing = await findPurchaseByReference(dispute.reference);
    return Response.json({
      found: true,
      status: tx.status, // "success" | "failed" | "abandoned" | ...
      amount: tx.amount / 100,
      currency: tx.currency,
      email: tx.customer?.email || "",
      paidAt: tx.paid_at,
      productId: tx.metadata?.productId || null,
      alreadyRecorded: !!existing,
    });
  } catch (err) {
    return Response.json({ found: false, reason: `Could not reach Paystack (${err.name}).` }, { status: 502 });
  }
}
