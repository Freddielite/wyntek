import { getDisputeById, updateDispute } from "@/lib/disputes";
import { getProductsFull, addPurchase, findPurchaseByReference } from "@/lib/products-shop";
import { sendDownloadLinkEmail } from "@/lib/mail";
import { notifyNewSale } from "@/lib/notify";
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
    return Response.json({ error: "This dispute has no Paystack reference." }, { status: 400 });
  }

  const existing = await findPurchaseByReference(dispute.reference);
  if (existing) {
    return Response.json({ error: "A purchase already exists for this reference." }, { status: 400 });
  }

  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    return Response.json({ error: "PAYSTACK_SECRET_KEY is not set." }, { status: 400 });
  }

  // Always re-verify against Paystack server-side — never trust the client
  // (or the buyer's claim) that this was actually a successful payment.
  let tx;
  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(dispute.reference)}`,
      { headers: { Authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(15000) }
    );
    const data = await res.json().catch(() => ({}));
    tx = data?.data;
    if (!data.status || tx?.status !== "success") {
      return Response.json({ error: "Paystack doesn't show this as a successful payment." }, { status: 400 });
    }
  } catch (err) {
    return Response.json({ error: `Could not reach Paystack (${err.name}).` }, { status: 502 });
  }

  const body = await request.json().catch(() => ({}));
  const products = await getProductsFull();
  const productId = tx.metadata?.productId || body.productId;
  const product = products.find((p) => p.id === productId);
  if (!product) {
    return Response.json(
      { error: "Which script was this payment for?", needsProduct: true, products: products.map((p) => ({ id: p.id, title: p.title })) },
      { status: 409 }
    );
  }

  const purchase = await addPurchase({
    productId: product.id,
    email: tx.customer?.email || dispute.email,
    reference: dispute.reference,
    amount: tx.amount / 100,
    configId: tx.metadata?.configId || "",
  });

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const link = `${origin}/download/${purchase.token}`;
  const emailResult = await sendDownloadLinkEmail({
    to: purchase.email,
    productTitle: product.title,
    link,
  });

  await notifyNewSale({ productTitle: product.title, email: purchase.email, amount: purchase.amount });

  await updateDispute(id, {
    status: "resolved",
    resolutionNote: `Recovered from Paystack ref ${dispute.reference}. Purchase created; link ${
      emailResult.sent ? "emailed automatically" : "generated (email not sent)"
    }.`,
  });

  return Response.json({ purchase, emailResult, link });
}
