import { promises as fs } from "fs";
import path from "path";
import { getProductsFull, getPurchaseRawByToken, findPurchaseByReference } from "@/lib/products-shop";

const DATA_FILE = path.join(process.cwd(), "data", "disputes.json");

export const DISPUTE_STATUSES = ["open", "resolved"];
export const DISPUTE_REASONS = [
  "File not working",
  "Wrong / missing item",
  "Customization doesn't match what I set up",
  "Paid but never received a link",
  "Refund request",
  "Other",
];

async function readDisputes() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

async function writeDisputes(disputes) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(disputes, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

// Disputes filed before message threads existed only have the old flat
// `message` field, no `messages` array. Normalize on the way out so every
// caller (admin UI, buyer thread view) can always just read `.messages`
// and not special-case old records.
function withMessages(dispute) {
  if (!dispute) return dispute;
  if (Array.isArray(dispute.messages) && dispute.messages.length) return dispute;
  return {
    ...dispute,
    messages: [
      {
        id: `${dispute.id}-original`,
        from: "buyer",
        text: dispute.message,
        createdAt: dispute.createdAt,
      },
    ],
  };
}

export async function getDisputes() {
  const disputes = await readDisputes();
  return disputes.map(withMessages);
}

export async function getDisputeById(id) {
  const disputes = await readDisputes();
  return withMessages(disputes.find((d) => d.id === id) || null);
}

// Public: lets a buyer who has a dispute's download token look up their own
// dispute (and its thread) without any admin auth -- the token is already
// the same secret that gates the download page itself, see
// getPurchaseRawByToken. No token match, no dispute -- never guessable by
// id alone.
export async function getDisputeByToken(token) {
  if (!token) return null;
  const disputes = await readDisputes();
  const found = disputes.find((d) => d.token === token);
  return withMessages(found || null);
}

// Public: filed either from a buyer's download page (has a token), or from
// the general "paid but got nothing" report form (has email/reference
// instead — used when checkout/verify never ran, so no purchase record or
// token exists at all).
export async function addDispute({ token, email, reference, reason, message }) {
  let purchase = null;
  if (token) {
    purchase = await getPurchaseRawByToken(token);
    if (!purchase) {
      return { error: "We couldn't find that purchase. Check your download link and try again." };
    }
  } else if (reference) {
    // May legitimately come back null — that's expected when verify never
    // completed. We still accept the dispute so the admin can reconcile it
    // manually against the Paystack dashboard.
    purchase = await findPurchaseByReference(reference.trim());
  }

  const cleanEmail = String(email || purchase?.email || "").trim().slice(0, 150);
  if (!token && !cleanEmail) {
    return { error: "Please include the email you paid with." };
  }

  const cleanMessage = String(message || "").trim().slice(0, 2000);
  if (!cleanMessage) {
    return { error: "Please describe the issue." };
  }
  const cleanReason = DISPUTE_REASONS.includes(reason) ? reason : "Other";

  let productTitle = "Deleted script";
  if (purchase) {
    const products = await getProductsFull();
    const product = products.find((p) => p.id === purchase.productId);
    productTitle = product?.title || productTitle;
  } else if (reference) {
    productTitle = `Unmatched payment (ref: ${reference.trim()})`;
  } else {
    productTitle = "Unknown purchase";
  }

  const disputes = await readDisputes();
  const now = new Date().toISOString();
  const dispute = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    purchaseId: purchase?.id || null,
    productId: purchase?.productId || null,
    productTitle,
    token: purchase?.token || token || null,
    email: cleanEmail,
    reference: purchase?.reference || String(reference || "").trim().slice(0, 100),
    reason: cleanReason,
    message: cleanMessage,
    messages: [{ id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}-msg`, from: "buyer", text: cleanMessage, createdAt: now }],
    status: "open",
    read: false,
    createdAt: now,
    updatedAt: now,
  };
  disputes.unshift(dispute);
  await writeDisputes(disputes);
  return { dispute };
}

// Admin: update status/read state, optionally with a private resolution note
export async function updateDispute(id, patch) {
  const disputes = await readDisputes();
  const index = disputes.findIndex((d) => d.id === id);
  if (index === -1) return null;
  if (DISPUTE_STATUSES.includes(patch.status)) disputes[index].status = patch.status;
  if (typeof patch.read === "boolean") disputes[index].read = patch.read;
  if (typeof patch.resolutionNote === "string") {
    disputes[index].resolutionNote = patch.resolutionNote.trim().slice(0, 500);
  }
  await writeDisputes(disputes);
  return disputes[index];
}

// Appends one message to a dispute's thread. `from` is "buyer" or "admin"
// -- callers (the API route) are responsible for having already verified
// which one is actually talking (token match for a buyer, isAuthorized()
// for admin) before calling this.
export async function addDisputeMessage(id, { from, text }) {
  const cleanText = String(text || "").trim().slice(0, 2000);
  if (!cleanText) return { error: "Message can't be empty." };
  if (from !== "buyer" && from !== "admin") return { error: "Invalid sender." };

  const disputes = await readDisputes();
  const index = disputes.findIndex((d) => d.id === id);
  if (index === -1) return { error: "Dispute not found." };

  if (!Array.isArray(disputes[index].messages)) {
    // Upgrading an old flat-message record to a thread for the first time.
    disputes[index].messages = [
      { id: `${id}-original`, from: "buyer", text: disputes[index].message, createdAt: disputes[index].createdAt },
    ];
  }

  const now = new Date().toISOString();
  const message = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    from,
    text: cleanText,
    createdAt: now,
  };
  disputes[index].messages.push(message);
  disputes[index].updatedAt = now;
  // A buyer replying re-opens the dispute (and marks it unread again for
  // the admin) even if it had been marked resolved -- an admin reply never
  // changes status on its own; resolving stays an explicit separate action.
  if (from === "buyer") {
    disputes[index].status = "open";
    disputes[index].read = false;
  }

  await writeDisputes(disputes);
  return { dispute: disputes[index], message };
}

export async function deleteDispute(id) {
  const disputes = await readDisputes();
  const next = disputes.filter((d) => d.id !== id);
  if (next.length === disputes.length) return false;
  await writeDisputes(next);
  return true;
}
