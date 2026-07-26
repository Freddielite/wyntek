import { revalidatePath } from "next/cache";
import { updateProject, deleteProject, isAuthorized } from "@/lib/projects";

export async function PUT(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (!body?.title || !body?.tag) {
    return Response.json({ error: "Title and tag are required" }, { status: 400 });
  }
  const project = await updateProject(id, body);
  if (!project) {
    return Response.json({ error: "Project not found" }, { status: 404 });
  }
  revalidatePath("/");
  return Response.json({ project });
}

export async function DELETE(request, { params }) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const { id } = await params;
  const removed = await deleteProject(id);
  if (!removed) {
    return Response.json({ error: "Project not found" }, { status: 404 });
  }
  revalidatePath("/");
  return Response.json({ ok: true });
}
