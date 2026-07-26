"use client";

import { useState } from "react";
import { Phone, Mail, MessageCircle, Send, Check, Loader2 } from "lucide-react";

const FALLBACK = {
  phone: "+234 813 389 5222",
  email: "wynteknologies@gmail.com",
  whatsapp: "2348133895222",
};

export default function Contact({ site }) {
  const info = { ...FALLBACK, ...(site || {}) };
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setSending(true);
    setFormError("");
    const fd = new FormData(e.target);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"),
          email: fd.get("email"),
          need: fd.get("need"),
          message: fd.get("message"),
          hp_field: fd.get("hp_field"), // honeypot
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFormError(data.error || "Something went wrong. Please try again or reach us on WhatsApp.");
        return;
      }
      setSent(true);
    } catch {
      setFormError("Could not send right now. Please try again or reach us on WhatsApp.");
    } finally {
      setSending(false);
    }
  }

  const inputClasses =
    "rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20";

  return (
    <section id="contact" className="bg-aurora-soft py-24">
      <div className="mx-auto grid max-w-7xl gap-16 px-6 lg:grid-cols-[0.85fr_1.15fr] lg:px-10">
        <div>
          <div className="font-mono-label mb-4 flex items-center gap-2.5 text-[11px] font-medium tracking-[0.22em] text-accent-600">
            <span className="link-light link-light--blink" aria-hidden="true" />
            GET IN TOUCH
          </div>
          <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
            Let&apos;s build together.
          </h2>
          <p className="mt-5 max-w-sm text-muted-600">
            Tell us what you need, whether that&apos;s a website, a network setup,
            security, or all three, and we&apos;ll get back to you with next steps.
          </p>

          <div className="mt-9 space-y-1">
            <a
              href={`tel:${info.phone.replace(/\s/g, "")}`}
              className="group flex items-center gap-4 border-t border-line py-4"
            >
              <Phone size={18} className="text-accent-600" />
              <span className="text-sm font-medium text-ink-900 transition group-hover:text-accent-600">
                {info.phone}
              </span>
            </a>
            <a
              href={`mailto:${info.email}`}
              className="group flex items-center gap-4 border-t border-line py-4"
            >
              <Mail size={18} className="text-accent-600" />
              <span className="text-sm font-medium text-ink-900 transition group-hover:text-accent-600">
                {info.email}
              </span>
            </a>
            <a
              href={`https://wa.me/${info.whatsapp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-4 border-y border-line py-4"
            >
              <MessageCircle size={18} className="text-accent-600" />
              <span className="text-sm font-medium text-ink-900 transition group-hover:text-accent-600">
                Chat with us on WhatsApp
              </span>
            </a>
          </div>
        </div>

        <div>
          {!sent ? (
            <form
              onSubmit={handleSubmit}
              className="glass rounded-2xl p-8"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="name"
                    className="font-mono-label text-[11px] font-medium tracking-wide text-muted-600"
                  >
                    FULL NAME
                  </label>
                  <input id="name" name="name" required type="text" placeholder="Your name" className={inputClasses} />
                </div>
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="email"
                    className="font-mono-label text-[11px] font-medium tracking-wide text-muted-600"
                  >
                    EMAIL
                  </label>
                  <input id="email" name="email" required type="email" placeholder="you@company.com" className={inputClasses} />
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <label
                  htmlFor="need"
                  className="font-mono-label text-[11px] font-medium tracking-wide text-muted-600"
                >
                  WHAT DO YOU NEED?
                </label>
                <select id="need" name="need" className={inputClasses}>
                  <option>Business / personal / crypto website</option>
                  <option>UI/UX design & prototyping</option>
                  <option>Computer networking</option>
                  <option>Network security & firewalls</option>
                  <option>Not sure yet</option>
                </select>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <label
                  htmlFor="message"
                  className="font-mono-label text-[11px] font-medium tracking-wide text-muted-600"
                >
                  PROJECT DETAILS
                </label>
                <textarea
                  id="message"
                  name="message"
                  required
                  rows={4}
                  placeholder="What are you looking to build, and by when?"
                  className={`resize-y ${inputClasses}`}
                />
              </div>

              <input
                type="text"
                name="hp_field"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="hidden"
              />

              {formError && (
                <p className="mt-5 rounded-xl border border-red-300 bg-red-50/90 p-3 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="btn-gradient mt-7 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : null}
                {sending ? "Sending..." : "Send message"} {!sending && <Send size={16} />}
              </button>
            </form>
          ) : (
            <div className="glass flex flex-col items-center justify-center rounded-2xl p-14 text-center">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-link-green text-white">
                <Check size={26} strokeWidth={3} />
              </div>
              <h3 className="font-display text-xl font-bold text-ink-900">Message sent</h3>
              <p className="mt-2 max-w-xs text-sm text-muted-600">
                Thanks for reaching out. We&apos;ll get back to you soon.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
