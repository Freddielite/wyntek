import { getLeads, addLead } from "@/lib/leads";
import { notifyNewLead } from "@/lib/notify";
import { isAuthorized } from "@/lib/projects";

// Admin only: list all leads
export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const leads = await getLeads();
  return Response.json({ leads });
}

// Public: submitted by the site's contact form
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  // Honeypot: real visitors never fill this hidden field
  if (body.company || body.hp_field) {
    return Response.json({ ok: true }, { status: 201 });
  }
  const result = await addLead(body);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  await notifyNewLead(result.lead);
  return Response.json({ ok: true }, { status: 201 });
}
