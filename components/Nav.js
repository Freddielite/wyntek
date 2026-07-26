"use client";

import Image from "next/image";
import { useState } from "react";
import { Menu, X } from "lucide-react";

const links = [
  { href: "/#services", label: "Services" },
  { href: "/#why-us", label: "Why Us" },
  { href: "/#work", label: "Work" },
  { href: "/store", label: "Store" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#contact", label: "Contact" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/60 bg-white/70 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3 lg:px-10">
        <a href="/" className="flex items-center gap-3">
          <Image
            src="/logo.webp"
            alt="Wyntek Technologies"
            width={40}
            height={40}
            className="h-10 w-10 object-contain"
          />
          <span className="font-display leading-tight">
            <span className="block text-lg font-bold tracking-tight text-ink-900">
              WYNTEK
            </span>
            <span className="font-mono-label block text-[10px] font-medium tracking-[0.28em] text-accent-600">
              TECHNOLOGIES
            </span>
          </span>
        </a>

        <div className="hidden items-center gap-8 lg:flex">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="text-sm font-medium text-muted-600 transition hover:text-ink-900"
            >
              {l.label}
            </a>
          ))}
        </div>

        <a
          href="/#contact"
          className="btn-gradient hidden items-center gap-2.5 rounded-full px-5 py-2.5 text-sm font-semibold text-white lg:inline-flex"
        >
          <span className="link-light link-light--blink" aria-hidden="true" />
          Start a project
        </a>

        <button
          aria-label="Toggle menu"
          className="text-ink-900 lg:hidden"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      {open && (
        <div className="border-t border-white/60 bg-white/85 px-6 pb-6 backdrop-blur-xl lg:hidden">
          <div className="flex flex-col gap-4 pt-4">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="text-base font-medium text-muted-600 hover:text-ink-900"
              >
                {l.label}
              </a>
            ))}
            <a
              href="/#contact"
              onClick={() => setOpen(false)}
              className="btn-gradient mt-2 flex items-center justify-center gap-2.5 rounded-full px-5 py-3 text-sm font-semibold text-white"
            >
              <span className="link-light" aria-hidden="true" />
              Start a project
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
