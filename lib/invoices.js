import { promises as fs } from "fs";
import path from "path";

const DATA_FILE = path.join(process.cwd(), "data", "invoices.json");

export async function getInvoices() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const items = JSON.parse(raw);
    if (!Array.isArray(items)) return [];
    return items.map((i) => ({ kind: "invoice", quoteId: "", ...i }));
  } catch {
    return [];
  }
}

async function write(items) {
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(items, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

const CURRENCIES = ["NGN", "USD", "EUR", "GBP"];
const INVOICE_STATUSES = ["paid", "unpaid"];
const QUOTE_STATUSES = ["sent", "accepted", "declined"];

function toAmount(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0;
}

function sanitize(input) {
  const kind = input.kind === "quote" ? "quote" : "invoice";
  const validStatuses = kind === "quote" ? QUOTE_STATUSES : INVOICE_STATUSES;
  const items = (Array.isArray(input.items) ? input.items : [])
    .map((it) => ({
      desc: String(it.desc || "").trim().slice(0, 200),
      amount: toAmount(it.amount),
    }))
    .filter((it) => it.desc)
    .slice(0, 20);

  return {
    kind,
    leadId: String(input.leadId || "").trim().slice(0, 40),
    quoteId: String(input.quoteId || "").trim().slice(0, 40),
    number: String(input.number || "").trim().slice(0, 40),
    client: String(input.client || "").trim().slice(0, 100),
    email: String(input.email || "").trim().slice(0, 150),
    phone: String(input.phone || "").trim().slice(0, 40),
    date: String(input.date || "").slice(0, 10),
    dueDate: String(input.dueDate || "").slice(0, 10),
    currency: CURRENCIES.includes(input.currency) ? input.currency : "NGN",
    items,
    discount: toAmount(input.discount),
    deposit: toAmount(input.deposit),
    paymentDetails: String(input.paymentDetails || "").trim().slice(0, 600),
    notes: String(input.notes || "").trim().slice(0, 600),
    status: validStatuses.includes(input.status) ? input.status : validStatuses[kind === "quote" ? 0 : 1],
  };
}

export function computeTotals(inv) {
  const subtotal = inv.items.reduce((s, it) => s + it.amount, 0);
  const balance = Math.max(0, subtotal - inv.discount - inv.deposit);
  return { subtotal, balance };
}

export async function addInvoice(input) {
  const items = await getInvoices();
  const invoice = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    ...sanitize(input),
  };
  items.unshift(invoice);
  await write(items);
  return invoice;
}

export async function updateInvoice(id, input) {
  const items = await getInvoices();
  const i = items.findIndex((t) => t.id === id);
  if (i === -1) return null;
  items[i] = { id, createdAt: items[i].createdAt, ...sanitize(input) };
  await write(items);
  return items[i];
}

export async function patchInvoice(id, patch) {
  const items = await getInvoices();
  const i = items.findIndex((t) => t.id === id);
  if (i === -1) return null;
  const allowed = items[i].kind === "quote" ? QUOTE_STATUSES : INVOICE_STATUSES;
  if (allowed.includes(patch.status)) items[i].status = patch.status;
  await write(items);
  return items[i];
}

export async function deleteInvoice(id) {
  const items = await getInvoices();
  const next = items.filter((t) => t.id !== id);
  if (next.length === items.length) return false;
  await write(next);
  return true;
}
