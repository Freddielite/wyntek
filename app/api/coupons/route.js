import { getCoupons, addCoupon } from "@/lib/coupons";
import { isAuthorized } from "@/lib/projects";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  return Response.json({ coupons: await getCoupons() });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const result = await addCoupon(body);
  if (result.error) {
    return Response.json({ error: result.error }, { status: 400 });
  }
  return Response.json({ coupon: result.coupon }, { status: 201 });
}
