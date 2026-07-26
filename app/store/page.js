import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import WhatsAppFloat from "@/components/WhatsAppFloat";
import Reveal from "@/components/Reveal";
import ScriptCard from "@/components/ScriptCard";
import { getProductsPublic } from "@/lib/products-shop";

export const metadata = {
  title: "Store",
  description:
    "Ready-made website scripts and templates you can buy, download instantly, and deploy today.",
};

export default async function StorePage() {
  const products = (await getProductsPublic()).filter((p) => p.available && p.price > 0);

  return (
    <main className="bg-paper">
      <Nav />

      <section className="bg-aurora relative overflow-hidden border-b border-line py-20">
        <div className="blob blob--indigo animate-drift-a -right-20 top-10 h-72 w-72" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
          <Reveal>
            <div className="max-w-2xl">
              <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
                <span className="link-light" aria-hidden="true" />
                SCRIPTS &amp; TEMPLATES
              </div>
              <h1 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
                Ready-made scripts you can launch today.
              </h1>
              <p className="mt-4 text-muted-600">
                Buy, download instantly, and deploy. Every script comes with setup notes,
                and we&apos;re one WhatsApp message away if you get stuck.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="relative overflow-hidden py-20">
        <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
          {products.length === 0 ? (
            <p className="text-center text-muted-600">
              No scripts are available right now — check back soon.
            </p>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p, i) => (
                <Reveal key={p.id} delay={(i % 3) * 90} className="h-full">
                  <ScriptCard product={p} />
                </Reveal>
              ))}
            </div>
          )}

          <p className="mt-10 text-center text-xs text-muted-500">
            Already paid but didn&apos;t get your download?{" "}
            <a href="/report-issue" className="font-medium text-accent-600 underline underline-offset-2">
              Report it here
            </a>
            .
          </p>
        </div>
      </section>

      <Footer />
      <WhatsAppFloat />
    </main>
  );
}
