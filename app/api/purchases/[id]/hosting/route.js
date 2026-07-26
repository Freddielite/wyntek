import { adminAddHosting, adminRemoveHosting } from "@/lib/hosting";
import { isAuthorized } from "@/lib/projects";

// Admin-only. Separate from the siteId-keyed /api/sites/[siteId] hosting
// override -- this one is keyed by purchase, because "add hosting for a
// buyer who never opted in" may have no siteId to key off yet (see
// adminAddHosting, which provisions the site itself if needed).
export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);

  if (body?.action === "add") {
    const result = await adminAddHosting(id);
    if (!result) return Response.json({ error: "Purchase not found, or provisioning failed" }, { status: 400 });
    return Response.json(result);
  }

  if (body?.action === "remove") {
    const result = await adminRemoveHosting(id);
    if (!result) {
      return Response.json({ error: "Purchase not found, or not on hosting" }, { status: 400 });
    }
    return Response.json(result);
  }

  return Response.json({ error: "Unknown action" }, { status: 400 });
}
