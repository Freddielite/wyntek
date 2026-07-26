import { getPurchaseRawByToken } from "@/lib/products-shop";
import { setSiteDomain } from "@/lib/sites";

// Same trust boundary as /api/hosting/subscribe and /api/download/[token]/
// site-js: the download token itself is the proof of ownership here, not
// a separate login. Uses the raw lookup (no expiry/download-limit check)
// since registering a domain is a distinct action from downloading the
// file and shouldn't be blocked by that link's own limits.
export async function POST(request, { params }) {
  const { token } = await params;
  const purchase = await getPurchaseRawByToken(token);
  if (!purchase) {
    return Response.json({ error: "Link not found. Contact us for help." }, { status: 404 });
  }
  if (!purchase.siteId) {
    return Response.json(
      { error: "No live site is connected to this purchase yet. Contact us if you'd like it upgraded." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => null);
  const domain = body?.domain;
  if (!domain || typeof domain !== "string") {
    return Response.json({ error: "Enter your site's domain." }, { status: 400 });
  }

  const normalized = await setSiteDomain(purchase.siteId, domain);
  if (!normalized) {
    return Response.json({ error: "That doesn't look like a valid domain." }, { status: 400 });
  }
  if (typeof normalized === "object" && normalized.error === "taken") {
    return Response.json(
      { error: "That domain is already connected to a different site. Contact us if that's unexpected." },
      { status: 409 }
    );
  }
  return Response.json({ domain: normalized });
}
