import { getInvoices, computeTotals } from "@/lib/invoices";
import { isAuthorized } from "@/lib/projects";
import { toCsv } from "@/lib/csv";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const invoices = await getInvoices();
  const csv = toCsv(
    [
      { label: "Invoice number", value: (i) => i.number },
      { label: "Client", value: (i) => i.client },
      { label: "Email", value: (i) => i.email },
      { label: "Issue date", value: (i) => i.date },
      { label: "Due date", value: (i) => i.dueDate },
      { label: "Currency", value: (i) => i.currency },
      { label: "Status", value: (i) => i.status },
      { label: "Subtotal", value: (i) => computeTotals(i).subtotal },
      { label: "Discount", value: (i) => i.discount },
      { label: "Deposit", value: (i) => i.deposit },
      { label: "Balance", value: (i) => computeTotals(i).balance },
      { label: "Items", value: (i) => i.items.map((it) => `${it.desc} (${it.amount})`).join("; ") },
    ],
    invoices
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wyntek-invoices-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
