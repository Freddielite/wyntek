import { renewPurchase } from "@/lib/products-shop";
import { sendDownloadLinkEmail } from "@/lib/mail";
import { isAuthorized } from "@/lib/projects";

export async function POST(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const purchase = await renewPurchase(id);
  if (!purchase) {
    return Response.json({ error: "Purchase not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  let emailResult = null;

  if (body.sendEmail && purchase.email) {
    const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
    const link = `${origin}/download/${purchase.token}`;
    emailResult = await sendDownloadLinkEmail({
      to: purchase.email,
      productTitle: body.productTitle || "your script",
      link,
    });
    if (emailResult.sent) {
      console.log("[mail] Renewed download link emailed to", purchase.email);
    } else {
      console.warn("[mail] Renewed download link NOT emailed:", emailResult.reason);
    }
  }

  return Response.json({ purchase, emailResult });
}
