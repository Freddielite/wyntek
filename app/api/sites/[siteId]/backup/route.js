import { isSiteAuthorized, buildSiteBackup } from "@/lib/sites";
import { isSiteHostingActive } from "@/lib/hosting";
import { corsJson, corsPreflight, withCors } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

// Hosting-subscriber perk: a zip of just this one site's own data (its
// config/items record) and its own uploaded photos -- not the whole
// data/ folder (that's app/api/backup/route.js, gated by the internal
// admin password instead). Two checks, in order: is this the site's own
// owner (their password), then is hosting actually active for this site.
// A correct password on a non-subscriber site still gets a 403, not a
// zip -- backups are pitched as part of the paid hosting plan, not a
// general per-site admin feature.
export async function GET(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  if (!(await isSiteHostingActive(siteId))) {
    return corsJson(
      { error: "Backups are included with hosting. Contact Wyntek to add hosting to this site." },
      { status: 403 }
    );
  }

  const buffer = await buildSiteBackup(siteId);
  if (!buffer) return corsJson({ error: "Site not found" }, { status: 404 });

  const stamp = new Date().toISOString().slice(0, 10);
  return withCors(
    new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="site-backup-${siteId}-${stamp}.zip"`,
      },
    })
  );
}
