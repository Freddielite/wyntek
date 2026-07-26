import { updateInvoice, patchInvoice, deleteInvoice } from "@/lib/invoices";
import { isAuthorized } from "@/lib/projects";

export async function PUT(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body?.client || !body?.number || !Array.isArray(body.items) || body.items.length === 0) {
    return Response.json({ error: "Client, invoice number, and at least one item are required" }, { status: 400 });
  }
  const invoice = await updateInvoice(id, body);
  if (!invoice) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ invoice });
}

export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const invoice = await patchInvoice(id, body);
  if (!invoice) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ invoice });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteInvoice(id);
  if (!removed) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true });
}
