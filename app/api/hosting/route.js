import { getHostingPriceNgn } from "@/lib/hosting";

export async function GET() {
  return Response.json({
    enabled: Boolean(process.env.PAYSTACK_SECRET_KEY),
    priceNgn: await getHostingPriceNgn(),
  });
}
