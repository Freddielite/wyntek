// Thin wrappers around the Paystack REST API for admin use (listing
// transactions, issuing refunds). Same secret key / fetch pattern already
// used in app/api/checkout/route.js and the disputes verify/recover routes
// -- centralized here so both the transactions list and the refund action
// share one place for auth headers, timeouts, and error shape.

const BASE = "https://api.paystack.co";

function getSecret() {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    const err = new Error("PAYSTACK_SECRET_KEY is not set.");
    err.code = "NO_SECRET";
    throw err;
  }
  return secret;
}

async function paystackFetch(path, options = {}) {
  const secret = getSecret();
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${secret}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.status === false) {
    const err = new Error(data.message || `Paystack request failed (${res.status})`);
    err.code = "PAYSTACK_ERROR";
    err.status = res.status;
    throw err;
  }
  return data;
}

// Lists transactions straight from Paystack's own records (not our local
// purchases.json) -- this is the actual source of truth, and shows things
// our local file never will: failed/abandoned attempts, transactions from
// before a bug in recording purchases, etc.
export async function listTransactions({ page = 1, perPage = 10, status = "" } = {}) {
  const params = new URLSearchParams({ page: String(page), perPage: String(perPage) });
  if (status) params.set("status", status);
  const data = await paystackFetch(`/transaction?${params.toString()}`);
  return {
    transactions: (data.data || []).map((tx) => ({
      id: tx.id,
      reference: tx.reference,
      amount: tx.amount / 100,
      currency: tx.currency,
      status: tx.status,
      email: tx.customer?.email || "",
      paidAt: tx.paid_at,
      createdAt: tx.created_at,
      channel: tx.channel,
      gatewayResponse: tx.gateway_response,
      productId: tx.metadata?.productId || null,
      productTitle: tx.metadata?.productTitle || null,
    })),
    total: data.meta?.total ?? null,
    page: data.meta?.page ?? page,
    pageCount: data.meta?.pageCount ?? null,
  };
}

// Refunds a transaction. `amount` is in naira (not kobo) and optional --
// omit it for a full refund; Paystack rejects an amount greater than the
// original charge on its own, so we don't duplicate that check here.
export async function refundTransaction({ reference, amount, note }) {
  const body = { transaction: reference };
  if (amount) body.amount = Math.round(Number(amount) * 100);
  if (note) body.merchant_note = String(note).slice(0, 300);
  const data = await paystackFetch("/refund", { method: "POST", body: JSON.stringify(body) });
  const r = data.data || {};
  return {
    status: r.status,
    amount: (r.amount || 0) / 100,
    currency: r.currency,
    reference: r.transaction_reference || reference,
    fullyRefunded: r.fully_deducted ?? null,
  };
}
