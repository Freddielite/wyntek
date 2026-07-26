import path from "path";
import { promises as fs } from "fs";
import { resolveTemplate } from "../lib/templates.js";
import { configJs, siteJs } from "../lib/customizer.js";

/*
 * This file is intentionally a near-copy of the render logic that used to
 * live entirely inside lib/screenshot.js. It now runs in its own Node
 * process (see worker/server.js) instead of inside the main Next.js
 * server, so a burst of preview traffic -- or a wedged/crashed Chromium --
 * can only take down the customizer's preview, never checkout, admin, or
 * the storefront itself. See wyntek-handover-sites-subscriptions-leads.md
 * item 5 for the reasoning.
 *
 * Only relative imports here (no "@/..." aliases) -- that alias is resolved
 * by Next's bundler via jsconfig.json, which a plain `node worker/server.js`
 * process never sees.
 */

let browserPromise = null;

function prewarmBrowser() {
  getBrowser().catch(() => {});
}

async function getBrowser() {
  if (browserPromise) return browserPromise;
  const launching = (async () => {
    const puppeteer = await import("puppeteer");
    const browser = await puppeteer.default.launch({
      // If PUPPETEER_EXECUTABLE_PATH is set, use an already-installed
      // browser (Chrome/Brave/Chromium) instead of Puppeteer's own
      // bundled download -- useful on networks (VPNs especially) that
      // block or throttle the Chromium download `npm install` normally
      // does. Falls back to the bundled binary when unset, so this is a
      // no-op anywhere the download already works fine.
      executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
      // "shell" is the lightweight headless mode (no full browser UI
      // process) -- meaningfully cheaper on CPU-only / no-dGPU machines
      // than the "new" headless mode Puppeteer defaults to since v22.
      headless: "shell",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        // The rest are standard headless-server perf flags: they turn off
        // GPU compositing, background throttling logic, and other UI-only
        // machinery that's pure overhead when nothing is ever displayed.
        "--disable-gpu",
        "--disable-software-rasterizer",
        "--disable-extensions",
        "--disable-background-networking",
        "--disable-background-timer-throttling",
        "--disable-backgrounding-occluded-windows",
        "--disable-renderer-backgrounding",
        "--disable-breakpad",
        "--disable-component-extensions-with-background-pages",
        "--disable-ipc-flooding-protection",
        "--metrics-recording-only",
        "--mute-audio",
      ],
      timeout: 10000,
    });
    browser.on("disconnected", () => {
      browserPromise = null;
      pagePool.length = 0;
    });
    return browser;
  })();

  browserPromise = launching;
  try {
    return await launching;
  } catch (err) {
    if (browserPromise === launching) browserPromise = null;
    throw err;
  }
}

prewarmBrowser();

// Lower default than before (was a flat 4) -- 4 simultaneous full Chromium
// page renders contend hard for CPU on a machine with no dedicated GPU,
// which made every render slower rather than actually running in
// parallel. Override via RENDER_CONCURRENCY in .env.local if deploying to
// a beefier box later; 2 is a safer default for a laptop-class CPU.
const MAX_CONCURRENT_RENDERS = Number(process.env.RENDER_CONCURRENCY) || 2;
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

// ------------------------------------------------------------------------
// Default-screenshot cache. Every first-time visitor to the customizer
// renders the exact same "unmodified" screenshot for a given template
// (default siteName, default colors, etc) before they've changed anything
// -- that's a fully redundant Chromium render repeated for every visitor.
// Cache keyed by templateKey + width, but ONLY when the caller's config is
// byte-for-byte the template's own default (sanitizeConfig({})); the
// moment a visitor changes so much as a color, this cache is bypassed and
// a real render happens, same as before.
// ------------------------------------------------------------------------
const defaultShotCache = new Map(); // key: `${templateKey}:${width}` -> { buffer, degraded, at }
const DEFAULT_SHOT_TTL_MS = 30 * 60 * 1000; // re-render occasionally rather than caching forever

function isDefaultConfig(template, config) {
  try {
    const theirs = JSON.stringify(config || {});
    const stockDefault = JSON.stringify(template.sanitizeConfig({}));
    return theirs === stockDefault;
  } catch {
    return false;
  }
}

