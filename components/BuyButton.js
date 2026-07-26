"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShoppingCart, Loader2, X, Tag, Check } from "lucide-react";

export default function BuyButton({ product }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [showCoupon, setShowCoupon] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [couponResult, setCouponResult] = useState(null); // { valid, discountedPrice, error }

  async function applyCoupon() {
    if (!couponCode.trim()) return;
    setCheckingCoupon(true);
    setCouponResult(null);
    try {
      const res = await fetch("/api/coupons/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponCode, productId: product.id }),
      });
      const data = await res.json();
      setCouponResult(data);
    } catch {
      setCouponResult({ valid: false, error: "Could not check that code right now." });
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function checkout(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          email,
          couponCode: couponResult?.valid ? couponCode : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Something went wrong. Please try again.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const displayPrice = couponResult?.valid ? couponResult.discountedPrice : product.price;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn-gradient flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white"
      >
        <ShoppingCart size={15} /> Buy now
      </button>

      {open && mounted && createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm" onClick={() => !busy && setOpen(false)}>
          <form onSubmit={checkout} className="glass w-full max-w-sm rounded-2xl bg-white/95 p-7" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-ink-900">{product.title}</h3>
                <div className="font-display mt-1 flex items-baseline gap-2 text-2xl font-bold text-accent-600">
                  &#8358;{Number(displayPrice).toLocaleString("en-NG")}
                  {couponResult?.valid && (
                    <span className="text-sm font-medium text-muted-500 line-through">
                      &#8358;{Number(product.price).toLocaleString("en-NG")}
                    </span>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-muted-500 transition hover:text-ink-900">
                <X size={19} />
              </button>
            </div>

            <label htmlFor={`buy-email-${product.id}`} className="font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600">
              YOUR EMAIL (RECEIPT &amp; DOWNLOAD)
            </label>
            <input
              id={`buy-email-${product.id}`}
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              className="w-full rounded-xl border border-line-strong bg-white/80 px-4 py-3 text-sm text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20"
              autoFocus
            />

            {!showCoupon ? (
              <button
                type="button"
                onClick={() => setShowCoupon(true)}
                className="mt-3 flex items-center gap-1.5 text-xs font-medium text-muted-600 hover:text-accent-600"
              >
                <Tag size={13} /> Have a coupon code?
              </button>
            ) : (
              <div className="mt-3">
                <label htmlFor={`buy-coupon-${product.id}`} className="font-mono-label mb-2 block text-[11px] font-medium tracking-wide text-muted-600">
                  COUPON CODE
                </label>
                <div className="flex gap-2">
                  <input
                    id={`buy-coupon-${product.id}`}
                    value={couponCode}
                    onChange={(e) => {
                      setCouponCode(e.target.value);
                      setCouponResult(null);
                    }}
                    placeholder="CODE"
                    className="w-full rounded-xl border border-line-strong bg-white/80 px-4 py-2.5 text-sm uppercase text-ink-900 placeholder-muted-500 outline-none transition focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20"
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={checkingCoupon || !couponCode.trim()}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-line-strong bg-white px-4 py-2.5 text-xs font-medium text-ink-900 transition hover:border-accent-500 disabled:opacity-60"
                  >
                    {checkingCoupon && <Loader2 size={13} className="animate-spin" />}
                    Apply
                  </button>
                </div>
                {couponResult && (
                  <p className={`mt-1.5 flex items-center gap-1 text-xs ${couponResult.valid ? "text-emerald-700" : "text-red-600"}`}>
                    {couponResult.valid && <Check size={13} />}
                    {couponResult.valid ? "Coupon applied!" : couponResult.error}
                  </p>
                )}
              </div>
            )}

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="btn-gradient mt-5 flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {busy ? "Starting payment..." : "Pay with Paystack"}
            </button>
            <p className="font-mono-label mt-3 text-center text-[10px] text-muted-500">
              SECURE CHECKOUT · CARD, TRANSFER &amp; USSD
            </p>
          </form>
        </div>,
        document.body
      )}
    </>
  );
}
