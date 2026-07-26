import { promises as fs } from "fs";
import path from "path";
import JSZip from "jszip";
import { isAuthorized } from "@/lib/projects";

async function addDir(zip, dirPath, zipPath) {
  let entries = [];
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isFile()) {
      zip.file(`${zipPath}/${entry.name}`, await fs.readFile(full));
    }
  }
}

export async function GET(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const zip = new JSZip();
  await addDir(zip, path.join(process.cwd(), "data"), "data");
  await addDir(zip, path.join(process.cwd(), "public", "uploads"), "uploads");
  await addDir(zip, path.join(process.cwd(), "data", "product-files"), "product-files");
  zip.file(
    "README.txt",
    [
      `Wyntek site backup - ${new Date().toISOString()}`,
      "",
      "To restore: copy the contents of data/ into the project's data/ folder,",
      "and the contents of uploads/ into public/uploads/, then restart the server.",
    ].join("\n")
  );

  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="wyntek-backup-${stamp}.zip"`,
    },
  });
}
