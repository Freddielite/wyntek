import { computeTotals } from "./invoices";

const SYMBOLS = { NGN: "₦", USD: "$", EUR: "€", GBP: "£" };

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function fmt(n, cur) {
  return `${SYMBOLS[cur] || ""}${Number(n).toLocaleString("en-NG", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

// Writes emails in a form Cloudflare's email-obfuscation cannot detect,
// so invoices downloaded through a tunnel/proxy keep the real address.
function safeEmail(email) {
  if (!email || !email.includes("@")) return esc(email);
  const [local, domain] = email.split("@");
  return `${esc(local)}<!-- -->&#64;<!-- -->${esc(domain)}`;
}

function fmtDate(iso) {
  if (!iso) return "n/a";
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d)) return esc(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function generateInvoiceHtml(inv, logoDataUri, site = {}) {
  const contactPhone = site.phone || "+234 813 389 5222";
  const contactEmail = site.email || "wynteknologies@gmail.com";
  const { subtotal, balance } = computeTotals(inv);
  const cur = inv.currency;
  const isQuote = inv.kind === "quote";
  const docLabel = isQuote ? "QUOTATION" : "INVOICE";
  const chip = isQuote
    ? inv.status === "accepted"
      ? { text: "ACCEPTED", color: "var(--green)", glow: "rgba(47,191,113,.25)" }
      : inv.status === "declined"
      ? { text: "DECLINED", color: "#8aa2b8", glow: "rgba(138,162,184,.25)" }
      : { text: "AWAITING YOUR RESPONSE", color: "#7dd3fc", glow: "rgba(125,211,252,.25)" }
    : inv.status === "paid"
    ? { text: "PAID", color: "var(--green)", glow: "rgba(47,191,113,.25)" }
    : { text: "AWAITING PAYMENT", color: "#f5b942", glow: "rgba(245,185,66,.25)" };

  const itemRows = inv.items
    .map(
      (it, i) => `
      <tr>
        <td class="idx">${String(i + 1).padStart(2, "0")}</td>
        <td class="desc">${esc(it.desc)}</td>
        <td class="amt">${fmt(it.amount, cur)}</td>
      </tr>`
    )
    .join("");

  const totalRows = [
    `<tr><td>Subtotal</td><td>${fmt(subtotal, cur)}</td></tr>`,
    inv.discount > 0 ? `<tr><td>Discount</td><td>−${fmt(inv.discount, cur)}</td></tr>` : "",
    inv.deposit > 0 ? `<tr><td>Deposit paid</td><td>−${fmt(inv.deposit, cur)}</td></tr>` : "",
    `<tr class="grand"><td>${isQuote ? "Quoted total" : inv.deposit > 0 ? "Balance due" : "Total due"}</td><td>${fmt(balance, cur)}</td></tr>`,
  ].join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${isQuote ? "Quotation" : "Invoice"} ${esc(inv.number)} | Wyntek Technologies</title>
<style>
  :root{
    --ink-950:#081c33; --ink-900:#0b2440; --ink-800:#123356;
    --paper:#f5f8fb; --line:#dde7f0; --line-strong:#c3d4e3;
    --accent:#0e93cf; --accent-deep:#0b6ea8; --indigo:#23306b;
    --green:#2fbf71; --muted:#52708c;
  }
  *{margin:0;padding:0;box-sizing:border-box}
  body{
    font-family:Arial,Helvetica,sans-serif;color:var(--ink-900);
    background:
      radial-gradient(640px 420px at 8% 0%, rgba(14,147,207,.10), transparent 62%),
      radial-gradient(720px 480px at 94% 10%, rgba(99,102,241,.10), transparent 62%),
      var(--paper);
    padding:44px 20px;
  }
  .mono{font-family:'Courier New',ui-monospace,monospace;letter-spacing:.14em}
  .sheet{
    max-width:820px;margin:0 auto;background:#fff;border:1px solid var(--line);
    border-radius:18px;overflow:hidden;
    box-shadow:0 30px 70px -40px rgba(11,36,64,.45);
  }
  .head{
    background:linear-gradient(120deg,var(--ink-950) 0%,var(--ink-800) 48%,var(--indigo) 100%);
    background-image:radial-gradient(rgba(255,255,255,.13) 1px,transparent 1px),
      linear-gradient(120deg,var(--ink-950) 0%,var(--ink-800) 48%,var(--indigo) 100%);
    background-size:18px 18px,auto;
    color:#fff;padding:36px 44px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap;
  }
  .brand{display:flex;align-items:center;gap:18px}
  .logo{width:86px;height:86px;background:#fff;border-radius:18px;display:flex;align-items:center;justify-content:center}
  .logo img{width:70px;height:70px;object-fit:contain}
  .brand h1{font-size:22px;letter-spacing:.5px}
  .brand .tag{font-size:10px;color:#7dd3fc;margin-top:4px}
  .invno{text-align:right}
  .invno .label{font-size:11px;color:rgba(255,255,255,.65)}
  .invno .num{font-size:20px;font-weight:bold;margin-top:4px}
  .status{
    display:inline-flex;align-items:center;gap:7px;margin-top:10px;
    border:1px solid rgba(255,255,255,.3);border-radius:999px;padding:5px 13px;font-size:10px;
  }
  .dot{width:8px;height:8px;border-radius:50%;background:${chip.color};
    box-shadow:0 0 0 3px ${chip.glow}}
  .meta{display:flex;flex-wrap:wrap;gap:28px;padding:30px 44px;border-bottom:1px solid var(--line)}
  .meta .block{min-width:150px}
  .meta .label{font-size:10px;color:var(--muted);margin-bottom:7px}
  .meta .value{font-size:14px;font-weight:bold;line-height:1.5}
  .meta .value .sub{font-weight:normal;color:var(--muted);font-size:12.5px}
  table.items{width:100%;border-collapse:collapse}
  table.items th{
    text-align:left;font-size:10px;color:var(--muted);font-weight:normal;
    padding:16px 44px;border-bottom:1px solid var(--line);
    font-family:'Courier New',monospace;letter-spacing:.14em;
  }
  table.items td{padding:17px 44px;border-bottom:1px solid var(--line);font-size:14px;vertical-align:top}
  table.items .idx{width:60px;color:var(--accent-deep);font-family:'Courier New',monospace;font-size:12px}
  table.items .amt,table.items th.amt{text-align:right;white-space:nowrap;font-weight:bold}
  .totals{display:flex;justify-content:flex-end;padding:10px 44px 6px}
  .totals table{border-collapse:collapse;min-width:300px}
  .totals td{padding:9px 0;font-size:14px;color:var(--muted)}
  .totals td:last-child{text-align:right;color:var(--ink-900);font-weight:bold;padding-left:48px}
  .totals .grand td{
    border-top:2px solid var(--ink-900);font-size:17px;color:var(--ink-900);font-weight:bold;padding-top:13px;
  }
  .totals .grand td:last-child{color:var(--accent-deep)}
  .panels{display:flex;gap:16px;flex-wrap:wrap;padding:26px 44px 8px}
  .panel{
    flex:1;min-width:240px;background:var(--paper);border:1px solid var(--line);
    border-radius:12px;padding:18px 20px;
  }
  .panel .label{font-size:10px;color:var(--muted);margin-bottom:9px}
  .panel .body{font-size:13px;line-height:1.7;white-space:pre-wrap}
  .foot{
    display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;
    padding:26px 44px 32px;color:var(--muted);font-size:11px;
  }
  .foot .contact{display:flex;gap:18px;flex-wrap:wrap}
  .foot .pulse{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--green);
    box-shadow:0 0 0 3px rgba(47,191,113,.2);margin-right:8px;vertical-align:1px}
  .printbar{max-width:820px;margin:0 auto 16px;text-align:right}
  .printbar button{
    font-family:inherit;font-size:13px;font-weight:bold;color:#fff;border:none;cursor:pointer;
    background:linear-gradient(120deg,var(--accent-deep),#6366f1);border-radius:999px;padding:11px 24px;
  }
  @media print{
    body{background:#fff;padding:0}
    .sheet{border:none;border-radius:0;box-shadow:none;max-width:none}
    .printbar{display:none}
    .head{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .dot,.pulse{-webkit-print-color-adjust:exact;print-color-adjust:exact}
  }
  @media (max-width:640px){
    .head,.meta,table.items th,table.items td,.totals,.panels,.foot{padding-left:22px;padding-right:22px}
  }
</style>
</head>
<body>
  <div class="printbar"><button onclick="window.print()">Print / Save as PDF</button></div>
  <div class="sheet">
    <div class="head">
      <div class="brand">
        <div class="logo"><img src="${logoDataUri}" alt="Wyntek Technologies"></div>
        <div>
          <h1>WYNTEK</h1>
          <div class="tag mono">TECHNOLOGIES</div>
        </div>
      </div>
      <div class="invno">
        <div class="label mono">${docLabel}</div>
        <div class="num">${esc(inv.number)}</div>
        <div class="status mono"><span class="dot"></span>${chip.text}</div>
      </div>
    </div>

    <div class="meta">
      <div class="block">
        <div class="label mono">BILLED TO</div>
        <div class="value">${esc(inv.client)}
          ${inv.email || inv.phone ? `<div class="sub">${safeEmail(inv.email)}${inv.email && inv.phone ? "<br>" : ""}${esc(inv.phone)}</div>` : ""}
        </div>
      </div>
      <div class="block">
        <div class="label mono">ISSUE DATE</div>
        <div class="value">${fmtDate(inv.date)}</div>
      </div>
      <div class="block">
        <div class="label mono">${isQuote ? "VALID UNTIL" : "DUE DATE"}</div>
        <div class="value">${fmtDate(inv.dueDate)}</div>
      </div>
      <div class="block">
        <div class="label mono">FROM</div>
        <div class="value">Wyntek Technologies
          <div class="sub">Websites · Networking · Security</div>
        </div>
      </div>
    </div>

    <table class="items">
      <thead>
        <tr><th class="mono">NO</th><th class="mono">DESCRIPTION</th><th class="mono amt">AMOUNT</th></tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <div class="totals"><table>${totalRows}</table></div>

    <div class="panels">
      ${inv.paymentDetails ? `<div class="panel"><div class="label mono">PAYMENT DETAILS</div><div class="body">${esc(inv.paymentDetails)}</div></div>` : ""}
      ${inv.notes ? `<div class="panel"><div class="label mono">NOTES</div><div class="body">${esc(inv.notes)}</div></div>` : ""}
    </div>

    <div class="foot">
      <div><span class="pulse"></span>Thank you for building with Wyntek.</div>
      <div class="contact mono">
        <span>${esc(contactPhone)}</span>
        <span>${safeEmail(contactEmail)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}
