import Image from "next/image";
import { ExternalLink } from "lucide-react";
import Reveal from "./Reveal";
import { getProjects } from "@/lib/projects";

function Card({ project: c }) {
  const inner = (
    <div className="group glass h-full overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-28px_rgba(79,82,224,0.45)]">
      {c.image ? (
        <div className="relative h-44">
          <Image
            src={c.image}
            alt={`Screenshot of ${c.title}`}
            fill
            sizes="(min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <span className="font-mono-label absolute left-4 top-4 rounded-full border border-white/25 bg-ink-950/60 px-3 py-1.5 text-[10px] font-medium tracking-[0.14em] text-white backdrop-blur">
            {c.tag}
          </span>
        </div>
      ) : (
        <div className="bg-ink-gradient bg-dots-dark flex h-32 items-center justify-center">
          <span className="font-mono-label rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-medium tracking-[0.14em] text-white backdrop-blur transition-transform duration-300 group-hover:scale-105">
            {c.tag}
          </span>
        </div>
      )}
      <div className="p-7">
        <h3 className="font-display flex items-center gap-2 text-lg font-bold text-ink-900">
          {c.title}
          {c.link && (
            <ExternalLink
              size={15}
              className="text-muted-500 transition group-hover:text-accent-600"
              aria-hidden="true"
            />
          )}
        </h3>
        <p className="mt-2 text-sm text-muted-600">{c.desc}</p>
        {c.stats?.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2.5">
            {c.stats.map((s) => (
              <span
                key={s}
                className="font-mono-label rounded-full border border-line-strong bg-white/70 px-3 py-1 text-xs font-medium text-muted-600"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (c.link) {
    return (
      <a href={c.link} target="_blank" rel="noopener noreferrer" className="block h-full">
        {inner}
      </a>
    );
  }
  return inner;
}

export default async function Portfolio() {
  const projects = await getProjects();
  if (projects.length === 0) return null;

  return (
    <section id="work" className="bg-aurora-soft border-b border-line py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <Reveal>
          <div className="mb-14 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
                <span className="link-light" aria-hidden="true" />
                OUR WORK
              </div>
              <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
                A sample of the kind of work we do.
              </h2>
            </div>
          </div>
        </Reveal>

        <div className="grid gap-6 sm:grid-cols-2">
          {projects.map((c, i) => (
            <Reveal key={c.id} delay={(i % 2) * 100} className="h-full">
              <Card project={c} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
