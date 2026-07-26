import { updateDispute, deleteDispute } from "@/lib/disputes";
import { isAuthorized } from "@/lib/projects";

export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const dispute = await updateDispute(id, body);
  if (!dispute) {
    return Response.json({ error: "Dispute not found" }, { status: 404 });
  }
  return Response.json({ dispute });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteDispute(id);
  if (!removed) {
    return Response.json({ error: "Dispute not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
