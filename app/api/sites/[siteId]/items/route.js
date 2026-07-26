import { isSiteAuthorized, getSiteMeta, listSiteItems, addSiteItem } from "@/lib/sites";
import { sanitizeItemFor } from "@/lib/site-items";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

export async function GET(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const items = await listSiteItems(siteId);
  if (items === null) return corsJson({ error: "Site not found" }, { status: 404 });
  return corsJson({ items });
}

const MAX_ITEMS_PER_SITE = 500;

export async function POST(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const meta = await getSiteMeta(siteId);
  if (!meta) return corsJson({ error: "Site not found" }, { status: 404 });

  const existing = await listSiteItems(siteId);
  if ((existing?.length || 0) >= MAX_ITEMS_PER_SITE) {
    return corsJson({ error: `You've reached the ${MAX_ITEMS_PER_SITE}-item limit for this site.` }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return corsJson({ error: "Invalid request body" }, { status: 400 });
  }
  const item = await addSiteItem(siteId, body, (input) => sanitizeItemFor(meta.kind, input));
  return corsJson({ item }, { status: 201 });
}
