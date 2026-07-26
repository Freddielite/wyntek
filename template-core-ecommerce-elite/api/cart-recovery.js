// ============================================================
//  OPTIONAL BACKEND — abandoned cart recovery notifications
// ------------------------------------------------------------
//  This is a zero-dependency serverless function. If you deploy
//  this folder to Vercel (as-is, no framework needed — Vercel
//  auto-detects any /api directory as serverless functions),
//  this endpoint goes live automatically at:
//    https://your-site.vercel.app/api/cart-recovery
//
//  Then set that URL as `cartRecoveryEndpoint` in config.js (or
//  leave it blank if this file lives on the same domain as the
//  site — the front end already falls back to the relative path
//  "/api/cart-recovery").
//
//  On Netlify: move this file to netlify/functions/cart-recovery.js
//  and adjust the handler signature per Netlify's docs.
//
//  IMPORTANT — this does not send the customer anything automatically.
//  It relays each abandoned-cart email + cart summary to a webhook
//  URL of your choice (Slack incoming webhook, Zapier, Make, Google
//  Chat, etc.) via the NOTIFY_WEBHOOK_URL environment variable, so
//  you can follow up with the customer yourself (WhatsApp, email,
//  a call). Wiring up automatic recovery emails is a bigger job —
//  message Wyntek if you want that built in.
// ============================================================

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed" });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body || {};

  const email = String(body.email || "").slice(0, 150);
  const items = String(body.items || "").slice(0, 800);
  const total = String(body.total || "").slice(0, 40);

  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "A valid email is required." });
    return;
  }

  const webhook = process.env.NOTIFY_WEBHOOK_URL;
  if (webhook) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text:
            "Abandoned cart\n" +
            "Email: " + email + "\n" +
            "Items: " + (items || "\u2014") + "\n" +
            "Total: " + (total || "\u2014"),
        }),
      });
    } catch (err) {
      // Never fail the request just because the webhook is down —
      // log it server-side and still confirm receipt to the visitor.
      console.error("cart-recovery webhook failed:", err);
    }
  }

  res.status(200).json({ ok: true });
}
