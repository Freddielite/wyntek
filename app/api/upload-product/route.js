import { promises as fs } from "fs";
import path from "path";
import { FILES_DIR } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";

const MAX_SIZE = 50 * 1024 * 1024; // 50MB

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }
  if (!file.name?.toLowerCase().endsWith(".zip")) {
    return Response.json({ error: "Script files must be a .zip" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "File must be under 50MB" }, { status: 400 });
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}.zip`;
  await fs.mkdir(FILES_DIR, { recursive: true });
  await fs.writeFile(path.join(FILES_DIR, name), buffer);
  return Response.json({ file: name }, { status: 201 });
}
