import { getInvoices, addInvoice } from "@/lib/invoices";
import { isAuthorized } from "@/lib/projects";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  return Response.json({ invoices: await getInvoices() });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body?.client || !body?.number || !Array.isArray(body.items) || body.items.length === 0) {
    return Response.json({ error: "Client, invoice number, and at least one item are required" }, { status: 400 });
  }
  const invoice = await addInvoice(body);
  return Response.json({ invoice }, { status: 201 });
}
