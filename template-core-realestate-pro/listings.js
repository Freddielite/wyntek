// ============================================================
//  YOUR LISTINGS - replace these with your real properties.
//  emoji is used as the photo placeholder; add an `images`
//  array (e.g. ["img/1.jpg","img/2.jpg"]) to show a real photo
//  gallery instead. `lat`/`lng` power the map view.
// ============================================================
window.SITE_LISTINGS = [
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
    images: [
      "https://picsum.photos/seed/wyntek-duplex-lekki-1/900/650",
      "https://picsum.photos/seed/wyntek-duplex-lekki-2/900/650",
      "https://picsum.photos/seed/wyntek-duplex-lekki-3/900/650"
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
    images: [
      "https://picsum.photos/seed/wyntek-apartment-ikoyi-1/900/650",
      "https://picsum.photos/seed/wyntek-apartment-ikoyi-2/900/650",
      "https://picsum.photos/seed/wyntek-apartment-ikoyi-3/900/650"
    ],
    description: "Fully serviced apartment with pool, gym, and backup power. Annual rent, agency fees apply.",
  },
  {
    title: "5-Bed Waterfront Villa",
    price: 420000000,
    type: "sale",
    beds: 5,
    baths: 6,
    sqft: 5400,
    city: "Banana Island, Lagos",
    address: "Ocean Parade, Banana Island",
    lat: 6.4384,
    lng: 3.4568,
    emoji: "🏖️",
    color: "#D4AF37",
    featured: true,
    images: [
      "https://picsum.photos/seed/wyntek-villa-banana-island-1/900/650",
      "https://picsum.photos/seed/wyntek-villa-banana-island-2/900/650",
      "https://picsum.photos/seed/wyntek-villa-banana-island-3/900/650"
    ],
    description: "Waterfront living with a private jetty, home cinema, and staff quarters.",
  },
  {
    title: "3-Bed Terrace House",
    price: 65000000,
    type: "sale",
    beds: 3,
    baths: 3,
    sqft: 1900,
    city: "Gwarinpa, Abuja",
    address: "3rd Avenue, Gwarinpa",
    lat: 9.1107,
    lng: 7.4165,
    emoji: "🏘️",
    color: "#7C3AED",
    featured: false,
    images: [
      "https://picsum.photos/seed/wyntek-terrace-gwarinpa-1/900/650",
      "https://picsum.photos/seed/wyntek-terrace-gwarinpa-2/900/650"
    ],
    description: "Newly built terrace in a gated estate close to schools and the expressway.",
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
    images: [
      "https://picsum.photos/seed/wyntek-studio-yaba-1/900/650",
      "https://picsum.photos/seed/wyntek-studio-yaba-2/900/650"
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
    images: [
      "https://picsum.photos/seed/wyntek-office-vi-1/900/650",
      "https://picsum.photos/seed/wyntek-office-vi-2/900/650"
    ],
    description: "Open-plan office floor with meeting rooms, fibre internet, and generator backup included.",
  },
];

window.SITE_REVIEWS = [
  { stars: 5, text: "Found our family home in under three weeks. The agent was patient and honest throughout.", who: "The Adebayo Family" },
  { stars: 5, text: "Smooth rental process from viewing to signing. No surprise charges.", who: "Ifeoma N." },
  { stars: 4, text: "Great selection of properties and fast replies on WhatsApp.", who: "Tunde K." },
];
