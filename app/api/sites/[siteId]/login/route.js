import { isSiteAuthorized, siteExists, getSiteStatus, recordSiteLogin } from "@/lib/sites";
import { enforceHostingGraceForSite } from "@/lib/hosting";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

export async function POST(request, { params }) {
  const { siteId } = await params;
  if (!(await siteExists(siteId))) {
    return corsJson({ ok: false, error: "Site not found" }, { status: 404 });
  }
  // Lazy enforcement of the hosting grace period -- there's no cron/queue
  // in this project, so the one place that actually needs the answer
  // ("can this buyer still log in?") is where it gets checked. No-op
  // unless REQUIRE_HOSTING_FOR_SITE is on and this site's hosting has
  // actually lapsed past HOSTING_GRACE_DAYS -- see lib/hosting.js.
  await enforceHostingGraceForSite(siteId).catch(() => {});
  // Checked before the password itself so a legitimate buyer sees a real
  // reason instead of thinking they mistyped their password.
  const status = await getSiteStatus(siteId);
  if (status === "locked" || status === "revoked") {
    return corsJson(
      { ok: false, error: "Admin access for this site is currently locked. Contact Wyntek to reactivate." },
      { status: 403 }
    );
  }
  const ok = await isSiteAuthorized(request, siteId);
  if (!ok) {
    return corsJson({ ok: false, error: "Wrong password" }, { status: 401 });
  }
  await recordSiteLogin(siteId);
  return corsJson({ ok: true });
}
