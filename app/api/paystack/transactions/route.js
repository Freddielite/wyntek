import { listTransactions } from "@/lib/paystack";
import { isAuthorized } from "@/lib/projects";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const status = searchParams.get("status") || "";

  try {
    const result = await listTransactions({ page, perPage: 10, status });
    return Response.json(result);
  } catch (err) {
    if (err.code === "NO_SECRET") {
      return Response.json({ error: "PAYSTACK_SECRET_KEY is not set." }, { status: 400 });
    }
    console.warn("[paystack] list transactions failed:", err.message);
    return Response.json({ error: "Could not reach Paystack." }, { status: 502 });
  }
}
