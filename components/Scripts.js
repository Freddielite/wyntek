import Reveal from "./Reveal";
import ScriptCard from "./ScriptCard";
import { ArrowRight } from "lucide-react";
import { getProductsPublic } from "@/lib/products-shop";

export default async function Scripts() {
  const products = (await getProductsPublic()).filter((p) => p.available && p.price > 0);
  if (products.length === 0) return null;
  const preview = products.slice(0, 3);

  return (
    <section id="scripts" className="bg-aurora relative overflow-hidden border-b border-line py-24">
      <div className="blob blob--indigo animate-drift-a -right-20 top-10 h-72 w-72" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <Reveal>
          <div className="mb-14 max-w-2xl">
            <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
              <span className="link-light" aria-hidden="true" />
              SCRIPTS &amp; TEMPLATES
            </div>
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Ready-made scripts you can launch today.
            </h2>
            <p className="mt-4 text-muted-600">
              Buy, download instantly, and deploy. Every script comes with setup notes,
              and we&apos;re one WhatsApp message away if you get stuck.
            </p>
          </div>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {preview.map((p, i) => (
            <Reveal key={p.id} delay={(i % 3) * 90} className="h-full">
              <ScriptCard product={p} compact />
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <div className="mt-10 flex justify-center">
            <a
              href="/store"
              className="btn-gradient inline-flex items-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold text-white"
            >
              <span className="link-light link-light--blink" aria-hidden="true" />
              View all scripts
              <ArrowRight size={15} />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
