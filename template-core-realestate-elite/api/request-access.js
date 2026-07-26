// ============================================================
//  OPTIONAL BACKEND — Private Collection access requests
// ------------------------------------------------------------
//  This is a zero-dependency serverless function. If you deploy
//  this folder to Vercel (as-is, no framework needed — Vercel
//  auto-detects any /api directory as serverless functions),
//  this endpoint goes live automatically at:
//    https://your-site.vercel.app/api/request-access
//
//  Then set that URL as `accessRequestEndpoint` in config.js and
//  every "Request Access" submission on the Private Collection
//  gate is delivered here instead of (or in addition to) the
//  WhatsApp/email fallback.
//
//  On Netlify: move this file to netlify/functions/request-access.js
//  and adjust the handler signature per Netlify's docs.
//
//  By default this relays each request to a webhook URL of your
//  choice (Slack incoming webhook, Zapier, Make, Google Chat, etc.)
//  via the NOTIFY_WEBHOOK_URL environment variable, and always
//  returns success so the on-site form never looks broken even
//  before you've configured anything.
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

  const name = String(body.name || "").slice(0, 100);
  const email = String(body.email || "").slice(0, 150);
  const phone = String(body.phone || "").slice(0, 40);
  const message = String(body.message || "").slice(0, 1000);
  const listing = String(body.listing || "").slice(0, 150);

  if (!name || !email) {
    res.status(400).json({ error: "Name and email are required." });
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
            "New Private Collection access request\n" +
            "Listing: " + (listing || "—") + "\n" +
            "Name: " + name + "\n" +
            "Email: " + email + "\n" +
            "Phone: " + (phone || "—") + "\n" +
            (message ? "Note: " + message : ""),
        }),
      });
    } catch (err) {
      // Never fail the request just because the webhook is down —
      // log it server-side and still confirm receipt to the visitor.
      console.error("request-access webhook failed:", err);
    }
  }

  res.status(200).json({ ok: true });
}