async function renderTemplateScreenshotUncached({ templateKey, config, width = 1280, fullPage = true }) {
  const template = resolveTemplate(templateKey);
  const html = await buildStandaloneHtml(template, config);

  await acquireSlot();
  try {
    const task = (async () => {
      const page = await checkoutPage();
      try {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
        await page.setContent(html, { waitUntil: "domcontentloaded", timeout: 5000 });

        let degraded = false;
        try {
          const allLoaded = await page.evaluate(async (waitMs) => {
            return new Promise((resolve) => {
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
              let fontsDone = false;
              let finished = false;

              function maybeFinish() {
                if (finished) return;
                if (pendingCount === settledCount && fontsDone) {
                  finished = true;
                  observer.disconnect();
                  resolve(true);
                }
              }

              function watch(promise) {
                pendingCount += 1;
                promise.then(() => {
                  settledCount += 1;
                  maybeFinish();
                });
              }

              function trackElement(el) {
                if (el.nodeType !== 1) return;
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
                if (el.tagName === "IMG" && !trackedImgs.has(el)) {
                  trackedImgs.add(el);
                  watch(
                    el.complete
                      ? Promise.resolve()
                      : new Promise((res) => {
                          el.addEventListener("load", res, { once: true });
                          el.addEventListener("error", res, { once: true });
                        })
                  );
                }
              }

              // Full scan happens exactly once, right after content is
              // set. From then on a MutationObserver -- not a repeated
              // 200ms-interval document.querySelectorAll("*") -- picks up
              // anything the template's own JS injects afterward. Same
              // end result, far fewer full-DOM walks on a CPU-only box.
              function scanSubtree(root) {
                trackElement(root);
                if (root.querySelectorAll) root.querySelectorAll("*").forEach(trackElement);
              }
              scanSubtree(document.documentElement);

              const observer = new MutationObserver((mutations) => {
                for (const m of mutations) {
                  m.addedNodes.forEach(scanSubtree);
                }
              });
              observer.observe(document.documentElement, { childList: true, subtree: true });

              const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
              fontsReady.then(() => { fontsDone = true; maybeFinish(); });

              // Covers the common case: nothing pending, fonts already
              // resolved by the time this runs.
              setTimeout(maybeFinish, 0);

              setTimeout(() => {
                if (finished) return;
                finished = true;
                observer.disconnect();
                resolve(pendingCount === settledCount && fontsDone);
              }, waitMs);
            });
          }, 6000);
          if (!allLoaded) degraded = true;
        } catch {
          degraded = true;
        }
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

/**
 * @param {object} opts
 * @param {string} opts.templateKey
 * @param {object} opts.config - already sanitized (see sanitizeConfig)
 * @param {number} [opts.width]
 * @param {boolean} [opts.fullPage] - false for a thumbnail-style "above the
 *   fold" shot (product listing images); true (default) for a full scrolled
 *   capture (the live customizer preview). Only the default-config cache
 *   key includes width, not fullPage, so the two are cached separately via
 *   the cacheKey below.
 * @returns {Promise<{buffer: Buffer, degraded: boolean}>}
 */
export async function renderTemplateScreenshot({ templateKey, config, width = 1280, fullPage = true }) {
  const template = resolveTemplate(templateKey);
  const cacheable = isDefaultConfig(template, config);
  const cacheKey = `${templateKey}:${width}:${fullPage ? "full" : "fold"}`;

  if (cacheable) {
    const hit = defaultShotCache.get(cacheKey);
    if (hit && Date.now() - hit.at < DEFAULT_SHOT_TTL_MS) {
      return { buffer: hit.buffer, degraded: hit.degraded };
    }
  }

  const result = await renderTemplateScreenshotUncached({ templateKey, config, width, fullPage });

  if (cacheable && !result.degraded) {
    defaultShotCache.set(cacheKey, { ...result, at: Date.now() });
  }

  return result;
}

/**
 * Screenshot an already-served page by URL (used for uploaded scripts).
 * Returns { buffer, degraded }.
 */
export async function renderUrlScreenshot(url, { width = 1280, fullPage = true } = {}) {
  await acquireSlot();
  try {
    const task = (async () => {
      const page = await checkoutPage();
      try {
        await page.setViewport({ width, height: 900, deviceScaleFactor: 1 });
        let degraded = false;
        try {
          await page.goto(url, { waitUntil: "networkidle2", timeout: 8000 });
        } catch {
          degraded = true;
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
