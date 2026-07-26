# Screenshot worker (isolated Puppeteer process)

Runs the customizer's preview renderer (and the upload-product screenshot
renderer) as its own OS process, separate from the main Next.js server.
See item 5 in `wyntek-handover-sites-subscriptions-leads.md` for why.

## What changed

- `worker/render.js` — the same render logic that used to live in
  `lib/screenshot.js`, moved here so it can run under plain `node` (no
  Next.js bundler). Adds a default-screenshot cache per template.
- `worker/server.js` — a small HTTP server (no framework, just Node's
  built-in `http`) exposing `/render-template`, `/render-url`, `/health`.
- `lib/screenshot.js` — unchanged behavior by default. If you set
  `SCREENSHOT_SERVICE_URL` in `.env.local`, it forwards render requests to
  this worker over HTTP instead of running Puppeteer in-process. If that
  env var is unset, it renders in-process exactly like before — so this is
  safe to deploy even before you're ready to run the worker.
- `lib/customizer.js` — one import changed from the `@/lib/...` alias to a
  relative path, so this worker (plain Node, no bundler) can load it too.
- `lib/package.json` / `worker/package.json` — mark those two folders as
  ES modules for Node's native loader. Doesn't affect Next's own build.

## Running it

Local/dev, without the worker (default, nothing to do):
Preview rendering works exactly as it did before, in-process.

Production, with the worker isolated:

```bash
# one-time
npm install -g pm2

# .env.local (same file the main app already reads)
echo 'SCREENSHOT_SERVICE_URL=http://127.0.0.1:4100' >> .env.local

# build + start both processes under PM2
npm run build
pm2 start ecosystem.config.js
pm2 save && pm2 startup   # survive a server reboot
```

PM2 restarts either process automatically if it crashes (`autorestart`),
and restarts the worker specifically if its memory grows past 600MB

## Tuning for low-power machines

`worker/render.js` renders with a lightweight headless Chromium mode
(`headless: "shell"`) and a set of flags that turn off GPU compositing,
extensions, and background-throttling machinery — all pure overhead when
nothing is ever displayed. It also caps how many renders run at once:

```bash
# .env.local — defaults to 2 if unset
RENDER_CONCURRENCY=2
```

The default was lowered from 4 to 2 after testing on a CPU-only laptop
(no dedicated GPU): 4 simultaneous full-page Chromium renders just meant
4 renders competing for the same handful of cores, making each one
slower rather than actually running in parallel. Raise this back up
(e.g. to 4 or higher) once deployed to a real server with more cores —
there's no other code change needed, just the env var.
(`max_memory_restart`) — Chromium memory growth was the main reason this
process needed to be separate in the first place.

## Config

- `SCREENSHOT_WORKER_PORT` (default `4100`) — port the worker listens on.
- `SCREENSHOT_WORKER_HOST` (default `127.0.0.1`) — loopback-only on
  purpose; the worker does no auth of its own, so it should never be
  reachable from outside the box.
- `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` — same ones the rest of the app
  already uses. Render failures (especially `QUEUE_FULL`, meaning the
  worker is overloaded) now alert here instead of only `console.warn`,
  throttled to at most one alert every 5 minutes.

## Known limitation

Uploaded/self-registered templates (`lib/uploaded-templates.js`) aren't
available inside the isolated worker — `lib/templates.js` looks those up
via a lazy `require("@/lib/uploaded-templates")`, which only resolves
inside Next's bundler. The worker still handles all six built-in
templates correctly; it silently falls back to "no uploaded templates"
rather than crashing. If you need uploaded-template previews to render
through the isolated worker too, that lookup needs a real (non-aliased)
path — flagging it here rather than guessing at a fix.
