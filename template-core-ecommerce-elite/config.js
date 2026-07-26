// ============================================================
//  YOUR SITE SETTINGS - edit this file to customize your site
//  (If you bought this through the Wyntek customizer, your
//   choices are already filled in below.)
// ============================================================
window.SITE_CONFIG = {
  siteName: "My Store",
  tagline: "Quality products, delivered to your door.",
  siteType: "ecommerce",            // "ecommerce" | "landing"
  colors: {
    primary: "#E8342A",             // marketplace red — buttons, links, CTAs
    accent: "#FFC839",              // deal-badge yellow — ribbons, star ratings, highlights
    background: "#0F1115",          // dark theme — big-marketplace, browse-at-night feel
    text: "#F2F1ED"
  },
  font: "sans",                     // "sans" | "serif" | "rounded"
  layout: "grid",                   // "grid" | "list"
  fxRate: 1600,                     // NGN per 1 USD, used by the currency toggle
  badge: "",                        // small pill shown next to the brand name — set to "" to hide
  features: {
    cart: true,
    wishlist: true,
    reviews: true,
    whatsappOrder: true,
    categories: true,
    filters: true,
    variants: true,
    stockBadges: true,
    currencyToggle: true,
    customerAccounts: true,
    cartRecovery: true,
    deliveryEstimator: true,
    couponCodes: true,
    verifiedSellers: true
  },
  categories: ["All", "Footwear", "Bags", "Electronics", "Accessories", "Trending"],
  // Demo coupon codes for the cart — buyers can edit/remove these,
  // or wire couponCodes up to a real backend later.
  coupons: {
    WELCOME10: 10,                  // % off
    FREESHIP: 0
  },
  // City -> estimated delivery window, shown by the delivery estimator.
  deliveryZones: {
    "Lagos": "1–2 days",
    "Abuja": "2–3 days",
    "Port Harcourt": "2–3 days",
    "Ibadan": "2–4 days",
    "Kano": "3–5 days",
    "Other (Nigeria-wide)": "3–6 days"
  },
  // If you deploy the included api/cart-recovery.js (e.g. to Vercel),
  // set this to that URL. Leave blank to use the relative default
  // "/api/cart-recovery" once the file is deployed alongside the site.
  cartRecoveryEndpoint: "",
  contact: {
    whatsapp: "2340000000000",      // digits only, with country code
    email: "you@example.com",
    instagram: ""
  },
  currency: "NGN"                   // "NGN" | "USD"
};
