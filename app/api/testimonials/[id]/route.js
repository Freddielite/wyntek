import { revalidatePath } from "next/cache";
import { updateTestimonial, deleteTestimonial } from "@/lib/testimonials";
import { isAuthorized } from "@/lib/projects";

export async function PUT(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body?.name || !body?.quote) {
    return Response.json({ error: "Name and quote are required" }, { status: 400 });
  }
  const item = await updateTestimonial(id, body);
  if (!item) return Response.json({ error: "Not found" }, { status: 404 });
  revalidatePath("/");
  return Response.json({ testimonial: item });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteTestimonial(id);
  if (!removed) return Response.json({ error: "Not found" }, { status: 404 });
  revalidatePath("/");
  return Response.json({ ok: true });
}
