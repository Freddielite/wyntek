// ============================================================
//  YOUR SITE SETTINGS - Logistics ELITE (dynamic, real backend)
//  Colors/content here still customize the public site. The live
//  tracking + dashboard are powered by the Node API in /api.
// ============================================================
window.SITE_CONFIG = {
  siteName: "SwiftDrop Express",
  tagline: "Real-time courier logistics with live tracking.",
  siteType: "logisticsElite",
  colors: {
    primary: "#0B3D91",
    accent: "#FF7A00",
    background: "#F4F7FB",
    text: "#0F1B2D"
  },
  font: "sans",
  hero: {
    headline: "Track every delivery in real time.",
    sub: "A live logistics platform: auto-generated tracking IDs, real-time status updates, and an owner dashboard that actually runs your operation."
  },
  features: {
    tracking: true,
    liveApi: true,                 // ELITE: tracking queries the live backend
    rateEstimator: true,
    booking: true,
    quoteWhatsApp: true,
    coverage: true,
    services: true,
    reviews: true,
    stats: true                    // ELITE: live stats band
  },
  rates: { baseFee: 1500, perKm: 120, sizeMultiplier: { small: 1, medium: 1.4, large: 2 }, note: "Estimates only. Final price confirmed at pickup." },
  stats: [
    { value: "12k+", label: "Deliveries completed" },
    { value: "99.2%", label: "On-time rate" },
    { value: "36", label: "States covered" },
    { value: "24/7", label: "Live tracking" }
  ],
  coverage: ["Lagos Island", "Lekki / Ajah", "Ikeja", "Surulere", "Yaba", "Victoria Island", "Ikorodu", "Nationwide (interstate)"],
  contact: { whatsapp: "2348000000000", email: "ops@swiftdrop.ng", phone: "+234 800 000 0000", address: "12 Marina Road, Lagos Island, Lagos" },
  // ELITE: where the frontend finds its backend. Empty = same origin (/api/...).
  apiBase: ""
};
