"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Loader2, MessageCircle, Send } from "lucide-react";

const REASONS = ["File not working", "Wrong / missing item", "Customization doesn't match what I set up", "Refund request", "Other"];

const inputClasses =
  "w-full rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20";

function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function DisputeForm({ token }) {
  const [loadingExisting, setLoadingExisting] = useState(true);
  const [dispute, setDispute] = useState(null);

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const [replyText, setReplyText] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [replyError, setReplyError] = useState("");

  // Once a dispute is resolved there's nothing left to act on, so the
  // thread closes down to a compact summary instead of staying open with
  // a reply box. The buyer can still tap it back open to re-read the
  // conversation.
  const [collapsed, setCollapsed] = useState(false);
  const prevStatus = useRef(null);
  useEffect(() => {
    if (dispute?.status === "resolved" && prevStatus.current !== "resolved") {
      setCollapsed(true);
    }
    if (dispute?.status) prevStatus.current = dispute.status;
  }, [dispute?.status]);

  // On mount: see if this download token already has a dispute filed, so
  // a returning buyer sees the ongoing thread instead of a blank form.
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/disputes/mine?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setDispute(data?.dispute || null);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingExisting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Poll for new messages while the thread is open. There's no
  // push/websocket infra here -- this is a lightweight support thread, not
  // live chat -- so a periodic refetch is the simple way to catch an admin
  // reply sent from another tab without the buyer refreshing by hand.
  useEffect(() => {
    if (!dispute) return undefined;
    const POLL_MS = 15000;
    let cancelled = false;

    function poll() {
      if (document.visibilityState !== "visible") return; // don't burn requests on a background tab
      fetch(`/api/disputes/mine?token=${encodeURIComponent(token)}`)
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled && data?.dispute) setDispute(data.dispute);
        })
        .catch(() => {});
    }

    const interval = setInterval(poll, POLL_MS);
    // Also catch up right away if the tab was backgrounded and comes back
    // -- otherwise a reply sent while it was hidden waits out the full
    // interval even after the buyer switches back to it.
    document.addEventListener("visibilitychange", poll);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [token, dispute?.id]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!message.trim()) {
      setError("Please describe the issue.");
      return;
    }
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/disputes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, reason, message }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      setDispute(data.dispute);
    } catch {
      setError("Could not send right now. Please try again or use WhatsApp instead.");
    } finally {
      setSending(false);
    }
  }

  async function handleReply(e) {
    e.preventDefault();
    if (!replyText.trim() || !dispute) return;
    setReplySending(true);
    setReplyError("");
    try {
      const res = await fetch(`/api/disputes/${dispute.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, text: replyText }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReplyError(data.error || "Could not send. Please try again.");
        return;
      }
      setDispute(data.dispute);
      setReplyText("");
    } catch {
      setReplyError("Could not send right now. Please try again.");
    } finally {
      setReplySending(false);
    }
  }

  if (loadingExisting) return null;

  // ---- Existing dispute: show the thread + a reply box ----
  if (dispute) {
    const isResolved = dispute.status !== "open";

    return (
      <div className="mt-5 rounded-xl border border-line-strong bg-white/70 p-4 text-left">
        <button
          type="button"
          onClick={() => isResolved && setCollapsed((c) => !c)}
          className={`flex w-full items-center justify-between gap-2 ${isResolved ? "cursor-pointer" : "cursor-default"}`}
        >
          <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink-900">
            <MessageCircle size={14} className="flex-shrink-0" />
            <span className="truncate">Your report: {dispute.reason}</span>
          </span>
          <span
            className={`font-mono-label flex-shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
              dispute.status === "open"
                ? "border-amber-300 bg-amber-50 text-amber-700"
                : "border-emerald-300 bg-emerald-50 text-emerald-700"
            }`}
          >
            {dispute.status.toUpperCase()}
          </span>
        </button>

        {isResolved && collapsed ? (
          <p className="mt-2 text-xs text-muted-600">
            This has been marked resolved.{" "}
            <button type="button" onClick={() => setCollapsed(false)} className="font-medium text-accent-600 hover:underline">
              View conversation
            </button>
          </p>
        ) : (
          <>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {(dispute.messages || []).map((m) => (
                <div key={m.id} className={`flex ${m.from === "admin" ? "justify-start" : "justify-end"}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                      m.from === "admin" ? "bg-paper text-ink-900" : "bg-accent-500/10 text-ink-900"
                    }`}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                    <p className="font-mono-label mt-1 text-[9px] text-muted-500">
                      {m.from === "admin" ? "Wyntek" : "You"} · {timeAgo(m.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {isResolved ? (
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-xs text-muted-600">This report has been resolved.</p>
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  className="font-mono-label flex-shrink-0 text-[10px] font-medium text-muted-500 hover:text-accent-600"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleReply} className="mt-3 flex gap-2">
                <input
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Add a reply..."
                  className={inputClasses}
                />
                <button
                  type="submit"
                  disabled={replySending || !replyText.trim()}
                  className="btn-gradient flex flex-shrink-0 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {replySending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
                </button>
              </form>
            )}
            {replyError && <p className="mt-2 text-xs text-red-600">{replyError}</p>}
          </>
        )}
      </div>
    );
  }

  // ---- No dispute yet: original report-an-issue form ----
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-white/70 px-5 py-2.5 text-xs font-medium text-muted-600 transition hover:border-accent-500 hover:text-accent-600"
      >
        <AlertTriangle size={14} /> Report an issue with this purchase
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-5 rounded-xl border border-line-strong bg-white/70 p-4 text-left">
      <label htmlFor="d-reason" className="font-mono-label mb-1.5 block text-[10px] font-medium tracking-wide text-muted-600">
        WHAT&apos;S WRONG?
      </label>
      <select
        id="d-reason"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className={`${inputClasses} mb-3`}
      >
        {REASONS.map((r) => (
          <option key={r} value={r}>{r}</option>
        ))}
      </select>

      <label htmlFor="d-message" className="font-mono-label mb-1.5 block text-[10px] font-medium tracking-wide text-muted-600">
        DETAILS
      </label>
      <textarea
        id="d-message"
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Tell us what happened..."
        className={`resize-y ${inputClasses}`}
      />

      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="flex-1 rounded-full border border-line-strong bg-white/70 py-2.5 text-xs font-medium text-muted-600 transition hover:border-red-300 hover:text-red-600"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={sending}
          className="btn-gradient flex flex-1 items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold text-white disabled:opacity-60"
        >
          {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
          {sending ? "Sending..." : "Submit"}
        </button>
      </div>
    </form>
  );
}
