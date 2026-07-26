import { getPurchases } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  return Response.json({ purchases: await getPurchases() });
}
