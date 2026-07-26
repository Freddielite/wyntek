import { isSiteAuthorized, getSitePublic, updateSiteConfig } from "@/lib/sites";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

export async function GET(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const site = await getSitePublic(siteId);
  if (!site) return corsJson({ error: "Site not found" }, { status: 404 });
  return corsJson({ config: site.config });
}

export async function PUT(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return corsJson({ error: "Invalid request body" }, { status: 400 });
  }
  const config = await updateSiteConfig(siteId, body);
  if (!config) return corsJson({ error: "Site not found" }, { status: 404 });
  return corsJson({ config });
}
