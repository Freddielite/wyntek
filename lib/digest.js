import { getInvoices, computeTotals } from "@/lib/invoices";
import { getDisputes } from "@/lib/disputes";
import { getLeads } from "@/lib/leads";

const STALE_LEAD_DAYS = 3;

function money(n, currency = "NGN") {
  const symbols = { NGN: "₦", USD: "$", EUR: "€", GBP: "£" };
  return `${symbols[currency] || ""}${Number(n).toLocaleString("en-NG", { maximumFractionDigits: 2 })}`;
}

export async function computeDigest() {
  const today = new Date().toISOString().slice(0, 10);
  const staleThreshold = Date.now() - STALE_LEAD_DAYS * 86400000;

  const [invoices, disputes, leads] = await Promise.all([getInvoices(), getDisputes(), getLeads()]);

  const overdueInvoices = invoices.filter(
    (i) => i.kind === "invoice" && i.status === "unpaid" && i.dueDate && i.dueDate < today
  );
  const openDisputes = disputes.filter((d) => d.status === "open");
  const staleLeads = leads.filter(
    (l) => l.status === "new" && new Date(l.createdAt).getTime() < staleThreshold
  );

  const hasAnything = overdueInvoices.length > 0 || openDisputes.length > 0 || staleLeads.length > 0;

  const lines = ["📋 Wyntek daily digest", ""];

  if (!hasAnything) {
    lines.push("All quiet — nothing needs your attention today. 🎉");
  } else {
    if (overdueInvoices.length > 0) {
      lines.push(`🧾 ${overdueInvoices.length} overdue invoice${overdueInvoices.length > 1 ? "s" : ""}:`);
      for (const inv of overdueInvoices.slice(0, 8)) {
        const { balance } = computeTotals(inv);
        lines.push(`  • ${inv.number} — ${inv.client} — ${money(balance, inv.currency)} (due ${inv.dueDate})`);
      }
      if (overdueInvoices.length > 8) lines.push(`  ...and ${overdueInvoices.length - 8} more`);
      lines.push("");
    }
    if (openDisputes.length > 0) {
      lines.push(`⚠️ ${openDisputes.length} open dispute${openDisputes.length > 1 ? "s" : ""}:`);
      for (const d of openDisputes.slice(0, 8)) {
        lines.push(`  • ${d.productTitle} — ${d.reason} — ${d.email}`);
      }
      if (openDisputes.length > 8) lines.push(`  ...and ${openDisputes.length - 8} more`);
      lines.push("");
    }
    if (staleLeads.length > 0) {
      lines.push(`📥 ${staleLeads.length} lead${staleLeads.length > 1 ? "s" : ""} untouched for ${STALE_LEAD_DAYS}+ days:`);
      for (const l of staleLeads.slice(0, 8)) {
        lines.push(`  • ${l.name} — ${l.need || l.email}`);
      }
      if (staleLeads.length > 8) lines.push(`  ...and ${staleLeads.length - 8} more`);
    }
  }

  return {
    text: lines.join("\n").trim(),
    hasAnything,
    counts: { overdueInvoices: overdueInvoices.length, openDisputes: openDisputes.length, staleLeads: staleLeads.length },
  };
}
