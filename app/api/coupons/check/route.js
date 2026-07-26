import { checkCoupon } from "@/lib/coupons";
import { getProductsFull } from "@/lib/products-shop";
import { rateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request) {
  // This endpoint is intentionally public (used at checkout), but without a
  // limit it can be used to script through a wordlist of common coupon
  // codes. Cap it per-IP rather than leaving it unthrottled.
  const ip = getClientIp(request);
  const { limited } = rateLimit(`coupon-check:${ip}`, 30, 60 * 1000);
  if (limited) {
    return Response.json({ valid: false, error: "Too many attempts. Try again shortly." }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const { code, productId } = body || {};
  const products = await getProductsFull();
  const product = products.find((p) => p.id === productId);
  if (!product) {
    return Response.json({ valid: false, error: "Product not found." }, { status: 404 });
  }
  const result = await checkCoupon(code, product.price);
  return Response.json(result);
}
