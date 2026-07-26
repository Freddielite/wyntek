import path from "path";

/* ============================================================
   Template registry.
   Every customizable product points at one of these keys.
   Add a new template by: dropping its static files in
   template-core-<key>/, a live-preview copy in
   public/template-demo-<key>/, and registering it here.
   ============================================================ */

const HEX = /^#[0-9a-fA-F]{6}$/;
export const pickHex = (v, fallback) => (HEX.test(String(v || "")) ? v : fallback);
export const pickEnum = (v, options, fallback) => (options.includes(v) ? v : fallback);

// SSRF guard for any config field that ends up as an image URL fetched by
// the server-side preview renderer (lib/screenshot.js runs a real headless
// browser against attacker-suppliable config, unauthenticated). Only allow
// absolute https:// URLs and reject anything that resolves to a hostname
// literal for loopback/link-local/private ranges, so a visitor can't point
// the renderer at internal services or cloud metadata endpoints.
//
// Caveat: this only rejects obvious literal hosts (127.0.0.1, 169.254.x.x,
// 10.x/172.16-31.x/192.168.x, localhost, etc). It does NOT protect against
// DNS rebinding (a public hostname that resolves to a private IP at fetch
// time) since Chromium itself does the DNS resolution and fetch, outside
// our control at this layer. If that residual risk matters for your
// deployment, front the renderer's outbound fetches with a DNS-pinning
// proxy or an allowlist of known image hosts instead.
function isPrivateOrLoopbackHost(hostname) {
  const h = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h === "localhost" || h === "0.0.0.0" || h === "::1") return true;
  if (h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (/^127\./.test(h)) return true;
  if (/^10\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  if (/^169\.254\./.test(h)) return true; // link-local incl. cloud metadata (169.254.169.254)
  const m172 = h.match(/^172\.(\d{1,3})\./);
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true;
  if (/^f[cd][0-9a-f]{2}:/.test(h) || h.startsWith("fe80:")) return true; // IPv6 ULA / link-local
  return false;
}

export function sanitizeImageUrl(v, maxLen = 500) {
  const raw = String(v || "").trim().slice(0, maxLen);
  if (!raw) return "";
  let url;
  try {
    url = new URL(raw);
  } catch {
    return ""; // not an absolute URL -- also blocks javascript:, data:, relative paths, etc.
  }
  if (url.protocol !== "https:") return "";
  if (isPrivateOrLoopbackHost(url.hostname)) return "";
  return raw;
}

function sanitizeEcommerceConfig(input = {}) {
  const c = input || {};
  return {
    siteName: String(c.siteName || "My Store").slice(0, 60),
    tagline: String(c.tagline || "Quality products, delivered to your door.").slice(0, 140),
    siteType: pickEnum(c.siteType, ["ecommerce", "landing"], "ecommerce"),
    colors: {
      primary: pickHex(c.colors?.primary, "#F76B1C"),
      accent: pickHex(c.colors?.accent, "#E8175D"),
      background: pickHex(c.colors?.background, "#FFFFFF"),
      text: pickHex(c.colors?.text, "#14171F"),
    },
    font: pickEnum(c.font, ["sans", "serif", "rounded"], "sans"),
    layout: pickEnum(c.layout, ["grid", "list"], "grid"),
    features: {
      cart: !!(c.features?.cart ?? true),
      wishlist: !!(c.features?.wishlist ?? false),
      reviews: !!(c.features?.reviews ?? true),
      whatsappOrder: !!(c.features?.whatsappOrder ?? true),
    },
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    currency: "NGN",
  };
}

function sanitizeEcommerceProConfig(input = {}) {
  const c = input || {};
  const categories = Array.isArray(c.categories) ? c.categories.slice(0, 10) : [];
  return {
    siteName: String(c.siteName || "My Store").slice(0, 60),
    tagline: String(c.tagline || "Quality products, delivered to your door.").slice(0, 140),
    siteType: pickEnum(c.siteType, ["ecommerce", "landing"], "ecommerce"),
    colors: {
      primary: pickHex(c.colors?.primary, "#F76B1C"),
      accent: pickHex(c.colors?.accent, "#E8175D"),
      background: pickHex(c.colors?.background, "#FFFFFF"),
      text: pickHex(c.colors?.text, "#14171F"),
    },
    font: pickEnum(c.font, ["sans", "serif", "rounded"], "sans"),
    layout: pickEnum(c.layout, ["grid", "list"], "grid"),
    features: {
      cart: !!(c.features?.cart ?? true),
      wishlist: !!(c.features?.wishlist ?? true),
      reviews: !!(c.features?.reviews ?? true),
      whatsappOrder: !!(c.features?.whatsappOrder ?? true),
      categories: !!(c.features?.categories ?? true),
      filters: !!(c.features?.filters ?? true),
      variants: !!(c.features?.variants ?? true),
      stockBadges: !!(c.features?.stockBadges ?? true),
    },
    categories: categories.length
      ? categories.map((cat) => String(cat).slice(0, 30)).filter(Boolean)
      : ["All", "Footwear", "Bags", "Electronics", "Accessories"],
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    currency: "NGN",
  };
}

function sanitizeEcommerceEliteConfig(input = {}) {
  const c = input || {};
  const categories = Array.isArray(c.categories) ? c.categories.slice(0, 10) : [];
  return {
    siteName: String(c.siteName || "My Store").slice(0, 60),
    tagline: String(c.tagline || "Quality products, delivered to your door.").slice(0, 140),
    siteType: pickEnum(c.siteType, ["ecommerce", "landing"], "ecommerce"),
    colors: {
      primary: pickHex(c.colors?.primary, "#F76B1C"),
      accent: pickHex(c.colors?.accent, "#E8175D"),
      background: pickHex(c.colors?.background, "#FFFFFF"),
      text: pickHex(c.colors?.text, "#14171F"),
    },
    font: pickEnum(c.font, ["sans", "serif", "rounded"], "sans"),
    layout: pickEnum(c.layout, ["grid", "list"], "grid"),
    fxRate: Math.min(Math.max(Number(c.fxRate) || 1600, 100), 5000),
    features: {
      cart: !!(c.features?.cart ?? true),
      wishlist: !!(c.features?.wishlist ?? true),
      reviews: !!(c.features?.reviews ?? true),
      whatsappOrder: !!(c.features?.whatsappOrder ?? true),
      categories: !!(c.features?.categories ?? true),
      filters: !!(c.features?.filters ?? true),
      variants: !!(c.features?.variants ?? true),
      stockBadges: !!(c.features?.stockBadges ?? true),
      currencyToggle: !!(c.features?.currencyToggle ?? true),
      customerAccounts: !!(c.features?.customerAccounts ?? true),
      cartRecovery: !!(c.features?.cartRecovery ?? true),
    },
    categories: categories.length
      ? categories.map((cat) => String(cat).slice(0, 30)).filter(Boolean)
      : ["All", "Footwear", "Bags", "Electronics", "Accessories"],
    cartRecoveryEndpoint: String(c.cartRecoveryEndpoint || "").slice(0, 300),
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    currency: pickEnum(c.currency, ["NGN", "USD"], "NGN"),
  };
}

function sanitizeRealEstateConfig(input = {}) {
  const c = input || {};
  return {
    siteName: String(c.siteName || "Prestige Homes").slice(0, 60),
    tagline: String(c.tagline || "Find a place you'll love to call home.").slice(0, 140),
    listingFocus: pickEnum(c.listingFocus, ["sale", "rent", "both"], "both"),
    colors: {
      primary: pickHex(c.colors?.primary, "#0F5132"),
      accent: pickHex(c.colors?.accent, "#D4AF37"),
      background: pickHex(c.colors?.background, "#F7F5F0"),
      text: pickHex(c.colors?.text, "#161512"),
    },
    font: pickEnum(c.font, ["sans", "serif", "rounded"], "serif"),
    layout: pickEnum(c.layout, ["grid", "list"], "grid"),
    features: {
      search: !!(c.features?.search ?? true),
      savedListings: !!(c.features?.savedListings ?? true),
      mortgageCalc: !!(c.features?.mortgageCalc ?? true),
      testimonials: !!(c.features?.testimonials ?? true),
      whatsappInquiry: !!(c.features?.whatsappInquiry ?? true),
    },
    agent: {
      name: String(c.agent?.name || "Ada Okonkwo").slice(0, 60),
      title: String(c.agent?.title || "Principal Agent").slice(0, 60),
      bio: String(c.agent?.bio || "Helping families find the right home for over 10 years.").slice(0, 220),
      photo: sanitizeImageUrl(c.agent?.photo, 300),
    },
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      phone: String(c.contact?.phone || "").replace(/[^\d+ ]/g, "").slice(0, 25),
      address: String(c.contact?.address || "").slice(0, 160),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    currency: pickEnum(c.currency, ["NGN", "USD"], "NGN"),
  };
}

function sanitizeRealEstateProConfig(input = {}) {
  const c = input || {};
  const stats = Array.isArray(c.stats) ? c.stats.slice(0, 4) : [];
  return {
    siteName: String(c.siteName || "Prestige Homes").slice(0, 60),
    tagline: String(c.tagline || "Find a place you'll love to call home.").slice(0, 140),
    listingFocus: pickEnum(c.listingFocus, ["sale", "rent", "both"], "both"),
    colors: {
      primary: pickHex(c.colors?.primary, "#0F5132"),
      accent: pickHex(c.colors?.accent, "#D4AF37"),
      background: pickHex(c.colors?.background, "#F7F5F0"),
      text: pickHex(c.colors?.text, "#161512"),
    },
    font: pickEnum(
      c.font,
      ["modern", "elegant", "classic", "rounded", "editorial", "minimal", "luxury", "geometric"],
      "editorial"
    ),
    layout: pickEnum(c.layout, ["grid", "list", "showcase"], "showcase"),
    stats: stats.length
      ? stats.map((s) => ({
          value: String(s?.value || "").slice(0, 12),
          label: String(s?.label || "").slice(0, 40),
        }))
      : [
          { value: "500+", label: "Properties sold" },
          { value: "12", label: "Years in business" },
          { value: "98%", label: "Client satisfaction" },
        ],
    features: {
      search: !!(c.features?.search ?? true),
      advancedFilters: !!(c.features?.advancedFilters ?? true),
      savedListings: !!(c.features?.savedListings ?? true),
      mortgageCalc: !!(c.features?.mortgageCalc ?? true),
      testimonials: !!(c.features?.testimonials ?? true),
      whatsappInquiry: !!(c.features?.whatsappInquiry ?? true),
      gallery: !!(c.features?.gallery ?? true),
      mapView: !!(c.features?.mapView ?? true),
      compareListings: !!(c.features?.compareListings ?? true),
      darkMode: !!(c.features?.darkMode ?? true),
    },
    agent: {
      name: String(c.agent?.name || "Ada Okonkwo").slice(0, 60),
      title: String(c.agent?.title || "Principal Agent").slice(0, 60),
      bio: String(c.agent?.bio || "Helping families find the right home for over 10 years.").slice(0, 220),
      photo: sanitizeImageUrl(c.agent?.photo, 300),
    },
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      phone: String(c.contact?.phone || "").replace(/[^\d+ ]/g, "").slice(0, 25),
      address: String(c.contact?.address || "").slice(0, 160),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    currency: pickEnum(c.currency, ["NGN", "USD"], "NGN"),
  };
}

function sanitizeRealEstateEliteConfig(input = {}) {
  const c = input || {};
  const stats = Array.isArray(c.stats) ? c.stats.slice(0, 4) : [];
  const team = Array.isArray(c.team) ? c.team.slice(0, 6) : [];
  return {
    siteName: String(c.siteName || "Prestige Homes Elite").slice(0, 60),
    tagline: String(c.tagline || "Exceptional properties, handled with discretion.").slice(0, 140),
    listingFocus: pickEnum(c.listingFocus, ["sale", "rent", "both"], "both"),
    colors: {
      primary: pickHex(c.colors?.primary, "#0F5132"),
      accent: pickHex(c.colors?.accent, "#D4AF37"),
      background: pickHex(c.colors?.background, "#F7F5F0"),
      text: pickHex(c.colors?.text, "#161512"),
    },
    font: pickEnum(
      c.font,
      ["noir", "modern", "elegant", "classic", "rounded", "editorial", "minimal", "luxury", "geometric", "heritage"],
      "noir"
    ),
    layout: pickEnum(c.layout, ["grid", "list", "showcase"], "showcase"),
    heroImage: sanitizeImageUrl(c.heroImage, 500),
    fxRate: Math.min(Math.max(Number(c.fxRate) || 1600, 100), 5000),
    stats: stats.length
      ? stats.map((s) => ({
          value: String(s?.value || "").slice(0, 12),
          label: String(s?.label || "").slice(0, 40),
        }))
      : [
          { value: "1.2B+", label: "In properties closed" },
          { value: "18", label: "Years in business" },
          { value: "100%", label: "Client confidentiality" },
          { value: "40+", label: "Off-market listings" },
        ],
    features: {
      search: !!(c.features?.search ?? true),
      advancedFilters: !!(c.features?.advancedFilters ?? true),
      savedListings: !!(c.features?.savedListings ?? true),
      mortgageCalc: !!(c.features?.mortgageCalc ?? true),
      testimonials: !!(c.features?.testimonials ?? true),
      whatsappInquiry: !!(c.features?.whatsappInquiry ?? true),
      gallery: !!(c.features?.gallery ?? true),
      mapView: !!(c.features?.mapView ?? true),
      compareListings: !!(c.features?.compareListings ?? true),
      darkMode: !!(c.features?.darkMode ?? true),
      exclusiveCollection: !!(c.features?.exclusiveCollection ?? true),
      virtualTours: !!(c.features?.virtualTours ?? true),
      amenityTags: !!(c.features?.amenityTags ?? true),
      neighborhoodGuide: !!(c.features?.neighborhoodGuide ?? true),
      teamShowcase: !!(c.features?.teamShowcase ?? true),
      currencyToggle: !!(c.features?.currencyToggle ?? true),
      printBrochure: !!(c.features?.printBrochure ?? true),
      privateAccessGate: !!(c.features?.privateAccessGate ?? true),
    },
    team: team.length
      ? team.map((a) => ({
          name: String(a?.name || "").slice(0, 60),
          title: String(a?.title || "").slice(0, 60),
          bio: String(a?.bio || "").slice(0, 220),
          photo: sanitizeImageUrl(a?.photo, 300),
        }))
      : [
          { name: "Ada Okonkwo", title: "Principal Broker", bio: "18 years placing Lagos' most discreet transactions.", photo: "" },
          { name: "Chidi Umeh", title: "Senior Agent, Waterfront", bio: "Specialist in Banana Island & Eko Atlantic listings.", photo: "" },
        ],
    contact: {
      whatsapp: String(c.contact?.whatsapp || "").replace(/\D/g, "").slice(0, 20),
      email: String(c.contact?.email || "").slice(0, 150),
      phone: String(c.contact?.phone || "").replace(/[^\d+ ]/g, "").slice(0, 25),
      address: String(c.contact?.address || "").slice(0, 160),
      instagram: String(c.contact?.instagram || "").replace(/[^a-zA-Z0-9._]/g, "").slice(0, 40),
    },
    accessRequestEndpoint: String(c.accessRequestEndpoint || "").slice(0, 300),
    currency: pickEnum(c.currency, ["NGN", "USD"], "NGN"),
  };
}

/* ------------------------------------------------------------------------
   The customizer's live preview is rendered server-side by
   lib/screenshot.js (a headless browser renders the real template and we
   hand the buyer a screenshot, not the template's code) — see
   app/api/preview-screenshot/route.js. `demoDataFile` tells the renderer
   which file holds the sample catalog (products.js / listings.js) to
   inline.

   `files` (used by generateTemplateZip in lib/customizer.js) is the full,
   real bundle a paying buyer actually receives — unrelated to the preview.
   ------------------------------------------------------------------------ */

export const TEMPLATES = {
  ecommerce: {
    label: "Online Store",
    coreDir: path.join(process.cwd(), "template-core"),
    demoDataFile: "products.js",
    files: ["index.html", "style.css", "app.js", "products.js", "README.txt", "admin/index.html", "admin/admin.js"],
    sanitizeConfig: sanitizeEcommerceConfig,
  },
  ecommercePro: {
    label: "Online Store Pro",
    coreDir: path.join(process.cwd(), "template-core-ecommerce-pro"),
    demoDataFile: "products.js",
    files: ["index.html", "style.css", "app.js", "products.js", "README.txt", "admin/index.html", "admin/admin.js"],
    sanitizeConfig: sanitizeEcommerceProConfig,
  },
  ecommerceElite: {
    label: "Online Store Elite",
    coreDir: path.join(process.cwd(), "template-core-ecommerce-elite"),
    demoDataFile: "products.js",
    // Note: api/cart-recovery.js is a serverless function meant for the
    // buyer's own backend. It's never loaded by the browser, so the
    // screenshot renderer never touches it, and it isn't served by any
    // public route.
    files: ["index.html", "style.css", "app.js", "products.js", "README.txt", "admin/index.html", "admin/admin.js", "api/cart-recovery.js"],
    sanitizeConfig: sanitizeEcommerceEliteConfig,
  },
  realestate: {
    label: "Real Estate",
    coreDir: path.join(process.cwd(), "template-core-realestate"),
    demoDataFile: "listings.js",
    files: ["index.html", "style.css", "app.js", "listings.js", "README.txt", "admin/index.html", "admin/admin.js"],
    sanitizeConfig: sanitizeRealEstateConfig,
  },
  realestatePro: {
    label: "Real Estate Pro",
    coreDir: path.join(process.cwd(), "template-core-realestate-pro"),
    demoDataFile: "listings.js",
    files: ["index.html", "style.css", "app.js", "listings.js", "README.txt", "admin/index.html", "admin/admin.js"],
    sanitizeConfig: sanitizeRealEstateProConfig,
  },
  realestateElite: {
    label: "Real Estate Elite",
    coreDir: path.join(process.cwd(), "template-core-realestate-elite"),
    demoDataFile: "listings.js",
    // Note: api/request-access.js — same reasoning as cart-recovery.js above.
    files: ["index.html", "style.css", "app.js", "listings.js", "README.txt", "admin/index.html", "admin/admin.js", "api/request-access.js"],
    sanitizeConfig: sanitizeRealEstateEliteConfig,
  },
  // logistics / logisticsPro / logisticsElite now register through the
  // uploaded-template manifest system (data/uploaded-templates.json) instead
  // of being hardcoded here — see the template.json manifests shipped
  // alongside template-core-logistics*. They're picked up automatically by
  // uploadedMap()/lookup() below once uploaded via the admin "Upload
  // template" button.
};

export const DEFAULT_TEMPLATE_KEY = "ecommerce";

// Uploaded (self-registered) templates are merged in at lookup time so every
// consumer of the registry treats them exactly like the built-in six. Lazy
// require avoids a circular import (uploaded-templates imports helpers here).
function uploadedMap() {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require("@/lib/uploaded-templates");
    return mod.uploadedEntriesMapSync ? mod.uploadedEntriesMapSync() : {};
  } catch {
    return {};
  }
}

function lookup(templateKey) {
  if (Object.prototype.hasOwnProperty.call(TEMPLATES, templateKey)) return TEMPLATES[templateKey];
  const up = uploadedMap();
  return up[templateKey] || null;
}

export function resolveTemplate(templateKey) {
  return lookup(templateKey) || TEMPLATES[DEFAULT_TEMPLATE_KEY];
}

export function templateKeyOrDefault(templateKey) {
  return lookup(templateKey) ? templateKey : DEFAULT_TEMPLATE_KEY;
}

// Strict lookup for the public demo route: an unknown key should 404, not
// silently fall back to the default template. Includes uploaded templates.
export function getTemplateStrict(templateKey) {
  return lookup(templateKey);
}

// All templates (built-in + uploaded) as a flat {key: entry} map.
export function allTemplates() {
  return { ...TEMPLATES, ...uploadedMap() };
}
