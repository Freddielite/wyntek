import { promises as fs } from "fs";
import os from "os";
import path from "path";
import http from "http";
import crypto from "crypto";
import JSZip from "jszip";
import { FILES_DIR } from "@/lib/products-shop";
import { isAuthorized } from "@/lib/projects";
import { renderUrlScreenshot } from "@/lib/screenshot";

const MIME = {
  ".html": "text/html", ".htm": "text/html", ".css": "text/css",
  ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf",
};

// Serve a directory over http on a random loopback port. Returns { origin, close }.
async function serveDir(root) {
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent(new URL(req.url, "http://x").pathname);
      // Prevent path traversal: resolve and confirm it stays under root.
      const filePath = path.join(root, urlPath);
      if (!filePath.startsWith(root)) { res.writeHead(403); return res.end(); }
      let target = filePath;
      const stat = await fs.stat(target).catch(() => null);
      if (stat && stat.isDirectory()) target = path.join(target, "index.html");
      const buf = await fs.readFile(target).catch(() => null);
      if (!buf) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream" });
      res.end(buf);
    } catch {
      res.writeHead(500); res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  return { origin: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const fileName = String(body?.file || "").replace(/[^a-zA-Z0-9._-]/g, "");
  const entry = String(body?.entry || "");
  if (!fileName || !fileName.endsWith(".zip")) {
    return Response.json({ error: "No script file given" }, { status: 400 });
  }
  if (!entry || !/\.html?$/i.test(entry) || entry.includes("..")) {
    return Response.json({ error: "Pick a valid .html page to capture." }, { status: 400 });
  }

  let buffer;
  try {
    buffer = await fs.readFile(path.join(FILES_DIR, fileName));
  } catch {
    return Response.json({ error: "Script file not found. Re-upload it." }, { status: 404 });
  }

  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    return Response.json({ error: "That file isn't a readable zip." }, { status: 400 });
  }
  if (!zip.files[entry] || zip.files[entry].dir) {
    return Response.json({ error: "That page isn't in the script." }, { status: 400 });
  }

  // Unzip everything to a temp dir so the entry page's relative assets resolve.
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "wyntek-shot-"));
  let serverHandle = null;
  try {
    await Promise.all(
      Object.keys(zip.files).map(async (p) => {
        if (zip.files[p].dir || p.startsWith("__MACOSX/")) return;
        const outPath = path.join(tmpRoot, p);
        if (!outPath.startsWith(tmpRoot)) return; // traversal guard
        await fs.mkdir(path.dirname(outPath), { recursive: true });
        await fs.writeFile(outPath, await zip.files[p].async("nodebuffer"));
      })
    );

    serverHandle = await serveDir(tmpRoot);
    const url = `${serverHandle.origin}/${entry.split("/").map(encodeURIComponent).join("/")}`;

    // fullPage: false -- see the matching note in
    // app/api/preview-screenshot/save/route.js. This image also ends up as
    // a small ScriptCard thumbnail, so it should be a hero/above-the-fold
    // shot, not the entire scrolled page.
    const { buffer: shot } = await renderUrlScreenshot(url, { width: 1280, fullPage: false });
    const name = `script-${Date.now().toString(36)}${crypto.randomBytes(2).toString("hex")}.jpg`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, name), shot);
    return Response.json({ path: `/uploads/${name}` }, { status: 201 });
  } catch (err) {
    console.error("script screenshot failed:", err);
    const msg = String(err?.message || "");
    if (/Could not find (Chrome|browser)|Failed to launch|executablePath/i.test(msg)) {
      return Response.json(
        { error: "The screenshot engine (Chromium) isn't installed. Run \"npx puppeteer browsers install chrome\", then restart." },
        { status: 503 }
      );
    }
    return Response.json({ error: "Couldn't capture that page. Try a different entry file, or upload an image manually." }, { status: 500 });
  } finally {
    if (serverHandle) await serverHandle.close().catch(() => {});
    await fs.rm(tmpRoot, { recursive: true, force: true }).catch(() => {});
  }
}
