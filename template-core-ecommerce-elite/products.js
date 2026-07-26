// ============================================================
//  YOUR PRODUCTS - replace these with your real products.
//  emoji is used as the product image placeholder; replace
//  with image: "img/yourphoto.jpg" and it will be shown instead.
//
//  category    - must match one of the names in config.js `categories`
//  desc        - short description shown in the product modal
//  stock       - number of units left. 0 = "Out of stock" (can't add to cart)
//  variants    - optional. sizes / colors shown as pickers before add-to-cart.
//                colors use { name, hex }; hex fills the swatch.
//  compareAtPrice - optional. Old price, shows strikethrough + "-N%" ribbon.
//  rating / reviewsCount - optional. Shows a star row on the card.
// ============================================================
window.SITE_PRODUCTS = [
  {
    name: "Classic sneakers", price: 24500, compareAtPrice: 32000, rating: 4.6, reviewsCount: 128, emoji: "👟", color: "#6366F1",
    category: "Footwear", seller: "UrbanStep Store", verified: true,
    image: "https://images.unsplash.com/photo-1615743472612-93b21e520fad?q=80&w=800&auto=format&fit=crop", desc: "Everyday sneakers built for comfort and durability.",
    stock: 14,
    variants: { sizes: ["38", "39", "40", "41", "42", "43"] },
  },
  {
    name: "Leather handbag", price: 18900, rating: 4.8, reviewsCount: 64, emoji: "👜", color: "#D97706",
    category: "Bags", seller: "Leather & Co.", verified: true,
    image: "https://images.unsplash.com/photo-1598532163257-ae3c6b2524b6?q=80&w=800&auto=format&fit=crop", desc: "Genuine leather handbag with adjustable strap.",
    stock: 3,
    variants: { colors: [{ name: "Tan", hex: "#D97706" }, { name: "Black", hex: "#111827" }, { name: "Wine", hex: "#7F1D1D" }] },
  },
  {
    name: "Wireless earbuds", price: 15000, compareAtPrice: 21000, rating: 4.3, reviewsCount: 210, emoji: "🎧", color: "#0EA5E9",
    category: "Electronics", seller: "TechHub NG", verified: false,
    image: "https://images.unsplash.com/photo-1583343894790-5cff219de28a?q=80&w=800&auto=format&fit=crop", desc: "Bluetooth 5.3 earbuds with 30-hour battery life.",
    stock: 0,
  },
  {
    name: "Ankara fabric (6 yds)", price: 9500, rating: 4.9, reviewsCount: 41, emoji: "🧵", color: "#DB2777",
    category: "Accessories", seller: "Naija Fabrics", verified: true,
    image: "https://images.unsplash.com/photo-1552710307-537199cd41c0?q=80&w=800&auto=format&fit=crop", desc: "Premium wax print, 6 full yards, ready to sew.",
    stock: 22,
    variants: { colors: [{ name: "Coral", hex: "#DB2777" }, { name: "Indigo", hex: "#3730A3" }, { name: "Gold", hex: "#CA8A04" }] },
  },
  {
    name: "Smart watch", price: 32000, compareAtPrice: 39000, rating: 4.4, reviewsCount: 97, emoji: "⌚", color: "#059669",
    category: "Electronics", seller: "TechHub NG", verified: false,
    image: "https://images.unsplash.com/photo-1624096104992-9b4fa3a279dd?q=80&w=800&auto=format&fit=crop", desc: "Heart-rate tracking, notifications, 7-day battery.",
    stock: 6,
    variants: { colors: [{ name: "Black", hex: "#111827" }, { name: "Silver", hex: "#94A3B8" }] },
  },
  {
    name: "Sunglasses", price: 7500, rating: 4.5, reviewsCount: 33, emoji: "🕶️", color: "#475569",
    category: "Accessories", seller: "UrbanStep Store", verified: true,
    image: "https://images.unsplash.com/photo-1523884156331-22cc4f5df98d?q=80&w=800&auto=format&fit=crop", desc: "UV400 protection, lightweight polarized lenses.",
    stock: 9,
  },
  {
    name: "Signature leather wallet", price: 21500, rating: 4.9, reviewsCount: 12, emoji: "👛", color: "#7C5C36",
    category: "Trending", seller: "Leather & Co.", verified: true,
    image: "https://images.unsplash.com/photo-1588367941115-17cece88d036?q=80&w=800&auto=format&fit=crop", desc: "New arrival, already a customer favorite. Full-grain leather, card slots, slim profile.",
    stock: 5,
    variants: { colors: [{ name: "Cognac", hex: "#7C5C36" }, { name: "Black", hex: "#111827" }] },
  },
];

window.SITE_REVIEWS = [
  { stars: 5, text: "Fast delivery and the quality is exactly as shown. Will buy again!", who: "Chioma A." },
  { stars: 5, text: "Ordered on WhatsApp, got it the next day. Excellent service.", who: "Ibrahim S." },
  { stars: 4, text: "Good prices compared to the market. The site is easy to use.", who: "Blessing O." },
];
