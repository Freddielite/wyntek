import { Code2, Share2, ShieldCheck } from "lucide-react";
import Reveal from "./Reveal";

const pillars = [
  {
    icon: Code2,
    label: "BUILD",
    title: "We Build",
    desc: "Websites & digital infrastructure",
  },
  {
    icon: Share2,
    label: "CONNECT",
    title: "We Connect",
    desc: "Reliable network infrastructure",
  },
  {
    icon: ShieldCheck,
    label: "SECURE",
    title: "We Secure",
    desc: "Networks shielded from threats",
  },
];

export default function Pillars() {
  return (
    <section className="bg-ink-gradient bg-dots-dark">
      <div className="mx-auto grid max-w-7xl divide-y divide-white/10 px-6 lg:grid-cols-3 lg:divide-x lg:divide-y-0 lg:px-10">
        {pillars.map(({ icon: Icon, label, title, desc }, i) => (
          <Reveal key={title} delay={i * 100}>
            <div className="group flex items-center gap-5 py-8 lg:justify-center">
              <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-sky-300 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                <Icon size={21} />
              </span>
              <div>
                <div className="font-mono-label flex items-center gap-2 text-[10px] tracking-[0.24em] text-sky-300">
                  <span className="link-light" aria-hidden="true" />
                  {label}
                </div>
                <div className="font-display mt-0.5 text-base font-bold text-white">{title}</div>
                <div className="text-sm text-white/60">{desc}</div>
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
