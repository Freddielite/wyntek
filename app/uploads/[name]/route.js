// Serves files from public/uploads at request time.
// Next.js only serves public/ files that existed at build time, so images
// uploaded through the dashboard after a build would 404 without this.
// Build-time files are still served statically; this route catches the rest.
import { promises as fs } from "fs";
import path from "path";

const TYPES = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function GET(_request, { params }) {
  const { name } = await params;
  if (!/^[a-zA-Z0-9._-]+$/.test(name) || name.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const type = TYPES[path.extname(name).toLowerCase()];
  if (!type) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const buffer = await fs.readFile(path.join(process.cwd(), "public", "uploads", name));
    return new Response(buffer, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
