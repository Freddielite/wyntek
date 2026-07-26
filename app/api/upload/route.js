import { promises as fs } from "fs";
import path from "path";
import { isAuthorized } from "@/lib/projects";
import { sniffImageType } from "@/lib/image-sniff";

const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return Response.json({ error: "Image must be under 5MB" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffImageType(buffer);
  if (!sniffed) {
    return Response.json({ error: "Only JPG, PNG, WEBP, or GIF images are allowed" }, { status: 400 });
  }
  const { ext } = sniffed;
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, name), buffer);

  return Response.json({ path: `/uploads/${name}` }, { status: 201 });
}
