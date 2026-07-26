import { isSiteAuthorized, getSiteMeta, updateSiteItem, deleteSiteItem } from "@/lib/sites";
import { sanitizeItemFor } from "@/lib/site-items";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

export async function PUT(request, { params }) {
  const { siteId, itemId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const meta = await getSiteMeta(siteId);
  if (!meta) return corsJson({ error: "Site not found" }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return corsJson({ error: "Invalid request body" }, { status: 400 });
  }
  const item = await updateSiteItem(siteId, itemId, body, (input) => sanitizeItemFor(meta.kind, input));
  if (!item) return corsJson({ error: "Item not found" }, { status: 404 });
  return corsJson({ item });
}

export async function DELETE(request, { params }) {
  const { siteId, itemId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  const ok = await deleteSiteItem(siteId, itemId);
  if (!ok) return corsJson({ error: "Item not found" }, { status: 404 });
  return corsJson({ ok: true });
}
