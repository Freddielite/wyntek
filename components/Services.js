import {
  Bitcoin,
  Building2,
  UserRound,
  PenTool,
  Network,
  ShieldAlert,
} from "lucide-react";
import Reveal from "./Reveal";

const services = [
  {
    icon: Bitcoin,
    title: "Crypto Websites",
    desc: "Fast, credible sites for crypto and Web3 projects, built to earn trust from day one.",
  },
  {
    icon: Building2,
    title: "Business Websites",
    desc: "Professional sites that represent your business well and turn visitors into customers.",
  },
  {
    icon: UserRound,
    title: "Personal Websites",
    desc: "A clean, personal presence online: portfolios, personal brands, and profile sites.",
  },
  {
    icon: PenTool,
    title: "UI/UX Design & Prototyping",
    desc: "Interfaces planned and designed before a line of code is written, so nothing gets rebuilt twice.",
  },
  {
    icon: Network,
    title: "Computer Networking",
    desc: "Wired and wireless network setup and configuration for offices that need to stay connected.",
  },
  {
    icon: ShieldAlert,
    title: "Network Security & Firewalls",
    desc: "Firewalls and security configuration that keep your network shielded from threats.",
  },
];

export default function Services() {
  return (
    <section id="services" className="bg-aurora-soft border-b border-line py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <Reveal>
          <div className="mb-14 max-w-2xl">
            <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
              <span className="link-light" aria-hidden="true" />
              SERVICES OFFERED
            </div>
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Everything you need to build, connect, and protect your digital presence.
            </h2>
          </div>
        </Reveal>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map(({ icon: Icon, title, desc }, i) => (
            <Reveal key={title} delay={(i % 3) * 90}>
              <div className="group glass h-full rounded-2xl p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-28px_rgba(79,82,224,0.45)]">
                <span className="btn-gradient mb-5 flex h-12 w-12 items-center justify-center rounded-xl text-white transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6">
                  <Icon size={22} />
                </span>
                <h3 className="font-display text-lg font-bold text-ink-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-600">{desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
