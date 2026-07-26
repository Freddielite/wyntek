import Image from "next/image";
import { Download, ShieldCheck, MessageCircle, LayoutDashboard } from "lucide-react";
import { getPurchaseByToken, getProductsFull, getPurchaseRawByToken } from "@/lib/products-shop";
import { getSiteAdminInfo } from "@/lib/sites";
import { getSite } from "@/lib/site";
import { getHostingPriceNgn } from "@/lib/hosting";
import DisputeForm from "./DisputeForm";
import HostingActivation from "./HostingActivation";
import DomainConnect from "./DomainConnect";

export const metadata = { title: "Your download" };

export default async function DownloadPage({ params }) {
  const { token } = await params;
  const { purchase, error } = await getPurchaseByToken(token);
  const site = await getSite();
  const hostingPriceNgn = await getHostingPriceNgn();

  let product = null;
  let siteAdmin = null;
  if (purchase) {
    const products = await getProductsFull();
    product = products.find((p) => p.id === purchase.productId) || null;
    // A siteId existing isn't enough on its own -- if this purchase chose
    // hosting and it isn't active yet (pending / past_due / canceled),
    // the site is either not provisioned yet or is soft-locked and that
    // password wouldn't authenticate anyway. Only a purchase that never
    // required hosting in the first place (bought before this policy, or
    // REQUIRE_HOSTING_FOR_SITE is off) skips this check.
    const hostingGatesAccess = purchase.hostingPlan === "monthly";
    const hostingIsActive = purchase.hostingStatus === "active";
    if (purchase.siteId && (!hostingGatesAccess || hostingIsActive)) {
      siteAdmin = await getSiteAdminInfo(purchase.siteId);
    }
  }

  // Even if the download link itself has expired or hit its limit, the
  // purchase may still be real — let them file a dispute either way.
  const rawPurchase = purchase || (await getPurchaseRawByToken(token));

  return (
    <main className="bg-aurora flex min-h-screen items-center justify-center px-6 py-16">
      <div className="glass w-full max-w-md rounded-2xl p-8 text-center">
        {error || !product ? (
          <>
            <h1 className="font-display text-2xl font-bold text-ink-900">Link not available</h1>
            <p className="mt-3 text-sm text-muted-600">
              {error || "This product is no longer available."} If you paid for a script and
              can&apos;t access it, message us and we&apos;ll sort it out.
            </p>
            <a
              href={`https://wa.me/${site.whatsapp}`}
              className="btn-gradient mt-6 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
            >
              <MessageCircle size={16} /> Contact us on WhatsApp
            </a>
            {rawPurchase && <DisputeForm token={token} />}
          </>
        ) : (
          <>
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-link-green text-white">
              <ShieldCheck size={26} />
            </div>
            <div className="font-mono-label text-[11px] tracking-[0.2em] text-accent-600">
              PAYMENT CONFIRMED
            </div>
            <h1 className="font-display mt-2 text-2xl font-bold text-ink-900">{product.title}</h1>
            <p className="mt-2 text-sm text-muted-600">
              Thanks for your purchase! Your download is ready. This link works for
              7 days and up to 5 downloads, so save the file somewhere safe.
            </p>
            {product.image && (
              <div className="relative mt-5 h-40 overflow-hidden rounded-xl border border-line">
                <Image src={product.image} alt="" fill sizes="400px" className="object-cover" />
              </div>
            )}
            <a
              href={`/api/download/${token}`}
              className="btn-gradient mt-6 inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-sm font-semibold text-white"
            >
              <Download size={16} /> Download script
            </a>
            <HostingActivation
              token={token}
              customizable={Boolean(product.customizable)}
              hostingPlan={purchase.hostingPlan}
              hostingStatus={purchase.hostingStatus}
              priceNgn={hostingPriceNgn}
            />
            {siteAdmin && (
              <div className="mt-6 rounded-xl border border-line bg-white/70 p-4 text-left">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                  <LayoutDashboard size={16} className="text-accent-600" />
                  Manage your site
                </div>
                <p className="mt-1.5 text-xs text-muted-600">
                  Add listings, edit photos, and change your settings any time — no code, no file
                  editing. Once your site is live, open <code className="font-mono-label">/admin</code> on
                  your domain and log in with this password:
                </p>
                <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-line-strong bg-white px-3 py-2.5">
                  <span className="font-mono-label text-sm tracking-wide text-ink-900">{siteAdmin.password}</span>
                </div>
                <p className="mt-2 text-[11px] text-muted-500">
                  This is the current password for your most recent download. Downloading again later
                  will issue a new one and this one will stop working — always use the password shown
                  here, not one from an older copy.
                </p>
                <div className="mt-3 border-t border-line pt-3">
                  <p className="text-[11px] text-muted-600">
                    <strong>Already deployed your site?</strong> You don&apos;t need to redownload and
                    redeploy everything (that would overwrite any changes you&apos;ve made). Just replace
                    one small file:
                  </p>
                  <a
                    href={`/api/download/${token}/site-js`}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-white px-3 py-1.5 text-[11px] font-semibold text-ink-900 transition hover:border-accent-500"
                  >
                    <Download size={12} /> Download site.js only
                  </a>
                  <p className="mt-1.5 text-[11px] text-muted-500">
                    Replace <code className="font-mono-label">site.js</code> in your existing deployment
                    with this file — nothing else needs to change.
                  </p>
                  <DomainConnect token={token} currentDomain={siteAdmin.customDomain} />
                </div>
              </div>
            )}
            <p className="font-mono-label mt-5 text-[10px] text-muted-500">
              NEED HELP SETTING IT UP? MESSAGE US ON WHATSAPP.
            </p>
            <DisputeForm token={token} />
          </>
        )}
      </div>
    </main>
  );
}
