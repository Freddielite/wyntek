import { getPurchases, getProductsFull } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";
import { toCsv } from "@/lib/csv";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const [purchases, products] = await Promise.all([getPurchases(), getProductsFull()]);
  const csv = toCsv(
    [
      { label: "Date", value: (p) => p.createdAt },
      { label: "Product", value: (p) => products.find((x) => x.id === p.productId)?.title || "Deleted script" },
      { label: "Email", value: (p) => p.email },
      { label: "Amount (NGN)", value: (p) => p.amount },
      { label: "Reference", value: (p) => p.reference },
      { label: "Coupon", value: (p) => p.couponCode || "" },
      { label: "Downloads used", value: (p) => p.downloads },
    ],
    purchases
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="wyntek-sales-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
