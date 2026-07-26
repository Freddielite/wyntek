import { getDisputes } from "@/lib/disputes";
import { isAuthorized } from "@/lib/projects";
import { toCsv } from "@/lib/csv";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const disputes = await getDisputes();
  const csv = toCsv(
    [
      { label: "Date", value: (d) => d.createdAt },
      { label: "Product", value: (d) => d.productTitle },
      { label: "Email", value: (d) => d.email },
      { label: "Reason", value: (d) => d.reason },
      { label: "Status", value: (d) => d.status },
      { label: "Reference", value: (d) => d.reference },
      { label: "Message", value: (d) => d.message },
      { label: "Resolution note", value: (d) => d.resolutionNote || "" },
    ],
    disputes
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wyntek-disputes-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
