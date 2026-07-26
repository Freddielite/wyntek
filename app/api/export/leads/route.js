import { getLeads } from "@/lib/leads";
import { isAuthorized } from "@/lib/projects";
import { toCsv } from "@/lib/csv";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const leads = await getLeads();
  const csv = toCsv(
    [
      { label: "Date", value: (l) => l.createdAt },
      { label: "Name", value: (l) => l.name },
      { label: "Email", value: (l) => l.email },
      { label: "Need", value: (l) => l.need },
      { label: "Status", value: (l) => l.status },
      { label: "Follow up on", value: (l) => l.followUp },
      { label: "Message", value: (l) => l.message },
      { label: "Notes", value: (l) => l.notes },
    ],
    leads
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wyntek-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
