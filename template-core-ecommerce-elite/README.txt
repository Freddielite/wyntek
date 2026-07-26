WYNTEK ONLINE STORE — ELITE EDITION
=====================================

This is a self-contained static site: index.html, style.css, app.js,
products.js, config.js, plus one optional serverless file
(api/cart-recovery.js). No build step, no dependencies to install
for the site itself.

QUICK START
-----------
1. Open config.js and set your site name, tagline, colors, font,
   category list, currency, and contact details.
2. Open products.js and replace the sample products with your own
   (see the notes at the top of that file for categories, stock,
   and variants).
3. Open index.html in a browser, or upload all files to any static
   host (Netlify, Vercel, GitHub Pages, cPanel, etc.).

WHAT'S NEW IN ELITE (on top of everything in Pro)
--------------------------------------------------
- Currency toggle (NGN <-> USD) using the `fxRate` you set in
  config.js. Prices convert live everywhere on the site.
- Customer accounts: a lightweight "sign in" (name + email, no
  password) saved on the visitor's own device. Every WhatsApp
  checkout gets logged to their order history, visible next time
  they open the Account panel on that same browser.
  This is NOT a real login system with a database — it's
  local to each device, by design, so it works with zero backend.
  If you want real accounts (password reset, cross-device order
  history), that needs a proper backend — message Wyntek.
- Abandoned cart recovery: if a visitor has items in their cart and
  moves to leave the page, they're asked for an email so you can
  follow up. That request is relayed to you (not the customer) via
  a webhook — see api/cart-recovery.js for setup. It does not send
  the customer any automatic emails; it notifies YOU to reach out.

DEPLOYING api/cart-recovery.js (optional but recommended)
-----------------------------------------------------------
1. Deploy this folder to Vercel (free tier works). Vercel
   auto-detects /api as serverless functions - no setup needed.
2. In your Vercel project settings, add an environment variable
   NOTIFY_WEBHOOK_URL pointing to a Slack incoming webhook, Zapier
   catch hook, or similar.
3. If the site itself is hosted elsewhere, set
   `cartRecoveryEndpoint` in config.js to the full Vercel URL,
   e.g. "https://your-store.vercel.app/api/cart-recovery".
   If everything is on the same domain, leave it blank.

Every feature above can be switched off individually in config.js
under `features` if you don't need it.

NEED HELP OR A CUSTOM FEATURE?
  Wyntek Technologies built this. Message us on WhatsApp:
  https://wa.me/2348133895222
