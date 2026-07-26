import { updateLead, deleteLead } from "@/lib/leads";
import { isAuthorized } from "@/lib/projects";

export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const lead = await updateLead(id, body);
  if (!lead) {
    return Response.json({ error: "Lead not found" }, { status: 404 });
  }
  return Response.json({ lead });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteLead(id);
  if (!removed) {
    return Response.json({ error: "Lead not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
