SWIFTDROP EXPRESS - ELITE (dynamic, real backend)
=================================================

WHAT MAKES THIS "ELITE"
  This is a real application, not just static files. It has a live backend
  that stores shipments, generates tracking numbers, and updates status in
  real time. Customers track live; you manage everything from a dashboard.

WHAT YOU HAVE
  index.html / style.css / app.js / config.js   the public website
  shipments.js         fallback demo data (used only if the API is offline)
  admin/index.html     YOUR live operations dashboard
  api/server.js        the backend server (Node, zero dependencies)

RUN THE BACKEND (needs a real Node host - VPS, Render, Railway; NOT static cPanel)
  1. Upload the whole folder to your Node host.
  2. Start the API:   node api/server.js
     (set a real admin key:  SWIFTDROP_ADMIN_KEY=your-secret node api/server.js)
     (change port if needed: PORT=8080 node api/server.js)
  3. Serve the website files (index.html etc). If the site and API share the
     same domain, leave config.js -> apiBase as "". Otherwise set apiBase to
     your API's URL, e.g. "https://api.yourdomain.com".

USING IT
  - Open admin/index.html, sign in with your admin key.
  - Create a shipment: it gets an automatic tracking number.
  - Click "Advance status" as the package moves (Picked up -> In transit ->
    Out for delivery -> Delivered). Customers see updates live on your homepage.
  - Data persists in api/shipments-data.json.

NEED HELP DEPLOYING?
  Built by Wyntek Technologies. WhatsApp: https://wa.me/2348133895222
  (We also offer done-for-you hosting & setup.)
