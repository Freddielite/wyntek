// ============================================================
//  YOUR SITE SETTINGS - Logistics PRO
//  (If you bought this through the Wyntek customizer, your
//   choices are already filled in below.)
// ============================================================
window.SITE_CONFIG = {
  siteName: "SwiftDrop Courier",
  tagline: "Same-day delivery across the city. Track, quote, and book online.",
  siteType: "logisticsPro",
  colors: {
    primary: "#0B3D91",
    accent: "#FF7A00",
    background: "#F4F7FB",
    text: "#0F1B2D"
  },
  font: "sans",
  hero: {
    headline: "Send it now. Track it live.",
    sub: "Fast, reliable courier delivery across Lagos and beyond. Estimate your cost, book a pickup, and follow your package every step of the way."
  },
  features: {
    tracking: true,
    rateEstimator: true,          // PRO: instant price estimate
    booking: true,                // PRO: pickup booking form (-> WhatsApp)
    quoteWhatsApp: true,
    coverage: true,
    services: true,
    reviews: true
  },
  // PRO: rate estimator settings (owner-editable). Base fee + per-km, and
  // a multiplier per package size. All in Naira.
  rates: {
    baseFee: 1500,
    perKm: 120,
    sizeMultiplier: { small: 1, medium: 1.4, large: 2 },
    note: "Estimates only. Final price confirmed at pickup."
  },
  coverage: ["Lagos Island", "Lekki / Ajah", "Ikeja", "Surulere", "Yaba", "Victoria Island", "Ikorodu", "Nationwide (interstate)"],
  contact: {
    whatsapp: "2348000000000",
    email: "hello@swiftdrop.ng",
    phone: "+234 800 000 0000",
    address: "12 Marina Road, Lagos Island, Lagos"
  }
};
