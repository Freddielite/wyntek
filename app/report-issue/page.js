"use client";

import { useState } from "react";
import { AlertTriangle, ArrowLeft, Check, Loader2, Send } from "lucide-react";

const REASONS = [
  "Paid but never received a link",
  "File not working",
  "Wrong / missing item",
  "Customization doesn't match what I set up",
  "Refund request",
  "Other",
];

const inputClasses =
  "w-full rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20";
const labelClasses = "font-mono-label mb-1.5 block text-[10px] font-medium tracking-wide text-muted-600";

export default function ReportIssuePage() {
  const [email, setEmail] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState(REASONS[0]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter the email you paid with.");
      return;
    }
    if (!message.trim()) {
      setError("Please describe what happened.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, reference, reason, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      setSent(true);
    } catch {
      setError("Could not send right now. Please try again in a moment.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-aurora px-6 py-16">
      <div className="glass w-full max-w-lg rounded-2xl p-8">
        <a href="/" className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-muted-600 hover:text-accent-600">
          <ArrowLeft size={13} /> Back to site
        </a>

        {sent ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check size={22} strokeWidth={3} />
            </div>
            <h1 className="font-display text-xl font-bold text-ink-900">Got it</h1>
            <p className="text-sm text-muted-600">
              We&apos;ll check this against our payment records and get back to you by email as soon as we can.
            </p>
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-center gap-2 text-accent-600">
              <AlertTriangle size={18} />
              <span className="font-mono-label text-[11px] tracking-wide">REPORT A PAYMENT ISSUE</span>
            </div>
            <h1 className="font-display mb-2 text-xl font-bold text-ink-900">
              Paid but didn&apos;t get your download?
            </h1>
            <p className="mb-6 text-sm text-muted-600">
              This usually happens if the payment page didn&apos;t redirect back properly. Tell us
              what you paid with and we&apos;ll track it down.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="r-email" className={labelClasses}>EMAIL YOU PAID WITH</label>
                <input
                  id="r-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={inputClasses}
                />
              </div>

              <div>
                <label htmlFor="r-reference" className={labelClasses}>
                  PAYSTACK REFERENCE (OPTIONAL, BUT HELPS US FIND IT FASTER)
                </label>
                <input
                  id="r-reference"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="From your bank/Paystack receipt email"
                  className={inputClasses}
                />
              </div>

              <div>
                <label htmlFor="r-reason" className={labelClasses}>WHAT'S WRONG?</label>
                <select
                  id="r-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className={inputClasses}
                >
                  {REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="r-message" className={labelClasses}>DETAILS</label>
                <textarea
                  id="r-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Which script, roughly when you paid, anything else that helps..."
                  className={`resize-y ${inputClasses}`}
                />
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={sending}
                className="btn-gradient flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
              >
                {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={15} />}
                {sending ? "Sending..." : "Submit report"}
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
