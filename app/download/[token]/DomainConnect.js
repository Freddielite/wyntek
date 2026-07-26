"use client";

import { useState } from "react";
import { Loader2, Globe, Check } from "lucide-react";

export default function DomainConnect({ token, currentDomain }) {
  const [value, setValue] = useState(currentDomain || "");
  const [saved, setSaved] = useState(currentDomain || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    if (!value.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/download/${token}/domain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain: value.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Couldn't save that domain.");
        return;
      }
      setSaved(data.domain);
      setValue(data.domain);
    } catch {
      setError("Couldn't reach the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex items-center gap-2 text-xs font-semibold text-ink-900">
        <Globe size={14} className="text-accent-600" /> Connect your live domain
      </div>
      <p className="mt-1.5 text-[11px] text-muted-600">
        Once you&apos;ve deployed your site, enter the domain here. Your site will then connect to
        the live admin automatically — no file to replace, even later if hosting changes.
      </p>
      <form onSubmit={save} className="mt-2 flex items-center gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="mystore.com"
          className="min-w-0 flex-1 rounded-full border border-line-strong bg-white px-3 py-1.5 text-[11px] text-ink-900 outline-none focus:border-accent-500"
        />
        <button
          type="submit"
          disabled={loading || !value.trim()}
          className="flex flex-shrink-0 items-center gap-1 rounded-full bg-ink-900 px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-60"
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : saved === value.trim() && saved ? <Check size={12} /> : null}
          {loading ? "Saving..." : "Save"}
        </button>
      </form>
      {error && <p className="mt-1.5 text-[11px] text-red-600">{error}</p>}
      {saved && !error && (
        <p className="mt-1.5 text-[11px] text-emerald-600">Connected to {saved}.</p>
      )}
    </div>
  );
}
