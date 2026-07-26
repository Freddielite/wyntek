import { getSitePublicByDomain } from "@/lib/sites";
import { corsJson, corsPreflight } from "@/lib/cors";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export function OPTIONS() {
  return corsPreflight();
}

// Called by every template's app.js (and admin.js) at boot, with the
// browser's own window.location.hostname -- this is the whole point of
// the domain-based model: a generic, identical site.js/app.js never needs
// to change when hosting is granted, revoked, or a site's domain changes.
// Same rate-limit shape as the siteId-keyed lookup this sits alongside.
export async function GET(request) {
  const ip = getClientIp(request);
  const status = rateLimit(`site-resolve:${ip}`, 120, 60 * 1000);
  if (status.limited) {
    return corsJson({ error: "Too many requests. Please try again shortly." }, { status: 429 });
  }

  const domain = new URL(request.url).searchParams.get("domain") || "";
  if (!domain) {
    return corsJson({ error: "Missing domain" }, { status: 400 });
  }

  const site = await getSitePublicByDomain(domain);
  if (site === "revoked") {
    return corsJson({ error: "This copy isn't licensed", revoked: true }, { status: 403 });
  }
  if (!site) return corsJson({ error: "No site registered for this domain" }, { status: 404 });

  return corsJson(site, {
    headers: { "Cache-Control": "public, max-age=15, stale-while-revalidate=60" },
  });
}
