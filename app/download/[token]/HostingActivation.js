"use client";

import { useState } from "react";
import { Loader2, ShieldCheck, AlertTriangle, LayoutDashboard } from "lucide-react";

export default function HostingActivation({ token, customizable, hostingPlan, hostingStatus, priceNgn }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Hosting only ever applies to customizable products -- a plain static
  // script purchase has no site/admin concept at all, regardless of what
  // hostingPlan/hostingStatus happen to be stored as ("none" is a real,
  // truthy string, so this can't just check truthiness of those fields).
  if (!customizable) return null;

  async function activate() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/hosting/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not start hosting activation. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (hostingStatus === "active") {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50/90 p-3 text-left text-xs text-emerald-800">
        <ShieldCheck size={16} className="flex-shrink-0" />
        Monthly hosting is active — auto-backups, template updates, and order alerts are on.
      </div>
    );
  }

  if (hostingStatus === "past_due") {
    return (
      <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-left">
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
          <AlertTriangle size={16} /> Hosting payment failed
        </div>
        <p className="mt-1.5 text-xs text-amber-800">
          Your last hosting charge didn&apos;t go through. Update your card to keep the live admin
          from being locked.
        </p>
        <button
          onClick={activate}
          disabled={loading}
          className="btn-gradient mt-3 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <LayoutDashboard size={14} />}
          {loading ? "Starting..." : "Fix hosting payment"}
        </button>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  // hostingPlan === "none": never chose hosting at checkout at all -- an
  // existing customer upgrading later, same real Paystack subscription
  // flow, not a comped admin add.
  if (hostingPlan !== "monthly") {
    return (
      <div className="mt-4 rounded-xl border border-line bg-white/70 p-4 text-left">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
          <LayoutDashboard size={16} className="text-accent-600" /> Add monthly hosting
        </div>
        <p className="mt-1.5 text-xs text-muted-600">
          Get a point-and-click admin, automatic backups, and free template updates
          {priceNgn ? ` for \u20a6${Number(priceNgn).toLocaleString("en-NG")}/mo` : ""}. Cancel anytime.
        </p>
        <button
          onClick={activate}
          disabled={loading}
          className="btn-gradient mt-3 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <LayoutDashboard size={14} />}
          {loading ? "Starting..." : "Add hosting"}
        </button>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>
    );
  }

  // hostingStatus === "pending" -- chose hosting at checkout, hasn't
  // completed the recurring-charge setup yet.
  return (
    <div className="mt-4 rounded-xl border border-line bg-white/70 p-4 text-left">
      <div className="flex items-center gap-2 text-sm font-semibold text-ink-900">
        <LayoutDashboard size={16} className="text-accent-600" /> Activate your hosting
      </div>
      <p className="mt-1.5 text-xs text-muted-600">
        You chose monthly hosting at checkout. One more step to set up the recurring
        {priceNgn ? ` \u20a6${Number(priceNgn).toLocaleString("en-NG")}/mo` : ""} charge and get your
        live admin.
      </p>
      <button
        onClick={activate}
        disabled={loading}
        className="btn-gradient mt-3 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white disabled:opacity-60"
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : <LayoutDashboard size={14} />}
        {loading ? "Starting..." : "Activate hosting"}
      </button>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
