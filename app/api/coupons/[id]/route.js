import { updateCoupon, deleteCoupon } from "@/lib/coupons";
import { isAuthorized } from "@/lib/projects";

export async function PATCH(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const coupon = await updateCoupon(id, body);
  if (!coupon) {
    return Response.json({ error: "Coupon not found" }, { status: 404 });
  }
  return Response.json({ coupon });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteCoupon(id);
  if (!removed) {
    return Response.json({ error: "Coupon not found" }, { status: 404 });
  }
  return Response.json({ ok: true });
}
