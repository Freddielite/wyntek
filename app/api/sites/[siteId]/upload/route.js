import { promises as fs } from "fs";
import path from "path";
import { isSiteAuthorized } from "@/lib/sites";
import { sniffImageType } from "@/lib/image-sniff";
import { corsJson, corsPreflight } from "@/lib/cors";

export function OPTIONS() {
  return corsPreflight();
}

const MAX_SIZE = 5 * 1024 * 1024; // 5MB

export async function POST(request, { params }) {
  const { siteId } = await params;
  if (!(await isSiteAuthorized(request, siteId))) {
    return corsJson({ error: "Wrong password" }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return corsJson({ error: "No file provided" }, { status: 400 });
  }
  if (file.size > MAX_SIZE) {
    return corsJson({ error: "Image must be under 5MB" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sniffed = sniffImageType(buffer);
  if (!sniffed) {
    return corsJson({ error: "Only JPG, PNG, WEBP, or GIF images are allowed" }, { status: 400 });
  }
  const { ext } = sniffed;
  const name = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}${ext}`;
  // siteId is already validated by isSiteAuthorized (must match the strict
  // 12-hex-char pattern for the site to exist at all), so it's safe to use
  // directly in this path -- no traversal characters can survive that check.
  const dir = path.join(process.cwd(), "public", "uploads", "sites", siteId);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, name), buffer);

  return corsJson({ path: `/uploads/sites/${siteId}/${name}` }, { status: 201 });
}
