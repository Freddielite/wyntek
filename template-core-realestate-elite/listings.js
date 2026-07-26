// ============================================================
//  YOUR LISTINGS - replace these with your real properties.
//  emoji is used as the photo placeholder; add an `images`
//  array (e.g. ["img/1.jpg","img/2.jpg"]) to show a real photo
//  gallery instead. `lat`/`lng` power the map view.
//  Elite-only fields:
//    exclusive: true        -> shown in the "Private Collection" row
//    openAccess: true       -> exempts an exclusive listing from the
//                             request-access gate (rare; usually leave off)
//    tourUrl: "https://..." -> adds a "360° virtual tour" link
//    amenities: [ "Pool", "Private cinema" ] -> tag chips
//  When features.privateAccessGate is on (default), every `exclusive`
//  listing is shown blurred with price/address hidden until a visitor
//  submits the "Request Access" form. See config.js -> accessRequestEndpoint.
// ============================================================
window.SITE_LISTINGS = [
  {
    title: "6-Bed Waterfront Villa",
    price: 620000000,
    type: "sale",
    beds: 6,
    baths: 7,
    sqft: 8200,
    city: "Banana Island, Lagos",
    address: "Ocean Parade, Banana Island",
    lat: 6.4384,
    lng: 3.4515,
    emoji: "🏝️",
    color: "#0F5132",
    featured: true,
    exclusive: true,
    tourUrl: "",
    amenities: ["Private jetty", "Infinity pool", "Home cinema", "Wine cellar", "Staff quarters"],
    images: [
      "https://picsum.photos/seed/wyntek-villa-banana-island-1/1000/700",
      "https://picsum.photos/seed/wyntek-villa-banana-island-2/1000/700",
      "https://picsum.photos/seed/wyntek-villa-banana-island-3/1000/700"
    ],
    description: "An architect-designed waterfront estate with panoramic lagoon views, a private jetty, and resort-grade grounds. Offered by invitation.",
  },
  {
    title: "Penthouse — Eko Atlantic",
    price: 340000000,
    type: "sale",
    beds: 4,
    baths: 5,
    sqft: 5100,
    city: "Eko Atlantic, Lagos",
    address: "Eko Pearl Towers, Eko Atlantic",
    lat: 6.4145,
    lng: 3.4092,
    emoji: "🏙️",
    color: "#161512",
    featured: true,
    exclusive: true,
    tourUrl: "",
    amenities: ["Rooftop terrace", "Smart home", "Concierge", "Private elevator"],
    images: [
      "https://picsum.photos/seed/wyntek-penthouse-eko-atlantic-1/1000/700",
      "https://picsum.photos/seed/wyntek-penthouse-eko-atlantic-2/1000/700",
      "https://picsum.photos/seed/wyntek-penthouse-eko-atlantic-3/1000/700"
    ],
    description: "Full-floor penthouse with 270° ocean views, smart-home automation throughout, and dedicated concierge service.",
  },
  {
    title: "4-Bed Detached Duplex",
    price: 185000000,
    type: "sale",
    beds: 4,
    baths: 5,
    sqft: 3200,
    city: "Lekki, Lagos",
    address: "Chevron Drive, Lekki",
    lat: 6.4432,
    lng: 3.5236,
    emoji: "🏡",
    color: "#0F5132",
    featured: true,
    exclusive: false,
    tourUrl: "",
    amenities: ["Private garden", "BQ", "24/7 estate security"],
    images: [
      "https://picsum.photos/seed/wyntek-duplex-lekki-1/1000/700",
      "https://picsum.photos/seed/wyntek-duplex-lekki-2/1000/700"
    ],
    description: "A bright, family-sized duplex with a private garden, BQ, and 24/7 estate security.",
  },
  {
    title: "2-Bed Serviced Apartment",
    price: 3500000,
    type: "rent",
    beds: 2,
    baths: 2,
    sqft: 1150,
    city: "Ikoyi, Lagos",
    address: "Bourdillon Road, Ikoyi",
    lat: 6.4531,
    lng: 3.4383,
    emoji: "🏢",
    color: "#1F6FEB",
    featured: true,
    exclusive: false,
    tourUrl: "",
    amenities: ["Pool", "Gym", "Backup power"],
    images: [
      "https://picsum.photos/seed/wyntek-apartment-ikoyi-1/1000/700",
      "https://picsum.photos/seed/wyntek-apartment-ikoyi-2/1000/700"
    ],
    description: "Fully serviced apartment with pool, gym, and backup power. Annual rent, agency fees apply.",
  },
  {
    title: "1-Bed Studio Flat",
    price: 1200000,
    type: "rent",
    beds: 1,
    baths: 1,
    sqft: 550,
    city: "Yaba, Lagos",
    address: "Herbert Macaulay Way, Yaba",
    lat: 6.5095,
    lng: 3.3711,
    emoji: "🏠",
    color: "#EA580C",
    featured: false,
    exclusive: false,
    tourUrl: "",
    amenities: ["Fibre internet"],
    images: [
      "https://picsum.photos/seed/wyntek-studio-yaba-1/1000/700",
      "https://picsum.photos/seed/wyntek-studio-yaba-2/1000/700"
    ],
    description: "Compact, modern studio close to tech hubs and public transport. Great for young professionals.",
  },
  {
    title: "Commercial Office Space",
    price: 8500000,
    type: "rent",
    beds: 0,
    baths: 2,
    sqft: 2400,
    city: "Victoria Island, Lagos",
    address: "Ademola Adetokunbo, VI",
    lat: 6.4281,
    lng: 3.4219,
    emoji: "🏬",
    color: "#0EA5E9",
    featured: false,
    exclusive: false,
    tourUrl: "",
    amenities: ["Meeting rooms", "Fibre internet", "Generator backup"],
    images: [
      "https://picsum.photos/seed/wyntek-office-vi-1/1000/700",
      "https://picsum.photos/seed/wyntek-office-vi-2/1000/700"
    ],
    description: "Open-plan office floor with meeting rooms, fibre internet, and generator backup included.",
  },
];

window.SITE_REVIEWS = [
  { stars: 5, text: "White-glove service from first viewing to closing. They found us a home most agents never would have shown us.", who: "The Adebayo Family" },
  { stars: 5, text: "Handled our penthouse sale discreetly and got well above asking. Genuinely elite service.", who: "Ifeoma N." },
  { stars: 5, text: "The team's knowledge of the off-market inventory in Lagos is unmatched.", who: "Tunde K." },
];

// Neighborhood / area guide — shown when features.neighborhoodGuide is on.
window.SITE_NEIGHBORHOODS = [
  { name: "Banana Island", note: "Gated waterfront enclave, 24/7 private security, minutes from VI.", emoji: "🏝️" },
  { name: "Ikoyi", note: "Established old-money district, with embassies, private clubs, and top schools.", emoji: "🌳" },
  { name: "Eko Atlantic", note: "Lagos' newest skyline, built on reclaimed and sea-defence protected land, with high-rise living.", emoji: "🏙️" },
  { name: "Lekki Phase 1", note: "Modern family neighborhoods with estates, malls, and easy airport access.", emoji: "🏡" },
];
