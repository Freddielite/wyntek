import { revalidatePath } from "next/cache";
import { getSite, saveSite } from "@/lib/site";
import { isAuthorized } from "@/lib/projects";

export async function GET() {
  return Response.json({ site: await getSite() });
}

export async function PUT(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });
  const site = await saveSite(body);
  revalidatePath("/");
  return Response.json({ site });
}
