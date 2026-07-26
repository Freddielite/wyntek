import { promises as fs } from "fs";
import path from "path";
import { getInvoices } from "@/lib/invoices";
import { generateInvoiceHtml } from "@/lib/invoice-html";
import { isAuthorized } from "@/lib/projects";
import { getSite } from "@/lib/site";

export async function GET(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const invoices = await getInvoices();
  const invoice = invoices.find((i) => i.id === id);
  if (!invoice) return Response.json({ error: "Not found" }, { status: 404 });

  let logoDataUri = "";
  try {
    const logo = await fs.readFile(path.join(process.cwd(), "public", "logo.webp"));
    logoDataUri = `data:image/webp;base64,${logo.toString("base64")}`;
  } catch {}

  const site = await getSite();
  const html = generateInvoiceHtml(invoice, logoDataUri, site);
  const safeNumber = invoice.number.replace(/[^a-zA-Z0-9-_]/g, "_");
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="invoice-${safeNumber}.html"`,
    },
  });
}
