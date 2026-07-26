// Sends Telegram messages for new leads, sales, disputes, and the daily digest.
// Setup (5 minutes):
//   1. In Telegram, message @BotFather -> /newbot -> copy the token
//   2. Message your new bot once (say "hi"), then open
//      https://api.telegram.org/bot<TOKEN>/getUpdates in a browser
//      and copy the "chat":{"id": ...} number
//   3. Put both in .env.local:
//        TELEGRAM_BOT_TOKEN=123456:ABC-your-token
//        TELEGRAM_CHAT_ID=123456789
// If these are not set, notifications are skipped silently (with a reason returned).

import https from "node:https";
import dns from "node:dns";

// This server has no working IPv6 route (confirmed: "Network is unreachable").
// Node's global fetch (undici) does not reliably honor
// dns.setDefaultResultOrder for connection attempts, so it can still try
// IPv6 first and fail. Using the raw https module with an explicit
// IPv4-only lookup sidesteps that entirely — this call cannot pick IPv6.
function lookupIpv4(hostname, options, callback) {
  dns.lookup(hostname, { family: 4, all: true }, callback);
}

async function sendTelegramMessage(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return {
      sent: false,
      reason:
        "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set. Check .env.local is in the same folder as package.json, has both lines, and that you restarted the server after saving it.",
    };
  }

  const payload = JSON.stringify({ chat_id: chatId, text });

  try {
    const data = await new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: "api.telegram.org",
          path: `/bot${token}/sendMessage`,
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Content-Length": Buffer.byteLength(payload),
          },
          lookup: lookupIpv4,
          timeout: 8000,
        },
        (res) => {
          let body = "";
          res.on("data", (chunk) => (body += chunk));
          res.on("end", () => {
            try {
              resolve(JSON.parse(body));
            } catch {
              resolve({});
            }
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error("Timed out after 8s")));
      req.on("error", reject);
      req.write(payload);
      req.end();
    });

    if (!data.ok) {
      const reason = `Telegram rejected it: "${data.description || "unknown"}". ` +
        (String(data.description).includes("chat not found")
          ? "Your TELEGRAM_CHAT_ID is wrong. It must be the number inside \"chat\":{\"id\": ...} from getUpdates, not the update_id."
          : String(data.description).includes("Unauthorized")
          ? "Your TELEGRAM_BOT_TOKEN is wrong or was revoked. Re-copy it from BotFather."
          : "");
      console.warn("[telegram]", reason);
      return { sent: false, reason };
    }
    return { sent: true };
  } catch (err) {
    const detail = err.code || err.message || err.name;
    const reason = `Could not reach api.telegram.org (${detail}). Check the server's internet connection.`;
    console.warn("[telegram]", reason);
    return { sent: false, reason };
  }
}

export async function notifyNewLead(lead) {
  const text = [
    "🔔 New lead on Wyntek",
    "",
    `👤 ${lead.name}`,
    `✉️ ${lead.email}`,
    lead.need ? `🧭 ${lead.need}` : null,
    "",
    lead.message,
  ]
    .filter((l) => l !== null)
    .join("\n");
  return sendTelegramMessage(text);
}

// Sends a Telegram message when a buyer files a dispute on a script purchase.
export async function notifyNewDispute(dispute) {
  const text = [
    "⚠️ New dispute on Wyntek",
    "",
    `🛒 ${dispute.productTitle}`,
    `✉️ ${dispute.email}`,
    `🏷️ ${dispute.reason}`,
    "",
    dispute.message,
  ].join("\n");
  return sendTelegramMessage(text);
}

// Sends a Telegram message when a buyer replies on an already-filed
// dispute (as opposed to filing a brand new one -- see notifyNewDispute).
export async function notifyDisputeReply(dispute, text) {
  const message = [
    "💬 Buyer replied to a dispute on Wyntek",
    "",
    `🛒 ${dispute.productTitle}`,
    `✉️ ${dispute.email}`,
    "",
    text,
  ].join("\n");
  return sendTelegramMessage(message);
}

export async function notifyNewSale({ productTitle, email, amount }) {
  const text = [
    "💰 New sale on Wyntek",
    "",
    `🛒 ${productTitle || "Script"}`,
    `✉️ ${email || "unknown"}`,
    `₦${Number(amount || 0).toLocaleString("en-NG")}`,
  ].join("\n");
  return sendTelegramMessage(text);
}

// Sends the daily digest (see lib/digest.js for what's included).
export async function notifyDigest(text) {
  return sendTelegramMessage(text);
}

// Hosting subscription events (activated, payment failed, cancelled) --
// see lib/hosting.js. Not throttled like notifyRenderFailure: these are
// real per-buyer billing events, not a flood risk the way render errors
// during an outage can be.
export async function notifyHosting(text) {
  return sendTelegramMessage(text);
}

// Render failures (QUEUE_FULL, a crashed Chromium, a hung render) used to
// only get a console.warn -- invisible unless someone happens to be
// tailing logs at the time. Route them into the same Telegram channel as
// leads/sales/disputes instead, so a customizer traffic spike surfaces
// before a customer has to report it.
//
// Throttled module-wide (not per-reason) since a real outage can produce
// dozens of failures a second -- one alert every few minutes is plenty to
// know something's wrong without flooding the chat.
const RENDER_ALERT_THROTTLE_MS = 5 * 60 * 1000;
let lastRenderAlertAt = 0;

export async function notifyRenderFailure(reason, context = {}) {
  const now = Date.now();
  if (now - lastRenderAlertAt < RENDER_ALERT_THROTTLE_MS) {
    return { sent: false, reason: "Throttled -- an alert was already sent recently." };
  }
  lastRenderAlertAt = now;

  const text = [
    "🖥️ Screenshot renderer trouble on Wyntek",
    "",
    `⚠️ ${reason}`,
    context.templateKey ? `🧩 template: ${context.templateKey}` : null,
    context.url ? `🔗 ${context.url}` : null,
    "",
    "Further failures are muted for 5 minutes to avoid spam.",
  ]
    .filter((l) => l !== null)
    .join("\n");
  return sendTelegramMessage(text);
}
