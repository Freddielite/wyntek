import { isSiteAuthorized } from "@/lib/sites";
import { isSiteHostingActive } from "@/lib/hosting";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

// Gated the same way as every other per-site admin route (this site's own
// password) -- not a public endpoint. Lets a template's admin.js decide
// whether to show subscriber-only UI (currently: the Backups section)
// without needing to know anything about purchases/Paystack itself.
export async function GET(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }
  return corsJson({ subscribed: await isSiteHostingActive(siteId) });
}
