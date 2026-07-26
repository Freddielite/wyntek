import Reveal from "./Reveal";

const tiers = [
  {
    tag: "STARTER",
    name: "Website",
    sub: "For a business, personal, or crypto site that needs to look credible fast.",
    features: [
      "Custom-designed website",
      "UI/UX planned before build",
      "Mobile-responsive",
      "Contact & lead capture form",
    ],
    featured: false,
  },
  {
    tag: "MOST REQUESTED",
    name: "Connect & Secure",
    sub: "For an office or team that needs reliable, protected networking.",
    features: [
      "Computer networking setup",
      "Wired & wireless configuration",
      "Firewall & network security",
      "Ongoing monitoring",
    ],
    featured: true,
  },
  {
    tag: "CUSTOM",
    name: "Full Infrastructure",
    sub: "For a business that wants websites, networking, and security under one roof.",
    features: [
      "Everything in Website",
      "Everything in Connect & Secure",
      "Dedicated support",
      "Continuous monitoring & updates",
    ],
    featured: false,
  },
];

export default function Pricing() {
  return (
    <section id="pricing" className="bg-aurora relative overflow-hidden border-b border-line py-24">
      <div className="blob blob--cyan animate-drift-b -right-24 top-8 h-80 w-80" aria-hidden="true" />
      <div className="blob blob--mint animate-drift-a -left-16 bottom-4 h-64 w-64" aria-hidden="true" />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        <Reveal>
          <div className="mb-14 max-w-2xl">
            <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
              <span className="link-light" aria-hidden="true" />
              PRICING &amp; PACKAGES
            </div>
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Packages built around what you actually need.
            </h2>
            <p className="mt-4 text-muted-600">
              Every project starts with a scoped proposal. These packages are a
              starting point for the conversation, not a fixed price list.
            </p>
          </div>
        </Reveal>

        <div className="grid gap-6 lg:grid-cols-3">
          {tiers.map((t, i) => (
            <Reveal key={t.name} delay={i * 110} className="h-full">
              <div
                className={`flex h-full flex-col rounded-2xl p-8 transition-all duration-300 ${
                  t.featured
                    ? "bg-ink-gradient bg-dots-dark scale-[1.02] shadow-[0_32px_70px_-30px_rgba(35,48,107,0.65)] hover:-translate-y-1.5"
                    : "glass hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-28px_rgba(79,82,224,0.4)]"
                }`}
              >
                <div
                  className={`font-mono-label mb-4 flex items-center gap-2 text-[10px] font-medium tracking-[0.2em] ${
                    t.featured ? "text-sky-300" : "text-muted-500"
                  }`}
                >
                  {t.featured && <span className="link-light link-light--blink" aria-hidden="true" />}
                  {t.tag}
                </div>
                <h3
                  className={`font-display text-2xl font-bold ${
                    t.featured ? "text-white" : "text-ink-900"
                  }`}
                >
                  {t.name}
                </h3>
                <p className={`mt-2 text-sm ${t.featured ? "text-white/65" : "text-muted-600"}`}>
                  {t.sub}
                </p>

                <ul className="mt-7 flex-1 space-y-3">
                  {t.features.map((f) => (
                    <li
                      key={f}
                      className={`flex gap-3 border-t pt-3 text-sm ${
                        t.featured
                          ? "border-white/10 text-white/85"
                          : "border-line text-muted-600"
                      }`}
                    >
                      <span
                        className={`font-mono-label font-semibold ${
                          t.featured ? "text-sky-300" : "text-accent-600"
                        }`}
                      >
                        +
                      </span>
                      {f}
                    </li>
                  ))}
                </ul>

                <a
                  href="#contact"
                  className={`mt-8 block rounded-full py-3 text-center text-sm font-semibold ${
                    t.featured
                      ? "btn-gradient text-white"
                      : "border border-line-strong bg-white/70 text-ink-900 transition hover:-translate-y-px hover:border-accent-500 hover:text-accent-600"
                  }`}
                >
                  Get a quote
                </a>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal>
          <p className="font-mono-label mt-8 text-xs text-muted-500">
            Figures aren&apos;t shown because pricing is scoped per project.
            Tell us the goal and we&apos;ll send a proposal.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
