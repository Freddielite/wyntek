import Image from "next/image";
import { CheckCircle2 } from "lucide-react";
import Reveal from "./Reveal";
import { getSite } from "@/lib/site";

const reasons = [
  {
    title: "Customized designs tailored to your needs",
    desc: "No cookie-cutter templates. Every site and system is scoped around what your business actually needs.",
  },
  {
    title: "Secure network setup & configuration",
    desc: "Networks configured properly the first time, with firewalls and access controls in place from the start.",
  },
  {
    title: "Reliable infrastructure you can trust",
    desc: "Built to stay up and stay fast, so you're not troubleshooting instead of running your business.",
  },
  {
    title: "Continuous support & monitoring",
    desc: "We don't disappear after launch. Ongoing monitoring and support keep things running smoothly.",
  },
];

export default async function WhyChooseUs() {
  const site = await getSite();
  return (
    <section id="why-us" className="bg-aurora relative overflow-hidden border-b border-line py-24">
      <div className="blob blob--indigo animate-drift-b -left-20 top-1/3 h-72 w-72" aria-hidden="true" />
      <div className="blob blob--cyan animate-drift-a -right-16 bottom-0 h-64 w-64" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:px-10">
        <Reveal className="order-last mx-auto w-full max-w-md lg:order-first">
          <div className="glass overflow-hidden rounded-2xl transition-transform duration-500 hover:-rotate-1 hover:scale-[1.02]">
            <div className="relative h-[420px] w-full">
              <Image
                src={site.workspacePhoto}
                alt="The Wyntek workspace, with websites and infrastructure in progress"
                fill
                sizes="(min-width: 1024px) 40vw, 100vw"
                className="object-cover object-center"
              />
            </div>
            <div className="font-mono-label flex items-center justify-between border-t border-line/70 px-5 py-3 text-[11px] tracking-[0.14em] text-muted-500">
              <span>{site.workspaceCaption}</span>
              <span className="link-light" aria-hidden="true" />
            </div>
          </div>
        </Reveal>

        <div>
          <Reveal>
            <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
              <span className="link-light" aria-hidden="true" />
              WHY CHOOSE US
            </div>
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Built for businesses that need it done right the first time.
            </h2>
            <p className="mt-5 max-w-md text-muted-600">
              Whether you need a website, a secure office network, or both, we
              treat your infrastructure like it&apos;s our own.
            </p>
          </Reveal>

          <div className="mt-9 space-y-6">
            {reasons.map((r, i) => (
              <Reveal key={r.title} delay={i * 90}>
                <div className="flex gap-4">
                  <CheckCircle2 className="mt-0.5 flex-shrink-0 text-accent-600" size={22} />
                  <div>
                    <h3 className="font-display text-base font-bold text-ink-900">{r.title}</h3>
                    <p className="mt-1 text-sm text-muted-600">{r.desc}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
