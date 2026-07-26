import { getProductsPublic, getProductsFull, addProduct } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";
import { revalidatePath } from "next/cache";

export async function GET(request) {
  if (isAuthorized(request)) {
    return Response.json({
      products: await getProductsFull(),
      paystackConfigured: !!process.env.PAYSTACK_SECRET_KEY,
    });
  }
  return Response.json({ products: await getProductsPublic() });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body?.title || !body?.price) {
    return Response.json({ error: "Title and price are required" }, { status: 400 });
  }
  const product = await addProduct(body);
  revalidatePath("/");
  revalidatePath("/store");
  return Response.json({ product }, { status: 201 });
}
