WYNTEK REAL ESTATE — ELITE
==========================

This is a self-contained static site: index.html, style.css, app.js,
listings.js, config.js, plus one optional serverless function in
/api. No build step, no dependencies to install for the site itself.

QUICK START
-----------
1. Open config.js and set your site name, tagline, colors, team
   members, and contact details.
2. Open listings.js and replace the sample properties with your own.
   - Add `images: ["img/1.jpg", "img/2.jpg"]` for a photo gallery.
   - Add `lat` / `lng` to plot a listing on the map view.
   - Set `exclusive: true` to feature a listing in the Private
     Collection row (see gating below).
   - Add `tourUrl: "https://..."` (Matterport, YouTube, etc.) to show
     a "360° Tour" badge and link.
   - Add `amenities: ["Pool", "Private cinema"]` for tag chips.
3. Open index.html in a browser, or upload all files to any static
   host (the /api folder is optional — see below).

DESIGN — NOT A RESKIN
----------------------
Elite ships with its own look, not a recolored copy of the other
tiers: a dark "Noir" theme by default (near-black + brass gold),
an editorial serif/sans pairing exclusive to this tier ("Fraunces"
+ "Sora" — not offered on Standard or Pro), sharp-edged cards instead
of rounded ones, a scrolling private-service ticker under the header,
and numbered section headers (01, 02, 03...) for an auction-house feel.
An "Ivory" light mode is available as the one alternate look — set
features.darkMode to false to default to it, or let visitors toggle
it themselves in the header.

THE PRIVATE COLLECTION GATE (Elite's signature feature)
--------------------------------------------------------
Every listing marked `exclusive: true` in listings.js is shown with
its photo blurred and its price/address hidden, with a "Request
Access" button in place of the normal card actions. A visitor who
clicks it fills in name, email, phone, and an optional note. On
submit:
  1. If `accessRequestEndpoint` is set in config.js, the request is
     POSTed there as JSON (see the bundled function below).
  2. Otherwise (or if that fails), it falls back automatically to a
     pre-filled WhatsApp message or email, so it always works even
     with zero setup.
  3. The visitor then sees a "Request received" confirmation and can
     preview the full listing immediately (this is a soft, lead-
     capture gate for marketing purposes — not a security boundary;
     don't rely on it to hide information that must stay confidential).
This is real functionality Pro and Standard do not have, not just an
extra content section — it's why this tier can carry a premium price.

OPTIONAL BACKEND: /api/request-access.js
------------------------------------------
A tiny, zero-dependency serverless function is bundled in /api. If
you deploy this folder to Vercel as-is, Vercel automatically turns
any /api directory into a live serverless endpoint — no framework or
extra setup required. Once deployed:
  1. Set `accessRequestEndpoint: "https://your-site.vercel.app/api/request-access"`
     in config.js.
  2. Optionally set a NOTIFY_WEBHOOK_URL environment variable in your
     Vercel project (a Slack incoming webhook, Zapier/Make catch
     hook, etc.) and every access request will be relayed there in
     real time.
Deploying to Netlify instead? Move the file to
netlify/functions/request-access.js and point accessRequestEndpoint
at /.netlify/functions/request-access. Skipping this step entirely is
fine too — the WhatsApp/email fallback covers you.

EVERYTHING ELSE ON TOP OF PRO
-------------------------------
- Team showcase: your whole team, not just one agent — photo, title,
  bio, and a direct WhatsApp message button each.
- Neighborhood guide: short area cards (edit SITE_NEIGHBORHOODS in
  listings.js) so buyers understand the location before they view.
- Virtual tour links + badge on any listing with a tourUrl.
- Amenity tag chips on cards and in the listing modal.
- Live currency toggle (NGN <-> USD) — converts every price instantly
  using fxRate in config.js, no reload needed.
- Downloadable/printable one-page brochure for any listing (uses the
  browser's print dialog — "Save as PDF" works out of the box).
- Animated stat counters in the hero once they scroll into view.
- Everything from Pro is still here: showcase layout, advanced
  filters, map view, photo galleries, compare listings, mortgage
  calculator, saved listings, testimonials.

TURNING FEATURES OFF
---------------------
Every feature above is a toggle under `features` in config.js — set
any of them to `false` to remove that section/behavior from the site
entirely (no dead markup left behind). Set `privateAccessGate` to
false to show Private Collection listings openly, with no gate.

Questions or want a feature this template doesn't have? Use the
"Missing something?" box in the Wyntek customizer, or reply to your
purchase email.
