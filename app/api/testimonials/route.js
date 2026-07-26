import { revalidatePath } from "next/cache";
import { getTestimonials, addTestimonial } from "@/lib/testimonials";
import { isAuthorized } from "@/lib/projects";

export async function GET() {
  return Response.json({ testimonials: await getTestimonials() });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body?.name || !body?.quote) {
    return Response.json({ error: "Name and quote are required" }, { status: 400 });
  }
  const item = await addTestimonial(body);
  revalidatePath("/");
  return Response.json({ testimonial: item }, { status: 201 });
}
