// ============================================================
//  YOUR SITE SETTINGS - edit this file to customize your site
//  (If you bought this through the Wyntek customizer, your
//   choices are already filled in below.)
// ============================================================
window.SITE_CONFIG = {
  siteName: "Prestige Homes Elite",
  tagline: "Discreet representation for exceptional properties.",
  listingFocus: "both",             // "sale" | "rent" | "both"
  colors: {
    primary: "#171512",             // buttons, links, accents (near-black, luxury default)
    accent: "#C7A252",              // brass-gold highlights, tags, badges
    background: "#0B0A08",          // used only if theme is switched to Ivory
    text: "#161512"
  },
  font: "noir",                     // "modern" | "elegant" | "classic" | "rounded" | "editorial"
                                     // | "minimal" | "luxury" | "geometric" | "heritage" | "noir"
  layout: "showcase",               // "grid" | "list" | "showcase"
  heroImage: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1800&auto=format&fit=crop",
                                     // full-bleed hero photograph (real listing/skyline shot recommended).
                                     // Leave blank to fall back to the plain gradient panel.
  fxRate: 1600,                     // NGN per 1 USD, used only when the currency toggle is on
  stats: [
    { value: "1.2B+", label: "In properties closed" },
    { value: "18", label: "Years in business" },
    { value: "100%", label: "Client confidentiality" },
    { value: "40+", label: "Off-market listings" }
  ],
  features: {
    search: true,
    advancedFilters: true,
    savedListings: true,
    mortgageCalc: true,
    testimonials: true,
    whatsappInquiry: true,
    gallery: true,
    mapView: true,
    compareListings: true,
    darkMode: true,               // true = Noir mode default, false = Ivory mode default
    exclusiveCollection: true,
    virtualTours: true,
    amenityTags: true,
    neighborhoodGuide: true,
    teamShowcase: true,
    currencyToggle: true,
    printBrochure: true,
    privateAccessGate: true       // NEW: gates the Exclusive Collection behind a request-access flow
  },
  team: [
    { name: "Ada Okonkwo", title: "Principal Broker", bio: "18 years placing Lagos' most discreet transactions.", photo: "https://picsum.photos/seed/wyntek-team-ada/300/300" },
    { name: "Chidi Umeh", title: "Senior Agent, Waterfront", bio: "Specialist in Banana Island & Eko Atlantic listings.", photo: "https://picsum.photos/seed/wyntek-team-chidi/300/300" }
  ],
  contact: {
    whatsapp: "2340000000000",      // digits only, with country code
    email: "you@example.com",
    phone: "+234 000 000 0000",
    address: "",
    instagram: ""
  },
  // NEW: where "Request Access" submissions are sent. Point this at the
  // bundled serverless function (see /api/request-access.js + README) once
  // deployed, or at any endpoint that accepts a JSON POST. Leave blank to
  // fall back to WhatsApp/email automatically.
  accessRequestEndpoint: "",
  currency: "NGN"                   // "NGN" | "USD" — starting display currency
};
