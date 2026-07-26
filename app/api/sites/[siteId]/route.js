import { getSitePublic, setSiteStatus, issueNewSitePassword } from "@/lib/sites";
import { adminSetHostingStatus } from "@/lib/hosting";
import { isAuthorized } from "@/lib/projects";
import { corsJson, corsPreflight } from "@/lib/cors";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export function OPTIONS() {
  return corsPreflight();
}

export async function GET(request, { params }) {
  const { siteId } = await params;

  // Generous but bounded -- this is fetched once per visitor page load
  // (not per admin edit), so real traffic can be bursty around a marketing
  // push; still cap it so it can't be turned into a way to hammer disk I/O.
  const ip = getClientIp(request);
  const status = rateLimit(`site-public:${ip}`, 120, 60 * 1000);
  if (status.limited) {
    return corsJson({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const site = await getSitePublic(siteId);
  if (!site) return corsJson({ error: "Site not found" }, { status: 404 });

  return corsJson(site, {
    headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=60" },
  });
}

// Admin-only (internal admin password, not the site's own password). Used
// by the Sites tab to lock/revoke/reactivate a site or reset its password.
export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { siteId } = await params;
  const body = await request.json().catch(() => null);

  if (body?.action === "resetPassword") {
    const password = await issueNewSitePassword(siteId);
    if (!password) return Response.json({ error: "Site not found" }, { status: 404 });
    return Response.json({ password });
  }

  if (body?.action === "setStatus") {
    const status = await setSiteStatus(siteId, body?.status);
    if (!status) return Response.json({ error: "Site not found, or invalid status" }, { status: 400 });
    return Response.json({ status });
  }

  if (body?.action === "hostingOverride") {
    const result = await adminSetHostingStatus(siteId, body?.hostingStatus);
    if (!result) {
      return Response.json(
        { error: "Site not found, has no monthly-hosting purchase, or invalid status" },
        { status: 400 }
      );
    }
    return Response.json(result);
  }

  return Response.json({ error: "Unknown action" }, { status: 400 });
}
