import { Quote } from "lucide-react";
import Reveal from "./Reveal";
import { getTestimonials } from "@/lib/testimonials";

export default async function Testimonials() {
  const items = await getTestimonials();
  if (items.length === 0) return null;

  return (
    <section id="testimonials" className="bg-aurora-soft border-b border-line py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <Reveal>
          <div className="mb-14 max-w-2xl">
            <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
              <span className="link-light" aria-hidden="true" />
              WHAT CLIENTS SAY
            </div>
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Trusted by the businesses we build for.
            </h2>
          </div>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((t, i) => (
            <Reveal key={t.id} delay={(i % 3) * 90} className="h-full">
              <figure className="glass flex h-full flex-col rounded-2xl p-7">
                <Quote size={22} className="mb-4 text-accent-500" aria-hidden="true" />
                <blockquote className="flex-1 text-[15px] leading-relaxed text-ink-900">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-line pt-4">
                  <div className="font-display font-bold text-ink-900">{t.name}</div>
                  {t.role && (
                    <div className="font-mono-label mt-0.5 text-[11px] tracking-wide text-muted-500">
                      {t.role}
                    </div>
                  )}
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
