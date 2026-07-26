import { promises as fs } from "fs";
import path from "path";
import { getTemplateStrict } from "@/lib/templates";
import { renderTemplateScreenshot } from "@/lib/screenshot";
import { isAuthorized } from "@/lib/projects";

// Admin-only: render a template's DEFAULT homepage (built-in sample content)
// to a JPEG and save it to /public/uploads, returning its path so the admin
// product form can use it as the preview image. This reuses the same headless
// render engine the customizer preview uses.
export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "Wrong password" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const templateKey = body?.templateKey;
  const template = getTemplateStrict(templateKey);
  if (!template) {
    return Response.json({ error: "Unknown template" }, { status: 400 });
  }

  // sanitizeConfig({}) fills in the template's defaults, so this renders the
  // homepage with its built-in sample content (option A).
  const config = template.sanitizeConfig({});

  try {
    // fullPage: false -- this becomes a small product-card thumbnail
    // (ScriptCard / the admin "Add script" preview box), not the
    // scrollable live customizer preview. A full-page shot of a tall
    // homepage, squeezed into that box via object-cover, showed whatever
    // happened to land in the vertical middle of the site rather than the
    // actual top/hero -- this is the "wrong part of the page" bug.
    const { buffer } = await renderTemplateScreenshot({
      templateKey,
      config,
      width: 1280,
      fullPage: false,
    });
    const name = `tpl-${templateKey}-${Date.now().toString(36)}.jpg`;
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    await fs.writeFile(path.join(uploadsDir, name), buffer);
    return Response.json({ path: `/uploads/${name}` }, { status: 201 });
  } catch (err) {
    if (err?.message === "QUEUE_FULL") {
      return Response.json({ error: "Renderer is busy. Try again in a moment." }, { status: 503 });
    }
    console.error("template screenshot save failed:", err);
    // Most common real-world failure: Puppeteer's Chromium isn't installed,
    // so the headless browser can't launch. Detect it and tell the admin
    // exactly how to fix it, instead of a vague "try again".
    const msg = String(err?.message || "");
    const chromeMissing =
      /Could not find (Chrome|browser)|Failed to launch|executablePath|ENOENT.*chrome|browserType\.launch|spawn .*chrome/i.test(msg);
    if (chromeMissing) {
      return Response.json(
        {
          error:
            "The screenshot engine (Chromium) isn't installed on the server. Run \"npx puppeteer browsers install chrome\" in the project folder, then restart. This also powers the customizer preview.",
        },
        { status: 503 }
      );
    }
    return Response.json({ error: "Couldn't generate the image. Try again." }, { status: 500 });
  }
}
