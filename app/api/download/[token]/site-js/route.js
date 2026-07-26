import { getPurchaseRawByToken } from "@/lib/products-shop";
import { siteJs } from "@/lib/customizer";
import { issueNewSitePassword } from "@/lib/sites";

// Re-downloading the whole zip to pick up a new siteId (e.g. right after
// hosting gets added) is a bad experience for anyone who's already
// deployed and customized their site by hand -- a fresh zip would risk
// overwriting real changes they've made since. The only thing that
// actually needs to change is this one small file. Uses the raw lookup
// (no expiry/download-limit checks), same reasoning as
// /api/hosting/subscribe: reconnecting is a distinct action from the
// original download, and shouldn't be blocked by that link's own limits.
export async function GET(request, { params }) {
  const { token } = await params;
  const purchase = await getPurchaseRawByToken(token);
  if (!purchase) {
    return new Response("Link not found. Contact us for help.", { status: 404 });
  }
  if (!purchase.siteId) {
    return new Response(
      "No live site is connected to this purchase yet. If you were just added to hosting, try again in a moment, or contact us.",
      { status: 400 }
    );
  }

  // Same as a full download: this rotates the password, so whichever
  // connection file (this one, or a fresh full zip) the buyer grabs most
  // recently is the only one whose password still works.
  const password = await issueNewSitePassword(purchase.siteId);
  const apiBase = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || apiBase;

  const content = siteJs(purchase.siteId, apiBase, storeUrl);
  return new Response(content, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Content-Disposition": 'attachment; filename="site.js"',
      // Never let this specific download itself be served stale -- doesn't
      // control caching of the FILE once it's sitting on the buyer's own
      // static host (that's down to their host/browser), but at least this
      // one fetch always gets the real, current siteId.
      "Cache-Control": "no-store",
    },
  });
}
