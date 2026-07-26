import { getPreviewUnlocks } from "@/lib/preview-unlocks";
import { isAuthorized } from "@/lib/projects";
import { toCsv } from "@/lib/csv";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const unlocks = await getPreviewUnlocks();
  const csv = toCsv(
    [
      { label: "Date", value: (u) => u.createdAt },
      { label: "Email", value: (u) => u.email },
      { label: "Product ID", value: (u) => u.productId },
      { label: "Template", value: (u) => u.templateKey },
    ],
    unlocks
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wyntek-preview-unlocks-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
