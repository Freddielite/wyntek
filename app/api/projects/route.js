import { revalidatePath } from "next/cache";
import { getProjects, addProject, isAuthorized, usingDefaultPassword } from "@/lib/projects";

export async function GET() {
  const projects = await getProjects();
  return Response.json({ projects, defaultPassword: usingDefaultPassword() });
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body?.title || !body?.tag) {
    return Response.json({ error: "Title and tag are required" }, { status: 400 });
  }
  const project = await addProject(body);
  revalidatePath("/");
  return Response.json({ project }, { status: 201 });
}
