import path from "path";
import { promises as fs } from "fs";
import { resolveTemplate } from "@/lib/templates";
import { configJs, siteJs } from "@/lib/customizer";

/*
 * Renders the actual template server-side in a headless browser and hands
 * back a screenshot (a plain image) instead of ever sending the template's
 * HTML/CSS/JS to the visitor's browser. An image has no view-source, no
 * inspectable DOM, and nothing to `curl` and reuse — this is a genuinely
 * different (and stronger) posture than watermarking/rate-limiting a live
 * iframe preview, at the cost of the preview no longer being a "real" page
 * the visitor's browser rendered (it's a picture of one we rendered).
 *
 * Trade-off going in: every keystroke in the customizer triggers a new
 * headless-browser render, which is CPU/memory heavy and takes noticeably
 * longer than an instant iframe repaint. See the debounce + concurrency
 * cap below and in app/api/preview-screenshot/route.js.
 *
 * Real fonts and real photos load over the network on every render (Google
 * Fonts, whatever image host a URL points to). That's a genuine trade-off:
 * it means render time depends partly on servers we don't control. The
 * fixes below are about making that dependency bounded and self-healing —
 * fast in the normal case, and guaranteed to fail cleanly within a few
 * seconds instead of ever hanging toward a platform-level timeout — not
 * about removing real content from the preview.
 */

let browserPromise = null;

// Pre-warm on module load so the *first* real preview request doesn't pay
// the full Chromium cold-start cost. Best-effort: any failure here is
// swallowed and simply retried by the first real getBrowser() call.
function prewarmBrowser() {
  getBrowser().catch(() => {});
}

async function getBrowser() {
  if (browserPromise) return browserPromise;
  const launching = (async () => {
    // Lazy import: keeps puppeteer out of the bundle for anything that
    // doesn't need it, and out of environments where it isn't installed.
    const puppeteer = await import("puppeteer");
    const browser = await puppeteer.default.launch({
      // Same override as worker/render.js: lets a system browser stand in
      // for Puppeteer's own Chromium download when that download is
      // blocked/throttled (e.g. behind a VPN). No-op when unset.
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
      timeout: 10000, // fail fast instead of hanging if Chrome can't start
    });
    browser.on("disconnected", () => {
      // Chromium can crash/get killed under memory pressure — make sure the
      // next request launches a fresh instance instead of hanging forever,
      // and drop any pooled pages since they're dead along with it.
      browserPromise = null;
      pagePool.length = 0;
    });
    return browser;
  })();

  browserPromise = launching;
  try {
    return await launching;
  } catch (err) {
    // This was the actual bug: if launch() ever failed, browserPromise
    // stayed set to the rejected promise forever, so every request after
    // the first failure kept failing too, permanently, until a restart.
    // Clear it so the very next request gets a fresh launch attempt.
    if (browserPromise === launching) browserPromise = null;
    throw err;
  }
}

prewarmBrowser();

// A headless render is expensive (each one spins up a real browser tab).
// Cap how many run at once so a burst of rapid edits — or an attacker —
// can't spin up unbounded Chromium tabs and take the server down.
const MAX_CONCURRENT_RENDERS = 4;
let activeRenders = 0;
const waitQueue = [];

async function acquireSlot() {
  if (activeRenders < MAX_CONCURRENT_RENDERS) {
    activeRenders += 1;
    return;
  }
  if (waitQueue.length >= 20) {
    throw new Error("QUEUE_FULL");
  }
  await new Promise((resolve) => waitQueue.push(resolve));
  activeRenders += 1;
}

function releaseSlot() {
  activeRenders -= 1;
  const next = waitQueue.shift();
  if (next) next();
}

// Page pool: opening/closing a fresh tab on every single keystroke is a
// meaningful chunk of the per-render cost on top of the render itself.
// Keep a small set of already-open, blank-reset pages around and hand them
// out instead — same concurrency cap as above, just reused rather than
// torn down each time.
const pagePool = [];

