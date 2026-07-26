WYNTEK ONLINE STORE — PRO EDITION
==================================

This is a self-contained static site: index.html, style.css, app.js,
products.js, config.js. No build step, no dependencies to install.

QUICK START
-----------
1. Open config.js and set your site name, tagline, colors, font,
   category list, and contact details.
2. Open products.js and replace the sample products with your own.
   - Set `category` to one of the names listed in config.js.
   - Set `stock` (a number) to drive the in-stock / low-stock /
     sold-out badge. 0 means the product can't be added to cart.
   - Add `variants: { sizes: [...] }` and/or
     `variants: { colors: [{ name, hex }, ...] }` for products that
     come in more than one option — buyers pick a variant in the
     product popup before adding to cart.
3. Open index.html in a browser, or upload all files to any static
   host (Netlify, Vercel, GitHub Pages, cPanel, etc.).

WHAT'S NEW IN PRO
------------------
- Category filter pills above the product grid
- Sort by price (low to high / high to low)
- Clicking a product opens a detail popup with size/color pickers
- Stock badges (In stock / Low stock / Out of stock)
- Cart line items show the chosen variant

Every one of these can be switched off individually in config.js
under `features` if you don't need it.

NEED HELP OR A CUSTOM FEATURE?
  Wyntek Technologies built this. Message us on WhatsApp:
  https://wa.me/2348133895222
