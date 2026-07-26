// Same stock photo the elite template ships as its own default, reused here
// so the "locked" preview shows *a* photo rather than a jarring blank panel.
const ELITE_DEMO_HERO = "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1800&auto=format&fit=crop";
const DEMO_CONTACT = { whatsapp: "", email: "", phone: "", address: "", instagram: "" };

const REALESTATE_KEYS = new Set(["realestate", "realestatePro", "realestateElite"]);
const ECOMMERCE_KEYS = new Set(["ecommerce", "ecommercePro", "ecommerceElite"]);
const LOGISTICS_KEYS = new Set(["logistics", "logisticsPro", "logisticsElite"]);

/*
 * Before a preview visitor unlocks the live preview (see
 * /api/preview-unlock and the gate in app/customize/page.js), personal or
 * identifying fields -- the buyer's real phone/email/social handles,
 * uploaded photos, and backend endpoint URLs they've entered -- are
 * swapped for generic demo values before being sent into the iframe.
 * Colors, fonts, copy, and layout still show live: that's the part of the
 * customizer that's supposed to be freely explorable. Only the buyer's
 * real personal/media details are held back until they unlock.
 *
 * No server-only imports here on purpose -- this runs in the browser.
 */
export function redactConfigForPreview(templateKey, config) {
  const c = { ...config };

  if (ECOMMERCE_KEYS.has(templateKey)) {
    c.contact = { whatsapp: "", email: "", instagram: "" };
    if (templateKey === "ecommerceElite") c.cartRecoveryEndpoint = "";
  }

  if (REALESTATE_KEYS.has(templateKey)) {
    c.contact = { ...DEMO_CONTACT };
    if (c.agent) c.agent = { ...c.agent, photo: "" };
    if (templateKey === "realestateElite") {
      c.heroImage = ELITE_DEMO_HERO;
      c.accessRequestEndpoint = "";
      if (Array.isArray(c.team)) c.team = c.team.map((m) => ({ ...m, photo: "" }));
    }
  }

  if (LOGISTICS_KEYS.has(templateKey)) {
    c.contact = { whatsapp: "", email: "", phone: "", address: "" };
    if (templateKey === "logisticsElite") c.apiBase = "";
  }

  return c;
}
