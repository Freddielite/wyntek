import { getDisputes, addDispute } from "@/lib/disputes";
import { notifyNewDispute } from "@/lib/notify";
import { isAuthorized } from "@/lib/projects";

// Admin only: list all disputes
export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const disputes = await getDisputes();
  return Response.json({ disputes });
}

// Public: filed by a buyer from their download page
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const result = await addDispute(body);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }

  // Awaited + logged (not fire-and-forget) so delivery is reliable and visible.
  const notifyResult = await notifyNewDispute(result.dispute);
  if (notifyResult.sent) {
    console.log("[telegram] Dispute notification sent for", result.dispute.id);
  } else {
    console.warn("[telegram] Dispute notification NOT sent:", notifyResult.reason);
  }

  return Response.json({ ok: true, dispute: result.dispute }, { status: 201 });
}
