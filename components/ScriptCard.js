import Image from "next/image";
import BuyButton from "./BuyButton";
import { Sparkles } from "lucide-react";

export default function ScriptCard({ product: p, compact = false }) {
  return (
    <div className="glass flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-28px_rgba(79,82,224,0.45)]">
      <div className={`bg-ink-gradient bg-dots-dark relative ${compact ? "h-40" : "h-64"}`}>
        {p.image ? (
          <Image src={p.image} alt={p.title} fill sizes="(min-width: 1024px) 33vw, 100vw" className="object-cover" />
        ) : (
          <div className="font-mono-label flex h-full items-center justify-center text-[10px] tracking-[0.2em] text-white/50">
            SCRIPT
          </div>
        )}
      </div>
      <div className={`flex flex-1 flex-col ${compact ? "p-4" : "p-5"}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className={`font-display font-bold text-ink-900 ${compact ? "text-base" : "text-lg"}`}>{p.title}</h3>
          <div className={`font-display flex-shrink-0 font-bold text-accent-600 ${compact ? "text-base" : "text-lg"}`}>
            &#8358;{Number(p.price).toLocaleString("en-NG")}
          </div>
        </div>
        {!compact && <p className="mt-2 text-sm text-muted-600">{p.desc}</p>}
        {p.highlights?.length > 0 && (
          <div className={`mt-4 flex flex-wrap gap-2 ${compact ? "hidden sm:flex" : ""}`}>
            {p.highlights.slice(0, compact ? 2 : 4).map((h) => (
              <span key={h} className="font-mono-label rounded-full border border-line-strong bg-white/70 px-3 py-1 text-xs font-medium text-muted-600">
                {h}
              </span>
            ))}
          </div>
        )}
        <div className="mt-auto pt-4">
          {p.customizable ? (
            <a
              href={`/customize?product=${p.id}`}
              className="btn-gradient flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white"
            >
              <Sparkles size={15} /> Customize &amp; buy
            </a>
          ) : (
            <BuyButton product={p} />
          )}
        </div>
      </div>
    </div>
  );
}
