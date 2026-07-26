import { getDisputeById, addDisputeMessage } from "@/lib/disputes";
import { isAuthorized } from "@/lib/projects";
import { notifyDisputeReply } from "@/lib/notify";
import { sendDisputeReplyEmail } from "@/lib/mail";

// Two callers hit this same route:
//   - the buyer, from their download page, with { token, text } -- token
//     must match the dispute's own token, same trust boundary as the
//     download page itself
//   - you, from the admin dashboard, authenticated via the normal
//     x-admin-password header
// Whichever it is decides who the message is attributed to and who gets
// notified about it.
export async function POST(request, { params }) {
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body.text !== "string") {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const dispute = await getDisputeById(id);
  if (!dispute) {
    return Response.json({ error: "Dispute not found" }, { status: 404 });
  }

  const admin = isAuthorized(request);
  let from;
  if (admin) {
    from = "admin";
  } else {
    if (!dispute.token || !body.token || body.token !== dispute.token) {
      return Response.json({ error: "Not authorized to reply to this dispute." }, { status: 401 });
    }
    from = "buyer";
  }

  const result = await addDisputeMessage(id, { from, text: body.text });
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  if (from === "buyer") {
    const notifyResult = await notifyDisputeReply(result.dispute, result.message.text);
    if (!notifyResult.sent) {
      console.warn("[telegram] Dispute reply notification NOT sent:", notifyResult.reason);
    }
  } else if (result.dispute.email) {
    const origin = new URL(request.url).origin;
    const link = result.dispute.token ? `${origin}/download/${result.dispute.token}` : null;
    const mailResult = await sendDisputeReplyEmail({
      to: result.dispute.email,
      productTitle: result.dispute.productTitle,
      text: result.message.text,
      link,
    });
    if (!mailResult.sent) {
      console.warn("[mail] Dispute reply email NOT sent:", mailResult.reason);
    }
  }

  return Response.json({ dispute: result.dispute, message: result.message }, { status: 201 });
}
