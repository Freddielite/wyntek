// PM2 process supervisor config.
//
// Confirmed there was previously no Dockerfile, PM2 config, or process
// supervisor at all -- if the server process died, the site stayed down
// until someone noticed and restarted it manually. This fixes that for
// both processes: the main Next.js app, and the screenshot worker
// (worker/server.js) that now runs isolated from it.
//
// Usage:
//   npm install -g pm2          (one-time)
//   npm run build               (build Next for production first)
//   pm2 start ecosystem.config.js
//   pm2 save && pm2 startup     (so both survive a server reboot too)
//
// To point the main app at the isolated worker, set in .env.local:
//   SCREENSHOT_SERVICE_URL=http://127.0.0.1:4100
// Without that env var, the main app renders screenshots in-process
// instead (the old behavior) -- so it's safe to deploy this file even
// before the worker is fully rolled out.

module.exports = {
  apps: [
    {
      name: "wyntek-web",
      script: "npm",
      args: "start",
      autorestart: true,
      restart_delay: 2000,
      max_restarts: 20,
      env: {
        NODE_ENV: "production",
      },
    },
    {
      name: "wyntek-screenshot-worker",
      script: "worker/server.js",
      autorestart: true,
      restart_delay: 2000,
      max_restarts: 20,
      // Chromium's own memory growth is the main reason this process
      // exists on its own -- restart it proactively if it ever balloons,
      // rather than waiting for it to be killed by the OS.
      max_memory_restart: "600M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
