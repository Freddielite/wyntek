import { promises as fs } from "fs";
import path from "path";
import { getPurchaseByToken, recordDownload, getProductsFull, FILES_DIR, setPurchaseSiteId } from "@/lib/products-shop";
import { getConfig, generateTemplateZip } from "@/lib/customizer";
import { createSiteForPurchase, issueNewSitePassword, contentKindFor } from "@/lib/sites";
import { loadSeedItems } from "@/lib/site-items";
import { REQUIRE_HOSTING_FOR_SITE } from "@/lib/hosting";

export async function GET(request, { params }) {
  const { token } = await params;
  const { purchase, error } = await getPurchaseByToken(token);
  if (error) {
    return new Response(error, { status: 403 });
  }
  const products = await getProductsFull();
  const product = products.find((p) => p.id === purchase.productId);
  if (!product || (!product.file && !purchase.configId)) {
    return new Response("This file is no longer available. Contact us for help.", { status: 404 });
  }
  try {
    let buffer;
    if (purchase.configId) {
      const entry = await getConfig(purchase.configId);
      const apiBase = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;

      // Self-heal: a purchase made before site auto-provisioning existed
      // (or one where creation silently failed at checkout time) has no
      // siteId. Rather than leaving it permanently disconnected from the
      // admin, create it now and attach it to the purchase for good --
      // unless REQUIRE_HOSTING_FOR_SITE is on and this buyer's hosting
      // isn't active, in which case a missing site is expected (that's
      // the whole point of the gate), not something to self-heal.
      let siteId = purchase.siteId;
      const hostingOk = !REQUIRE_HOSTING_FOR_SITE || purchase.hostingStatus === "active";
      if (!siteId && product.customizable && hostingOk) {
        const kind = contentKindFor(entry?.templateKey);
        const seedItems = await loadSeedItems(entry?.templateKey, kind);
        const created = await createSiteForPurchase({
          templateKey: entry?.templateKey,
          config: entry?.config || {},
          productId: product.id,
          purchaseToken: purchase.reference,
          seedItems,
        });
        siteId = created.siteId;
        await setPurchaseSiteId(purchase.id, siteId);
      }

      // Every actual download replaces the site's password outright --
      // see issueNewSitePassword: whatever was issued to an earlier
      // download stops working the moment this runs, so only the most
      // recently downloaded copy's password is valid.
      let password = "";
      if (siteId) password = await issueNewSitePassword(siteId);

      const storeUrl = process.env.NEXT_PUBLIC_STORE_URL || apiBase;
      buffer = await generateTemplateZip(entry || {}, token, { siteId, apiBase, password, storeUrl });
    } else {
      buffer = await fs.readFile(path.join(FILES_DIR, product.file));
    }
    await recordDownload(token);
    const safeName = product.title.replace(/[^a-zA-Z0-9-_ ]/g, "").replace(/\s+/g, "-").toLowerCase();
    return new Response(buffer, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${safeName}.zip"`,
      },
    });
  } catch {
    return new Response("File missing on the server. Contact us for help.", { status: 404 });
  }
}