async function checkoutPage() {
  const browser = await getBrowser();
  let page = pagePool.pop();
  if (page && page.isClosed()) page = null;
  if (!page) {
    page = await browser.newPage();
  }
  return page;
}

async function checkinPage(page) {
  if (!page || page.isClosed()) return;
  try {
    // Reset to a blank slate so the next render doesn't inherit anything
    // (event listeners, timers, localStorage writes) from the last one.
    await page.goto("about:blank");
    if (pagePool.length < MAX_CONCURRENT_RENDERS) {
      pagePool.push(page);
      return;
    }
  } catch {
    // Fall through to closing it if the reset itself failed.
  }
  await page.close().catch(() => {});
}

export async function buildStandaloneHtml(template, config) {
  const read = (name) => fs.readFile(path.join(template.coreDir, name), "utf8");

  const [html, css, appJs, dataJs] = await Promise.all([
    read("index.html"),
    read("style.css"),
    read("app.js"),
    read(template.demoDataFile),
  ]);

  // Inline everything into one self-contained document so there's no
  // relative-file resolution to worry about (no server, no base URL — this
  // never touches disk or network once it's a string in memory). Real fonts
  // and real photos still load over the network at render time, same as
  // they will for an actual site visitor.
  // app.js's boot check (see wyntekBootAndRender) treats a missing
  // WYNTEK_SITE_ID as a stripped/unlicensed copy and shows the "This copy
  // isn't licensed" screen instead of the site. That check exists for real
  // downloaded copies, not for this in-memory preview render -- so give it
  // a non-empty siteId and *no* apiBase, which makes app.js take its normal
  // "not yet provisioned / offline" path and render immediately with the
  // config/data we just inlined, instead of trying to fetch anything.
  const doc = html
    .replace(/<link[^>]*rel=["']stylesheet["'][^>]*href=["']style\.css["'][^>]*>/i, `<style>${css}</style>`)
    .replace(/<script[^>]*src=["']site\.js["'][^>]*><\/script>/i, `<script>${siteJs("preview")}</script>`)
    .replace(/<script[^>]*src=["']config\.js["'][^>]*><\/script>/i, `<script>${configJs(config)}</script>`)
    .replace(
      new RegExp(`<script[^>]*src=["']${template.demoDataFile}["'][^>]*></script>`, "i"),
      `<script>${dataJs}</script>`
    )
    .replace(/<script[^>]*src=["']app\.js["'][^>]*><\/script>/i, `<script>${appJs}</script>`);

  return doc;
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * @param {object} opts
 * @param {string} opts.templateKey
 * @param {object} opts.config - already sanitized (see sanitizeConfig)
 * @param {number} [opts.width]
 * @returns {Promise<{buffer: Buffer, degraded: boolean}>} JPEG bytes, and
 *   whether fonts/photos hadn't finished loading when the screenshot was
 *   taken (so the caller can tell the visitor and retry).
 */
async function renderTemplateScreenshotInProcess({ templateKey, config, width = 1280, fullPage = true }) {
  const template = resolveTemplate(templateKey);
  const html = await buildStandaloneHtml(template, config);

  await acquireSlot();
  try {
    // A hard ceiling on the whole render, independent of any individual
    // step's own timeout. This is what actually guarantees we never
    // approach a platform-level cutoff (e.g. a tunnel/proxy's own timeout)
    // regardless of what's slow -- browser launch, a slow font/image host,
    // anything. Real content still loads normally within this window; it
    // only kicks in if something is genuinely stuck.
    //
    // The inner task owns its own page's cleanup (rather than the caller),
    // so that even if the outer timeout wins the race, the page still gets
    // closed once its work actually finishes instead of leaking an open tab.
    const task = (async () => {
      const page = await checkoutPage();
      try {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
        // domcontentloaded: the document itself is a string already in
        // memory, not a real navigation, so this resolves almost
        // instantly regardless of network conditions. app.js's render()
        // runs synchronously as part of this step, so all the real
        // config/copy is already on the page at this point.
        await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 5000 });
        // Real fonts and real photos still load over the network from
        // here. `document.readyState === 'complete'` used to be the signal
        // we waited on, but it doesn't reliably cover photos: every photo
        // in these templates is a CSS `background-image` (hero photo via a
        // `--hero-photo` custom property, listing photos via inline
        // `style="background:url(...)"`) applied by app.js *after* the
        // page's own script executes, not a static <img src> present when
        // the document is first parsed -- so `load`/readyState can fire
        // before those bytes have actually been fetched and decoded,
        // producing a screenshot with the layout in place but the photo
        // itself missing. Wait on the actual image resources instead: walk
        // every element's computed `background-image` plus every real
        // <img>, and resolve once each has loaded (or errored -- an image
        // that will never load shouldn't hang the whole render).
        //
        // A single snapshot isn't enough, though: the map view (Leaflet,
        // loaded from a CDN) injects its own tile <img> elements only once
        // its own script has fetched and run -- which hasn't happened yet
        // at the instant this check would otherwise run once, right after
        // the page's synchronous render() call returns. A one-time scan
        // would find zero map images, conclude "nothing to wait for", and
        // let a screenshot of a blank map area through as if it were a
        // complete render. Poll instead: keep re-scanning for newly
        // appeared images/backgrounds until a full pass finds nothing new
        // and nothing still pending, or the same overall bound is hit --
        // so the map either finishes loading before the shot is taken, or
        // the render is correctly marked degraded and the caller retries,
        // rather than confidently shipping an incomplete map.
        let degraded = false;
        try {
          const allLoaded = await page.evaluate(async (waitMs) => {
            function bgUrlsFor(el) {
              const bg = getComputedStyle(el).backgroundImage;
              if (!bg || bg === "none") return [];
              return [...bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)]
                .map((m) => m[1])
                .filter((u) => u && !u.startsWith("data:"));
            }
            const trackedUrls = new Set();
            const trackedImgs = new Set();
            let pendingCount = 0;
            let settledCount = 0;

            function watch(promise) {
              pendingCount += 1;
              promise.then(() => { settledCount += 1; });
            }

            function scan() {
              document.querySelectorAll("*").forEach((el) => {
                bgUrlsFor(el).forEach((url) => {
                  if (trackedUrls.has(url)) return;
                  trackedUrls.add(url);
                  watch(new Promise((res) => {
                    const probe = new Image();
                    probe.onload = res;
                    probe.onerror = res;
                    probe.src = url;
                  }));
                });
              });
              Array.from(document.images).forEach((img) => {
                if (trackedImgs.has(img)) return;
                trackedImgs.add(img);
                watch(
                  img.complete
                    ? Promise.resolve()
                    : new Promise((res) => {
                        img.addEventListener("load", res, { once: true });
                        img.addEventListener("error", res, { once: true });
                      })
                );
              });
            }

            let fontsDone = false;
            const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
            fontsReady.then(() => { fontsDone = true; });

            const deadline = Date.now() + waitMs;
            while (Date.now() < deadline) {
              scan();
              if (pendingCount === settledCount && fontsDone) return true;
              await new Promise((res) => setTimeout(res, 200));
            }
            scan();
            return pendingCount === settledCount && fontsDone;
          }, 6000);
          if (!allLoaded) degraded = true;
        } catch {
          degraded = true;
        }
        const buffer = await page.screenshot({ type: "jpeg", quality: 82, fullPage });
        await checkinPage(page);
        return { buffer, degraded };
      } catch (err) {
        // A page that errored mid-render might be in a bad state — don't
        // recycle it back into the pool, just let it get closed.
        await page.close().catch(() => {});
        throw err;
      }
    })();

    return await withTimeout(task, 15000, "Render timed out");
  } finally {
    releaseSlot();
  }
}

/**
 * Screenshot an already-served page by URL (used for uploaded scripts, whose
 * chosen entry .html is unzipped to a temp dir and served locally). Unlike
 * renderTemplateScreenshot this navigates to a real URL rather than injecting
 * a document string, so a static script's own relative CSS/JS/images load
 * normally. Returns { buffer, degraded }.
 */
async function renderUrlScreenshotInProcess(url, { width = 1280, fullPage = true } = {}) {
  await acquireSlot();
  try {
    const task = (async () => {
      const page = await checkoutPage();
      try {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
        let degraded = false;
        try {
          // networkidle2 gives a static script's own assets time to load.
          await page.goto(url, { waitUntil: "networkidle2", timeout: 8000 });
        } catch {
          degraded = true;
          // Best-effort: still try to shoot whatever rendered.
          try { await page.goto(url, { waitUntil: "domcontentloaded", timeout: 4000 }); } catch {}
        }
        try {
          if (page.evaluate) {
            await page.evaluate(async () => {
              const imgs = [...document.images].filter((i) => !i.complete);
              await Promise.all(
                imgs.map(
                  (img) =>
                    new Promise((res) => {
                      img.addEventListener("load", res, { once: true });
                      img.addEventListener("error", res, { once: true });
                      setTimeout(res, 2500);
                    })
                )
              );
              if (document.fonts) { try { await document.fonts.ready; } catch {} }
            });
          }
        } catch {}
        const buffer = await page.screenshot({ type: "jpeg", quality: 82, fullPage });
        await checkinPage(page);
        return { buffer, degraded };
      } catch (err) {
        await page.close().catch(() => {});
        throw err;
      }
    })();
    return await withTimeout(task, 15000, "Render timed out");
  } finally {
    releaseSlot();
  }
}

/* ------------------------------------------------------------------------
 * Isolation layer: if SCREENSHOT_SERVICE_URL is set, forward every render
 * to the standalone worker process (worker/server.js) instead of running
 * Puppeteer inside the main Next.js server. That's the actual point of
 * item 5 in the handover doc -- a Chromium crash/memory spike then can
 * only take down the worker, never checkout/admin/the storefront.
 *
 * If SCREENSHOT_SERVICE_URL is unset (e.g. local dev, or the worker just
 * isn't deployed yet), this falls straight through to the original
 * in-process implementation above -- so nothing changes unless you opt in
 * by setting the env var and actually running the worker.
 * ------------------------------------------------------------------------ */

const SCREENSHOT_SERVICE_URL = process.env.SCREENSHOT_SERVICE_URL || "";

async function forwardToWorker(pathname, payload) {
  const res = await fetch(`${SCREENSHOT_SERVICE_URL.replace(/\/$/, "")}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    // The worker has its own 15s internal render timeout; give it a little
    // headroom on top of that before we consider the call itself hung.
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok) {
    let errBody = null;
    try { errBody = await res.json(); } catch {}
    if (res.status === 503 || errBody?.error === "QUEUE_FULL") {
      throw new Error("QUEUE_FULL");
    }
    throw new Error(errBody?.error || `Worker returned ${res.status}`);
  }

  const degraded = res.headers.get("x-preview-degraded") === "1";
  const arrayBuffer = await res.arrayBuffer();
  return { buffer: Buffer.from(arrayBuffer), degraded };
}

export async function renderTemplateScreenshot({ templateKey, config, width = 1280, fullPage = true }) {
  if (SCREENSHOT_SERVICE_URL) {
    return forwardToWorker("/render-template", { templateKey, config, width, fullPage });
  }
  return renderTemplateScreenshotInProcess({ templateKey, config, width, fullPage });
}

export async function renderUrlScreenshot(url, { width = 1280, fullPage = true } = {}) {
  if (SCREENSHOT_SERVICE_URL) {
    return forwardToWorker("/render-url", { url, width, fullPage });
  }
  return renderUrlScreenshotInProcess(url, { width, fullPage });
}
