import { listAllSites } from "@/lib/sites";
import { getPurchases, getProductsFull } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

// Admin-only: every provisioned site (data/sites/*.json), joined with the
// purchase it belongs to (for the buyer's email) and the product (for its
// title). Sites are rare enough per-buyer that joining in memory here is
// fine -- same trade-off already made inside lib/sites.js itself.
//
// Pagination + search both happen after the join, over the in-memory list.
// This still means listAllSites() reads every file in data/sites/ on every
// call -- the doc this was scoped from explicitly flagged that as fine to
// punt on until the file count is actually large enough to be slow, and
// nothing here changes that trade-off. What pagination *does* fix is the
// response payload and the admin UI: instead of shipping and rendering
// every site row on every load, only one page's worth goes over the wire.
export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(searchParams.get("pageSize"), 10) || DEFAULT_PAGE_SIZE)
  );
  const q = (searchParams.get("q") || "").trim().toLowerCase();

  const [sites, purchases, products] = await Promise.all([
    listAllSites(),
    getPurchases(),
    getProductsFull(),
  ]);

  const purchaseBySiteId = new Map();
  for (const p of purchases) {
    if (p.siteId) purchaseBySiteId.set(p.siteId, p);
  }
  const productById = new Map(products.map((p) => [p.id, p]));

  const rows = sites.map((site) => {
    const purchase = purchaseBySiteId.get(site.id) || null;
    const product = purchase ? productById.get(purchase.productId) : null;
    return {
      ...site,
      buyerEmail: purchase?.email || null,
      purchaseId: purchase?.id || null,
      purchaseDownloadToken: purchase?.token || null,
      productTitle: product?.title || null,
      hostingPlan: purchase?.hostingPlan || "none",
      hostingStatus: purchase?.hostingStatus || "none",
      hostingSubscriptionCode: purchase?.hostingSubscriptionCode || "",
      hostingActivatedAt: purchase?.hostingActivatedAt || null,
      hostingLastFailedAt: purchase?.hostingLastFailedAt || null,
    };
  });

  // Account-wide, not per-page -- an admin needs "how many subscribers do
  // I actually have" to be correct regardless of which page or search
  // they're looking at. Computed from purchases directly (not from
  // `sites`) so a hosting purchase that hasn't provisioned a site yet
  // still counts -- relevant if REQUIRE_HOSTING_FOR_SITE is ever turned
  // on, where a "pending" hosting purchase has no site at all yet.
  const hostingPurchases = purchases.filter((p) => p.hostingPlan === "monthly");
  const hostingStats = {
    active: hostingPurchases.filter((p) => p.hostingStatus === "active").length,
    pastDue: hostingPurchases.filter((p) => p.hostingStatus === "past_due").length,
    canceled: hostingPurchases.filter((p) => p.hostingStatus === "canceled").length,
    pending: hostingPurchases.filter((p) => p.hostingStatus === "pending").length,
    total: hostingPurchases.length,
  };

  const filtered = q
    ? rows.filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          (r.buyerEmail || "").toLowerCase().includes(q) ||
          (r.productTitle || "").toLowerCase().includes(q) ||
          (r.templateKey || "").toLowerCase().includes(q)
      )
    : rows;

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);

  return Response.json({
    sites: pageRows,
    page: safePage,
    pageSize,
    total,
    totalPages,
    hostingStats,
  });
}
