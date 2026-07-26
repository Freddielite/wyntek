import { promises as fs } from "fs";
import path from "path";
import JSZip from "jszip";
import { FILES_DIR } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";

// Admin-only: given an already-uploaded script zip (its stored filename),
// return the list of .html files inside it so the admin can pick which one
// is the homepage to screenshot. Sorted so likely entry points come first.
export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const fileName = String(body?.file || "").replace(/[^a-zA-Z0-9._-]/g, "");
  if (!fileName || !fileName.endsWith(".zip")) {
    return Response.json({ error: "No script file given" }, { status: 400 });
  }

  const zipPath = path.join(FILES_DIR, fileName);
  let buffer;
  try {
    buffer = await fs.readFile(zipPath);
  } catch {
    return Response.json({ error: "Script file not found. Re-upload it." }, { status: 404 });
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return Response.json({ error: "That file isn't a readable zip." }, { status: 400 });
  }

  const htmlFiles = Object.keys(zip.files).filter(
    (p) => !zip.files[p].dir && /\.html?$/i.test(p) && !p.startsWith("__MACOSX/")
  );

  // Rank likely homepages first: root index.html, then shallower paths, then
  // names containing "index"/"home".
  const score = (p) => {
    const depth = p.split("/").length;
    const base = p.split("/").pop().toLowerCase();
    let s = depth * 10;
    if (base === "index.html" || base === "index.htm") s -= 100;
    else if (/^(home|main)\.html?$/.test(base)) s -= 50;
    else if (base.includes("index")) s -= 20;
    return s;
  };
  htmlFiles.sort((a, b) => score(a) - score(b));

  return Response.json({ entries: htmlFiles });
}
