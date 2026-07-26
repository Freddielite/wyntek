import { ArrowRight, MessageCircle } from "lucide-react";
import { getSite } from "@/lib/site";

function TopologyDiagram() {
  return (
    <svg
      viewBox="0 0 520 400"
      role="img"
      aria-label="Network diagram: a website and an office network connect through a firewall to the internet, all links up"
      className="h-auto w-full"
    >
      {/* Cables (base) */}
      <g stroke="var(--line-strong)" strokeWidth="1.5" fill="none">
        <path d="M150 96 H236 Q252 96 252 112 V168" />
        <path d="M150 304 H236 Q252 304 252 288 V232" />
        <path d="M292 200 H420" />
      </g>
      {/* Packets travelling the cables */}
      <g className="packet-dot">
        <circle r="3.5" fill="var(--accent-500)">
          <animateMotion
            dur="3.2s"
            repeatCount="indefinite"
            path="M150 96 H236 Q252 96 252 112 V168"
          />
        </circle>
        <circle r="3.5" fill="var(--accent-500)">
          <animateMotion
            dur="3.2s"
            begin="1.1s"
            repeatCount="indefinite"
            path="M150 304 H236 Q252 304 252 288 V232"
          />
        </circle>
        <circle r="3.5" fill="var(--indigo-500)">
          <animateMotion
            dur="2.4s"
            begin="0.5s"
            repeatCount="indefinite"
            path="M292 200 H420"
          />
        </circle>
      </g>

      {/* Node: Your website */}
      <g>
        <rect x="24" y="62" width="126" height="68" rx="10" fill="var(--paper-raised)" stroke="var(--line-strong)" />
        <circle cx="44" cy="84" r="4" fill="var(--link-green)" />
        <text x="60" y="88" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="var(--muted-500)">NODE 01</text>
        <text x="42" y="112" fontFamily="Archivo, sans-serif" fontSize="14" fontWeight="700" fill="var(--ink-900)">Your website</text>
      </g>

      {/* Node: Office network */}
      <g>
        <rect x="24" y="270" width="126" height="68" rx="10" fill="var(--paper-raised)" stroke="var(--line-strong)" />
        <circle cx="44" cy="292" r="4" fill="var(--link-green)" />
        <text x="60" y="296" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="var(--muted-500)">NODE 02</text>
        <text x="42" y="320" fontFamily="Archivo, sans-serif" fontSize="14" fontWeight="700" fill="var(--ink-900)">Office network</text>
      </g>

      {/* Node: Firewall (center, gradient ink) */}
      <g>
        <defs>
          <linearGradient id="fw-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--ink-900)" />
            <stop offset="100%" stopColor="var(--indigo-600)" />
          </linearGradient>
        </defs>
        <rect x="212" y="166" width="120" height="68" rx="10" fill="url(#fw-grad)" />
        <path
          d="M272 180 l14 5 v10 c0 9 -6 15 -14 18 c-8 -3 -14 -9 -14 -18 v-10 z"
          fill="none"
          stroke="#7dd3fc"
          strokeWidth="2"
        />
        <text x="272" y="222" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="11" letterSpacing="2" fill="#ffffff">FIREWALL</text>
      </g>

      {/* Node: Internet */}
      <g>
        <rect x="404" y="166" width="96" height="68" rx="10" fill="var(--paper-raised)" stroke="var(--line-strong)" />
        <circle cx="452" cy="192" r="12" fill="none" stroke="var(--accent-600)" strokeWidth="1.5" />
        <ellipse cx="452" cy="192" rx="5" ry="12" fill="none" stroke="var(--accent-600)" strokeWidth="1.5" />
        <line x1="440" y1="192" x2="464" y2="192" stroke="var(--accent-600)" strokeWidth="1.5" />
        <text x="452" y="222" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="11" fill="var(--muted-500)">INTERNET</text>
      </g>
    </svg>
  );
}

export default async function Hero() {
  const site = await getSite();
  return (
    <section id="top" className="bg-aurora relative overflow-hidden border-b border-line">
      {/* Drifting color blobs */}
      <div className="blob blob--cyan animate-drift-a -top-24 left-[8%] h-72 w-72" aria-hidden="true" />
      <div className="blob blob--indigo animate-drift-b right-[6%] top-10 h-80 w-80" aria-hidden="true" />
      <div className="blob blob--mint animate-drift-a -bottom-24 left-[38%] h-64 w-64" aria-hidden="true" />

      <div className="relative mx-auto grid max-w-7xl gap-14 px-6 pb-16 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-10 lg:pb-24 lg:pt-20">
        <div>
          <div className="rise-in font-mono-label mb-6 inline-flex items-center gap-2.5 rounded-full border border-white/70 bg-white/60 px-4 py-1.5 text-[11px] font-medium tracking-[0.14em] text-muted-600 backdrop-blur">
            <span className="link-light link-light--blink" aria-hidden="true" />
            NIGERIA-BASED · WEB &amp; IT INFRASTRUCTURE
          </div>

          <h1 className="rise-in rise-delay-1 font-display text-4xl font-bold leading-[1.06] text-ink-900 sm:text-5xl lg:text-6xl">
            Websites, Networking, and{" "}
            <span className="text-gradient-brand">Security</span>{" "}
            Solutions.
          </h1>

          <p className="rise-in rise-delay-2 mt-6 max-w-xl text-lg leading-relaxed text-muted-600">
            We build websites and digital infrastructure for businesses that
            want to grow, stay connected, and remain secure.
          </p>

          <div className="rise-in rise-delay-3 mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#contact"
              className="btn-gradient group inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white"
            >
              Start a project{" "}
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </a>
            <a
              href={`https://wa.me/${site.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/60 px-7 py-3.5 text-sm font-semibold text-ink-900 backdrop-blur transition hover:-translate-y-px hover:border-accent-500 hover:text-accent-600"
            >
              <MessageCircle size={17} /> WhatsApp us
            </a>
          </div>

          <dl className="rise-in rise-delay-4 font-mono-label mt-12 grid max-w-md grid-cols-3 gap-6 border-t border-line-strong/60 pt-7 text-[11px] tracking-wide">
            <div>
              <dt className="text-muted-500">SERVICES</dt>
              <dd className="mt-1 text-xl font-semibold tracking-tight text-ink-900">06</dd>
            </div>
            <div>
              <dt className="text-muted-500">TEAM, END-TO-END</dt>
              <dd className="mt-1 text-xl font-semibold tracking-tight text-ink-900">01</dd>
            </div>
            <div>
              <dt className="text-muted-500">SUPPORT</dt>
              <dd className="mt-1 text-xl font-semibold tracking-tight text-ink-900">24/7</dd>
            </div>
          </dl>
        </div>

        <div className="rise-in rise-delay-5 relative mx-auto w-full max-w-md lg:max-w-none">
          <div className="glass overflow-hidden rounded-2xl">
            <div className="font-mono-label flex items-center justify-between border-b border-line/70 px-5 py-3 text-[11px] tracking-[0.14em] text-muted-500">
              <span>WYNTEK / NETWORK MAP</span>
              <span className="flex items-center gap-2 text-ink-900">
                <span className="link-light link-light--blink" aria-hidden="true" />
                ALL LINKS UP
              </span>
            </div>
            <div className="p-4 sm:p-6">
              <TopologyDiagram />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
