import Image from "next/image";
import { getSite } from "@/lib/site";

export default async function Footer() {
  const site = await getSite();
  return (
    <footer className="bg-ink-gradient py-14">
      <div className="mx-auto max-w-7xl px-6 lg:px-10">
        <div className="flex flex-wrap items-start justify-between gap-10">
          <div className="max-w-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-white">
                <Image
                  src="/logo.webp"
                  alt="Wyntek Technologies"
                  width={30}
                  height={30}
                  className="h-7 w-7 object-contain"
                />
              </span>
              <span className="font-display text-base font-bold text-white">WYNTEK</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-white/55">
              Websites, networking, and security solutions for businesses that
              want to grow, stay connected, and remain secure.
            </p>
          </div>

          <div className="flex gap-16">
            <div>
              <div className="font-mono-label mb-4 text-[11px] font-medium tracking-[0.2em] text-white/40">
                STUDIO
              </div>
              <div className="flex flex-col gap-3 text-sm text-white/70">
                <a href="#services" className="transition hover:text-white">Services</a>
                <a href="#work" className="transition hover:text-white">Work</a>
                <a href="#pricing" className="transition hover:text-white">Pricing</a>
              </div>
            </div>
            <div>
              <div className="font-mono-label mb-4 text-[11px] font-medium tracking-[0.2em] text-white/40">
                CONTACT
              </div>
              <div className="flex flex-col gap-3 text-sm text-white/70">
                <a href={`mailto:${site.email}`} className="transition hover:text-white">
                  {site.email}
                </a>
                <a href={`tel:${site.phone.replace(/\s/g, "")}`} className="transition hover:text-white">
                  {site.phone}
                </a>
              </div>
            </div>
          </div>
        </div>

        <div className="font-mono-label mt-12 flex flex-wrap justify-between gap-3 border-t border-white/10 pt-6 text-xs text-white/40">
          <div>© {new Date().getFullYear()} Wyntek Technologies. All rights reserved.</div>
          <div className="flex items-center gap-2">
            <span className="link-light" aria-hidden="true" />
            NIGERIA
          </div>
        </div>
      </div>
    </footer>
  );
}
