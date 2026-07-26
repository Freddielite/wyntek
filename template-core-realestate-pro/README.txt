WYNTEK REAL ESTATE — PRO EDITION
==================================

This is a self-contained static site: index.html, style.css, app.js,
listings.js, config.js. No build step, no dependencies to install.

QUICK START
-----------
1. Open config.js and set your site name, tagline, colors, font, agent
   info, and contact details.
2. Open listings.js and replace the sample properties with your own.
   - Add a `images: ["img/1.jpg", "img/2.jpg"]` array to any listing to
     show a photo gallery in the detail view instead of the color block.
   - Add `lat` / `lng` (decimal degrees) to any listing to plot it on
     the map view.
3. Open index.html in a browser, or upload all files to any static host
   (Netlify, Vercel, GitHub Pages, cPanel, etc.).

WHAT'S NEW IN PRO
------------------
- 8 font pairings (config.js -> font): modern, elegant, classic, rounded,
  editorial, minimal, luxury, geometric. Each loads only the two Google
  Fonts it needs, so switching fonts never slows down the other options.
- "showcase" layout option: featured listings get a large row up top,
  everything else flows into the grid below (also still have grid/list).
- Advanced filters: min beds, min baths, min price slider, alongside the
  original type/city/max-price search.
- Built-in map view (OpenStreetMap + Leaflet, no API key required) —
  a full map of all listings, plus a small map inside each listing's
  detail popup.
- Photo gallery in the listing modal, with arrows and dot navigation.
- Compare listings: tick "Compare" on up to any number of cards, and a
  floating tray lets you open a side-by-side comparison table.
- Dark mode toggle in the header, remembered on return visits.
- Stats bar under the hero (edit `stats` in config.js).

TURNING FEATURES OFF
---------------------
Every feature above is a toggle under `features` in config.js — set any
of them to `false` to remove that section/behavior from the site
entirely (no dead markup left behind).

Questions or want a feature this template doesn't have? Use the
"Missing something?" box in the Wyntek customizer, or reply to your
purchase email.
