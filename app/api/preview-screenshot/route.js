import { getTemplateStrict } from "@/lib/templates";
import { renderTemplateScreenshot } from "@/lib/screenshot";
import { rateLimit, getClientIp } from "@/lib/rate-limit";
import { notifyRenderFailure } from "@/lib/notify";

// Each render spins up a real headless-browser tab, so this is much more
// expensive per-request than a typical API route — keep the limit tighter
// than e.g. /api/coupons/check.
export async function POST(request) {
  const ip = getClientIp(request);
  const { limited } = rateLimit(`preview-screenshot:${ip}`, 60, 60 * 1000);
  if (limited) {
    return Response.json({ error: "Too many preview requests. Slow down a little." }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });

  const { templateKey, config, width } = body;
  const template = getTemplateStrict(templateKey);
  if (!template) return Response.json({ error: "Unknown template" }, { status: 400 });

  const safeConfig = template.sanitizeConfig(config || {});

  // The visitor's own viewport width, so the preview reflows the same way
  // their real site will (mobile visitors get the mobile layout, not a
  // shrunk-down desktop screenshot). Clamped so a bad/forged value can't
  // make the renderer do something wasteful or silly.
  const safeWidth = Math.min(Math.max(Number(width) || 1280, 320), 1920);

  try {
    const { buffer, degraded } = await renderTemplateScreenshot({
      templateKey,
      config: safeConfig,
      width: safeWidth,
    });
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "no-store",
        // Fonts/photos hadn't finished loading when this screenshot was
        // taken (slow connection) -- the client uses this to tell the
        // visitor and auto-retry, rather than silently showing an
        // incomplete image with no explanation.
        "X-Preview-Degraded": degraded ? "1" : "0",
      },
    });
  } catch (err) {
    if (err?.message === "QUEUE_FULL") {
      notifyRenderFailure("Preview render queue is full", { templateKey }).catch(() => {});
      return Response.json({ error: "Preview is busy. Try again in a moment." }, { status: 503 });
    }
    console.error("preview-screenshot render failed:", err);
    notifyRenderFailure(`Preview render failed: ${err.message || err}`, { templateKey }).catch(() => {});
    return Response.json({ error: "Couldn't render preview." }, { status: 500 });
  }
}
