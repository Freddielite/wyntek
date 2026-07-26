import { updateProduct, deleteProduct } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";
import { revalidatePath } from "next/cache";

export async function PUT(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body?.title || !body?.price) {
    return Response.json({ error: "Title and price are required" }, { status: 400 });
  }
  const product = await updateProduct(id, body);
  if (!product) return Response.json({ error: "Not found" }, { status: 404 });
  revalidatePath("/");
  revalidatePath("/store");
  return Response.json({ product });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteProduct(id);
  if (!removed) return Response.json({ error: "Not found" }, { status: 404 });
  revalidatePath("/");
  revalidatePath("/store");
  return Response.json({ ok: true });
}
