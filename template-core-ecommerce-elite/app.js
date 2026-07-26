/* Renders the whole site from SITE_CONFIG + SITE_PRODUCTS.
   Also listens for postMessage config updates so the Wyntek
   customizer can live-preview changes (harmless in production). */
(function () {
  // Escapes a value before it's concatenated into innerHTML, so config
  // fields (which can come from a customer's own input) can't break out
  // of the intended markup and inject script/HTML.
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  let cfg = window.SITE_CONFIG;
  const cart = []; // { i, variant, qty }
  const wished = new Set();
  let activeCategory = "All";
  let sortMode = "";
  let openProductIdx = null;
  let selectedVariant = {}; // { size, color }
  let heroIdx = 0;
  let heroTimer = null;
  let countdownTimer = null;
  let dealsDeadline = null;
  let displayCurrency = null; // set from cfg.currency on first render
  let recoveryShown = false;
  let selectedDeliveryZone = null;
  let appliedCoupon = null; // { code, pct }
  let couponError = "";
  const SYMBOL = { NGN: "\u20a6", USD: "$" };

  function naira(n) {
    const cur = displayCurrency || cfg.currency;
    let amount = Number(n) || 0;
    if (cur !== cfg.currency) {
      const rate = Number(cfg.fxRate) || 1600;
      amount = cfg.currency === "NGN" ? amount / rate : amount * rate;
    }
    const decimals = cur === "USD" && amount < 1000 ? 2 : 0;
    return SYMBOL[cur] + amount.toLocaleString("en-US", { maximumFractionDigits: decimals });
  }

  const ACCOUNT_KEY = "wyntek_account";
  const ORDERS_KEY = "wyntek_orders";
  function getAccount() {
    try { return JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null"); } catch { return null; }
  }
  function setAccount(acc) {
    try {
      if (acc) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(acc));
      else localStorage.removeItem(ACCOUNT_KEY);
    } catch { /* storage unavailable */ }
  }
  function getOrders() {
    try { return JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]"); } catch { return []; }
  }
  function addOrder(order) {
    const orders = getOrders();
    orders.unshift(order);
    try { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders.slice(0, 20))); } catch { /* storage unavailable */ }
  }

  /* ---- font loading: only fetch the font pair actually selected ---- */
  const FONT_MAP = {
    sans: "family=Poppins:wght@600;700;800&family=Inter:wght@400;500;600",
    serif: "family=Fraunces:opsz,wght@9..144,500;9..144,700&family=Inter:wght@400;500;600",
    rounded: "family=Baloo+2:wght@600;700;800&family=Nunito+Sans:wght@400;600;700",
  };
  let currentFontKey = null;
  function loadFont(key) {
    const map = FONT_MAP[key] ? key : "sans";
    if (currentFontKey === map) return;
    currentFontKey = map;
    const old = document.getElementById("google-font-link");
    if (old) old.remove();
    const link = document.createElement("link");
    link.id = "google-font-link";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?" + FONT_MAP[map] + "&display=swap";
    document.head.appendChild(link);
  }

  function hexLuminance(hex) {
    const h = (hex || "#FFFFFF").replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return 1;
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }

  function applyTheme() {
    const r = document.documentElement;
    r.style.setProperty("--primary", cfg.colors.primary);
    r.style.setProperty("--accent", cfg.colors.accent);
    r.style.setProperty("--bg", cfg.colors.background);
    r.style.setProperty("--text", cfg.colors.text);

    // Elite ships in both light and dark palettes. Derive the surface colors
    // from the background so cards, borders and muted text stay legible
    // either way, instead of hardcoding one theme's values.
    const isDark = hexLuminance(cfg.colors.background) < 0.5;
    if (isDark) {
      r.style.setProperty("--card", "#1B1D24");
      r.style.setProperty("--surface", "#15171D");
      r.style.setProperty("--line", "#2B2E37");
      r.style.setProperty("--muted", "#9CA3AF");
    } else {
      r.style.setProperty("--card", "#FFFFFF");
      r.style.setProperty("--surface", "#F6F7F9");
      r.style.setProperty("--line", "#EAEBEF");
      r.style.setProperty("--muted", "#6B7280");
    }

    r.dataset.font = cfg.font;
    loadFont(cfg.font);
    document.title = cfg.siteName;
  }

  function stars(rating) {
    const r = Math.round(Number(rating) || 0);
    return "\u2605".repeat(r) + "\u2606".repeat(Math.max(0, 5 - r));
  }

  function stockInfo(p) {
    const stock = p.stock === undefined ? null : Number(p.stock);
    if (stock === null) return { label: "", cls: "" };
    if (stock <= 0) return { label: "Out of stock", cls: "stock-out" };
    if (stock <= 5) return { label: "Low stock", cls: "stock-low" };
    return { label: "In stock", cls: "stock-in" };
  }

  function deliveryEstimatorHtml() {
    if (!cfg.features.deliveryEstimator || !cfg.deliveryZones) return "";
    const zones = Object.keys(cfg.deliveryZones);
    if (!zones.length) return "";
    if (!selectedDeliveryZone || !cfg.deliveryZones[selectedDeliveryZone]) selectedDeliveryZone = zones[0];
    const eta = cfg.deliveryZones[selectedDeliveryZone] || "";
    return '<div class="delivery-estimator">' +
      '<label for="delivery-city">Check delivery time</label>' +
      '<div class="delivery-row">' +
      '<select id="delivery-city">' +
      zones.map((z) => '<option value="' + z + '"' + (z === selectedDeliveryZone ? " selected" : "") + '>' + z + '</option>').join("") +
      '</select>' +
      '<span class="delivery-eta">Arrives in <strong>' + eta + '</strong></span>' +
      '</div></div>';
  }

  function variantKey(v) {
    return [v.size || "", v.color || ""].join("|");
  }

  function filteredProducts() {
    let list = window.SITE_PRODUCTS.map((p, i) => ({ p, i }));
    if (cfg.features.categories && activeCategory !== "All") {
      list = list.filter((x) => x.esc(p.category) === activeCategory);
    }
    if (cfg.features.filters && sortMode === "low") list = list.slice().sort((a, b) => a.p.price - b.p.price);
    if (cfg.features.filters && sortMode === "high") list = list.slice().sort((a, b) => b.p.price - a.p.price);
    return list;
  }

  /* ---------------- hero carousel ---------------- */
  function heroSlides() {
    const isShop = cfg.siteType === "ecommerce";
    const catLine = cfg.features.categories && cfg.categories && cfg.categories.length > 1
      ? cfg.categories.filter((c) => c !== "All").slice(0, 4).join(" \u00b7 ")
      : "New arrivals every week";
    return [
      { eyebrow: isShop ? "Welcome" : "About us", title: cfg.siteName, text: cfg.tagline,
        cta: isShop ? "Shop now" : "See what we do", emoji: "\ud83d\uded2" },
      { eyebrow: "Easy ordering", title: "Order in one tap", text: "Add to cart and check out straight to WhatsApp \u2014 pay on delivery or by transfer, your choice.",
        cta: "Start shopping", emoji: "\ud83d\udcac" },
      { eyebrow: "Browse by category", title: catLine, text: "Filter by category, sort by price, and find exactly what you're after in seconds.",
        cta: "See flash deals", emoji: "\u2728" },
    ];
  }
  function renderHero() {
    const track = document.getElementById("hero-track");
    const dots = document.getElementById("hero-dots");
    const slides = heroSlides();
    track.innerHTML = slides.map((s) =>
      '<div class="hero-slide"><div class="wrap hero-inner">' +
        '<div class="hero-copy"><div class="hero-eyebrow">' + esc(s.eyebrow) + '</div>' +
        '<h1>' + esc(s.title) + '</h1><p>' + esc(s.text) + '</p>' +
        '<a href="#products" class="btn btn-primary hero-cta-btn">' + esc(s.cta) + '</a></div>' +
        '<div class="hero-art">' + esc(s.emoji) + '</div>' +
      '</div></div>'
    ).join("");
    dots.innerHTML = slides.map((_, i) =>
      '<button class="' + (i === heroIdx ? "active" : "") + '" data-hero-dot="' + i + '" aria-label="Slide ' + (i + 1) + '"></button>'
    ).join("");
    goHero(heroIdx);
    dots.querySelectorAll("[data-hero-dot]").forEach((b) => {
      b.onclick = function () { goHero(Number(b.dataset.heroDot)); restartHeroTimer(); };
    });
  }
  function goHero(i) {
    const slides = heroSlides();
    heroIdx = ((i % slides.length) + slides.length) % slides.length;
    const track = document.getElementById("hero-track");
    if (track) track.style.transform = "translateX(-" + (heroIdx * 100) + "%)";
    document.querySelectorAll("[data-hero-dot]").forEach((b, idx) => b.classList.toggle("active", idx === heroIdx));
  }
  function restartHeroTimer() {
    if (heroTimer) clearInterval(heroTimer);
    heroTimer = setInterval(() => goHero(heroIdx + 1), 5000);
  }

  /* ---------------- flash deals ---------------- */
  function dealProducts() {
    const withDeal = window.SITE_PRODUCTS
      .map((p, i) => ({ p, i }))
      .filter((x) => x.p.compareAtPrice && x.p.compareAtPrice > x.p.price);
    return (withDeal.length ? withDeal : window.SITE_PRODUCTS.map((p, i) => ({ p, i }))).slice(0, 4);
  }
  function renderDeals() {
    const row = document.getElementById("deals-row");
    row.innerHTML = "";
    dealProducts().forEach(({ p, i }) => {
      const pct = p.compareAtPrice ? Math.round(100 - (p.price / p.compareAtPrice) * 100) : null;
      const img = p.image
        ? '<div class="p-img" style="background:url(' + p.image + ') center/cover"></div>'
        : '<div class="p-img" style="background:' + (p.color || cfg.colors.primary) + '">' + (p.emoji || "\ud83d\uded2") + "</div>";
      const card = document.createElement("div");
      card.className = "deal-card";
      card.innerHTML = img + (pct ? '<div class="ribbon">-' + pct + '%</div>' : "") +
        '<div class="p-body"><div class="p-name">' + esc(p.name) + '</div>' +
        '<div class="p-price-row"><span class="p-price">' + naira(p.price) + '</span>' +
        (p.compareAtPrice ? '<span class="p-price-old">' + naira(p.compareAtPrice) + '</span>' : "") + '</div></div>';
      card.onclick = function () { openProduct(i); };
      row.appendChild(card);
    });
  }
  function renderCountdown() {
    if (!dealsDeadline) {
      dealsDeadline = new Date();
      dealsDeadline.setHours(23, 59, 59, 999);
    }
    const el = document.getElementById("deals-countdown");
    if (!el) return;
    const diff = Math.max(0, dealsDeadline - new Date());
    const h = Math.floor(diff / 3.6e6);
    const m = Math.floor((diff % 3.6e6) / 6e4);
    const s = Math.floor((diff % 6e4) / 1000);
    const pad = (n) => String(n).padStart(2, "0");
    el.innerHTML = "Ends in " +
      '<span class="box">' + pad(h) + '</span>:<span class="box">' + pad(m) + '</span>:<span class="box">' + pad(s) + '</span>';
  }

  function render() {
    applyTheme();
    if (displayCurrency === null) displayCurrency = cfg.currency;
    const isShop = cfg.siteType === "ecommerce";

    const brandEl = document.getElementById("brand");
    brandEl.textContent = cfg.siteName;
    if (cfg.badge) {
      const pill = document.createElement("span");
      pill.className = "brand-badge";
      pill.textContent = cfg.badge;
      brandEl.appendChild(pill);
    }
    const stripEl = document.getElementById("top-strip");
    if (stripEl) {
      stripEl.innerHTML = (cfg.features.verifiedSellers || cfg.features.deliveryEstimator)
        ? "Nationwide delivery &middot; <strong>Verified sellers</strong> &middot; Secure payments"
        : "Free WhatsApp ordering &middot; <strong>Pay on delivery available</strong>";
    }
    document.getElementById("footer-brand").textContent = cfg.siteName;
    document.getElementById("footer-tagline").textContent = cfg.tagline;
    document.getElementById("footer-copy").textContent = cfg.siteName + " \u00a9 " + new Date().getFullYear();
    document.getElementById("products-title").textContent = isShop ? "Our products" : "What we offer";
    renderHero();
    restartHeroTimer();

    // Nav
    const nav = document.getElementById("nav");
    nav.innerHTML = "";
    [["#products", isShop ? "Shop" : "Services"], ["#reviews-section", "Reviews"]].forEach(([href, label]) => {
      if (href === "#reviews-section" && !cfg.features.reviews) return;
      const a = document.createElement("a");
      a.href = href; a.textContent = label; nav.appendChild(a);
    });
    document.getElementById("footer-reviews-link").style.display = cfg.features.reviews ? "" : "none";

    // Header actions (cart badge)
    const actions = document.getElementById("header-actions");
    actions.innerHTML = "";
    if (cfg.features.currencyToggle) {
      const c = document.createElement("button");
      c.className = "currency-toggle";
      c.textContent = (displayCurrency || cfg.currency) === "NGN" ? "\u20a6 NGN" : "$ USD";
      c.onclick = function () {
        displayCurrency = displayCurrency === "NGN" ? "USD" : "NGN";
        render();
      };
      actions.appendChild(c);
    }
    if (cfg.features.customerAccounts) {
      const acc = getAccount();
      const a = document.createElement("button");
      a.className = "account-btn";
      a.textContent = acc ? acc.name.split(" ")[0] : "Account";
      a.onclick = openAccount;
      actions.appendChild(a);
    }
    if (isShop && cfg.features.cart) {
      const b = document.createElement("button");
      b.className = "badge-btn";
      b.innerHTML = 'Cart <span class="count" id="cart-count">0</span>';
      b.onclick = openCart;
      actions.appendChild(b);
    }

    // Flash deals (shop only)
    document.getElementById("deals-section").hidden = !isShop;
    if (isShop) { renderDeals(); renderCountdown(); }
    if (countdownTimer) clearInterval(countdownTimer);
    if (isShop) countdownTimer = setInterval(renderCountdown, 1000);

    // Toolbar: category pills + sort
    const toolbar = document.getElementById("toolbar");
    toolbar.hidden = !isShop || (!cfg.features.categories && !cfg.features.filters);
    const pillsWrap = document.getElementById("cat-pills");
    pillsWrap.innerHTML = "";
    pillsWrap.hidden = !cfg.features.categories;
    if (cfg.features.categories) {
      const cats = ["All"].concat((cfg.categories || []).filter((c) => c !== "All"));
      cats.forEach((cat) => {
        const btn = document.createElement("button");
        btn.className = "cat-pill" + (cat === activeCategory ? " active" : "");
        btn.textContent = cat;
        btn.onclick = function () { activeCategory = cat; render(); };
        pillsWrap.appendChild(btn);
      });
    }
    const sortSel = document.getElementById("price-sort");
    sortSel.hidden = !cfg.features.filters;
    sortSel.value = sortMode;
    sortSel.onchange = function () { sortMode = sortSel.value; render(); };

    // Products
    const grid = document.getElementById("product-grid");
    const list = filteredProducts();
    grid.className = cfg.layout === "list" ? "list" : "grid";
    grid.innerHTML = "";
    document.getElementById("empty-state").hidden = list.length > 0;
    list.forEach(function ({ p, i }) {
      const card = document.createElement("div");
      card.className = "product";
      card.onclick = function (e) {
        if (e.target.closest(".wish")) return;
        openProduct(i);
      };
      const img = p.image
        ? '<div class="p-img" style="background:url(' + p.image + ') center/cover"></div>'
        : '<div class="p-img" style="background:' + (p.color || cfg.colors.primary) + '">' + (p.emoji || "\ud83d\uded2") + "</div>";
      const stock = stockInfo(p);
      const stockBadge = cfg.features.stockBadges && stock.label
        ? '<div class="stock-badge ' + stock.cls + '">' + stock.label + "</div>" : "";
      const pct = p.compareAtPrice && p.compareAtPrice > p.price ? Math.round(100 - (p.price / p.compareAtPrice) * 100) : null;
      let actionsHtml = "";
      if (isShop) {
        actionsHtml = '<div class="p-actions"><button class="btn btn-primary" data-open="' + i + '">' +
          (stock.cls === "stock-out" ? "Sold out" : "View & add") + "</button></div>";
      }
      card.innerHTML = img + (pct ? '<div class="ribbon">-' + pct + '%</div>' : "") + stockBadge +
        '<div class="p-body">' +
        (cfg.features.categories && esc(p.category) ? '<div class="p-cat">' + esc(p.category) + "</div>" : "") +
        (cfg.features.verifiedSellers && esc(p.seller)
          ? '<div class="p-seller">' + esc(p.seller) + (p.verified ? ' <span class="seller-check" title="Verified seller">&#10003;</span>' : "") + "</div>"
          : "") +
        (p.rating ? '<div class="p-rating"><span class="stars">' + stars(p.rating) + '</span><span>(' + (p.reviewsCount || 0) + ')</span></div>' : "") +
        '<div class="p-name">' + esc(p.name) + "</div>" +
        (isShop ? '<div class="p-price-row"><span class="p-price">' + naira(p.price) + '</span>' +
          (pct ? '<span class="p-price-old">' + naira(p.compareAtPrice) + '</span>' : "") + '</div>' : "") +
        actionsHtml + "</div>" +
        (isShop && cfg.features.wishlist
          ? '<button class="wish' + (wished.has(i) ? " active" : "") + '" data-wish="' + i + '" aria-label="Save">&#9829;</button>'
          : "");
      grid.appendChild(card);
    });

    // Reviews
    const revSection = document.getElementById("reviews-section");
    revSection.hidden = !cfg.features.reviews;
    if (cfg.features.reviews) {
      const wrap = document.getElementById("reviews");
      wrap.innerHTML = "";
      window.SITE_REVIEWS.forEach(function (r) {
        const d = document.createElement("div");
        d.className = "review";
        d.innerHTML = '<div class="stars">' + "\u2605".repeat(r.stars) + "</div><p>\u201c" + esc(r.text) +
          '\u201d</p><div class="who">' + esc(r.who) + "</div>";
        wrap.appendChild(d);
      });
    }

    // Footer contact
    const fc = document.getElementById("footer-contact");
    fc.innerHTML = "";
    if (cfg.contact.whatsapp) fc.innerHTML += '<a target="_blank" href="https://wa.me/' + cfg.contact.whatsapp + '">WhatsApp</a>';
    if (cfg.contact.email) fc.innerHTML += '<a href="mailto:' + esc(cfg.contact.email) + '">' + esc(cfg.contact.email) + "</a>";
    if (cfg.contact.instagram) fc.innerHTML += '<a target="_blank" href="https://instagram.com/' + cfg.contact.instagram + '">Instagram</a>';

    updateCartUi();
  }

  /* ----- product detail modal (variant picker) ----- */
  function openProduct(i) {
    openProductIdx = i;
    selectedVariant = {};
    const p = window.SITE_PRODUCTS[i];
    if (p.variants?.sizes?.length) selectedVariant.size = p.variants.sizes[0];
    if (p.variants?.colors?.length) selectedVariant.color = p.variants.colors[0].name;
    renderProductModal();
    document.getElementById("product-overlay").hidden = false;
    document.getElementById("product-modal").hidden = false;
  }
  function closeProduct() {
    document.getElementById("product-overlay").hidden = true;
    document.getElementById("product-modal").hidden = true;
    openProductIdx = null;
  }
  function renderProductModal() {
    if (openProductIdx === null) return;
    const p = window.SITE_PRODUCTS[openProductIdx];
    const stock = stockInfo(p);
    const soldOut = stock.cls === "stock-out";
    const pct = p.compareAtPrice && p.compareAtPrice > p.price ? Math.round(100 - (p.price / p.compareAtPrice) * 100) : null;
    const img = p.image
      ? '<div class="pm-img" style="background:url(' + p.image + ') center/cover"></div>'
      : '<div class="pm-img" style="background:' + (p.color || cfg.colors.primary) + '">' + (p.emoji || "\ud83d\uded2") + "</div>";

    let variantsHtml = "";
    if (cfg.features.variants && p.variants?.sizes?.length) {
      variantsHtml += '<div class="variant-group"><div class="variant-label">Size</div><div class="variant-options">' +
        p.variants.sizes.map((s) =>
          '<button class="variant-chip' + (selectedVariant.size === s ? " active" : "") + '" data-size="' + s + '">' + s + "</button>"
        ).join("") + "</div></div>";
    }
    if (cfg.features.variants && p.variants?.colors?.length) {
      variantsHtml += '<div class="variant-group"><div class="variant-label">Color</div><div class="variant-options">' +
        p.variants.colors.map((c) =>
          '<button class="variant-swatch' + (selectedVariant.color === c.name ? " active" : "") + '" style="background:' + c.hex +
          '" data-color="' + c.name + '" title="' + c.name + '"></button>'
        ).join("") + "</div></div>";
    }

    document.getElementById("product-modal-body").innerHTML = img +
      (cfg.features.categories && esc(p.category) ? '<div class="pm-cat">' + esc(p.category) + "</div>" : "") +
      (cfg.features.verifiedSellers && esc(p.seller)
        ? '<div class="p-seller">Sold by ' + esc(p.seller) + (p.verified ? ' <span class="seller-check" title="Verified seller">&#10003;</span> <span class="seller-label">Verified</span>' : "") + "</div>"
        : "") +
      (p.rating ? '<div class="p-rating"><span class="stars">' + stars(p.rating) + '</span><span>(' + (p.reviewsCount || 0) + ' reviews)</span></div>' : "") +
      '<div class="pm-name">' + esc(p.name) + "</div>" +
      '<div class="p-price-row"><span class="pm-price">' + naira(p.price) + '</span>' +
      (pct ? '<span class="p-price-old">' + naira(p.compareAtPrice) + '</span><span class="p-discount">' + pct + '% off</span>' : "") + '</div>' +
      (cfg.features.stockBadges && stock.label ? '<div class="pm-stock" style="color:' +
        (soldOut ? "var(--muted)" : stock.cls === "stock-low" ? "var(--warning)" : "var(--success)") + '">' + stock.label + "</div>" : "") +
      (esc(p.desc) ? '<p class="pm-desc">' + esc(p.desc) + "</p>" : "") +
      variantsHtml +
      deliveryEstimatorHtml() +
      '<div class="pm-actions">' +
      (cfg.features.cart ? '<button class="btn btn-primary" id="pm-add"' + (soldOut ? " disabled" : "") + ">" +
        (soldOut ? "Sold out" : "Add to cart") + "</button>" : "") +
      (cfg.features.whatsappOrder && !soldOut
        ? '<a class="btn btn-outline" target="_blank" id="pm-whatsapp">Order on WhatsApp</a>' : "") +
      "</div>";

    document.querySelectorAll("[data-size]").forEach((el) => {
      el.onclick = function () { selectedVariant.size = el.dataset.size; renderProductModal(); };
    });
    document.querySelectorAll("[data-color]").forEach((el) => {
      el.onclick = function () { selectedVariant.color = el.dataset.color; renderProductModal(); };
    });
    const deliverySel = document.getElementById("delivery-city");
    if (deliverySel) deliverySel.onchange = function () { selectedDeliveryZone = deliverySel.value; renderProductModal(); };
    const addBtn = document.getElementById("pm-add");
    if (addBtn) addBtn.onclick = function () { addToCart(openProductIdx, { ...selectedVariant }); closeProduct(); openCart(); };
    const waBtn = document.getElementById("pm-whatsapp");
    if (waBtn) {
      const variantTxt = [selectedVariant.size ? "Size " + selectedVariant.size : "", selectedVariant.color || ""]
        .filter(Boolean).join(", ");
      waBtn.href = "https://wa.me/" + cfg.contact.whatsapp + "?text=" +
        encodeURIComponent("Hi! I want to order: " + p.name + (variantTxt ? " (" + variantTxt + ")" : "") + " - " + naira(p.price));
    }
  }

  /* ----- account modal ----- */
  function openAccount() {
    renderAccountModal();
    document.getElementById("account-overlay").hidden = false;
    document.getElementById("account-modal").hidden = false;
  }
  function closeAccount() {
    document.getElementById("account-overlay").hidden = true;
    document.getElementById("account-modal").hidden = true;
  }
  function renderAccountModal() {
    const acc = getAccount();
    const body = document.getElementById("account-modal-body");
    if (!acc) {
      body.innerHTML =
        '<div class="am-title">Sign in</div>' +
        '<div class="am-sub">Save your name and email so we can show your order history here. This stays on this device only.</div>' +
        '<div class="am-field"><label>Name</label><input type="text" id="acc-name" placeholder="Your name"></div>' +
        '<div class="am-field"><label>Email</label><input type="email" id="acc-email" placeholder="you@example.com"></div>' +
        '<button class="btn btn-primary btn-block" id="acc-save">Continue</button>';
      document.getElementById("acc-save").onclick = function () {
        const name = document.getElementById("acc-name").value.trim();
        const email = document.getElementById("acc-email").value.trim();
        if (!name || !email.includes("@")) return;
        setAccount({ name, email });
        renderAccountModal();
        render();
      };
      return;
    }
    const orders = getOrders();
    body.innerHTML =
      '<div class="am-welcome"><div class="am-title">Hi, ' + acc.name.split(" ")[0] + "</div>" +
      '<button class="link-btn" id="acc-signout">Sign out</button></div>' +
      '<div class="am-sub">' + acc.email + "</div>" +
      '<div class="am-orders">' +
      (orders.length
        ? orders.map((o) =>
            '<div class="am-order"><div class="ao-date">' + o.date + '</div><div class="ao-items">' + esc(o.items) +
            '</div><div class="ao-total">' + esc(o.total) + "</div></div>"
          ).join("")
        : '<div class="am-empty-orders">No orders yet. Anything you check out with WhatsApp will show up here.</div>') +
      "</div>";
    document.getElementById("acc-signout").onclick = function () {
      setAccount(null);
      renderAccountModal();
      render();
    };
  }

  /* ----- cart recovery (exit-intent) ----- */
  function maybeShowRecovery() {
    if (!cfg.features.cartRecovery || recoveryShown || cart.length === 0) return;
    recoveryShown = true;
    const body = document.getElementById("recovery-modal-body");
    body.innerHTML =
      '<div class="rm-title">Leaving already?</div>' +
      '<div class="rm-sub">Your cart is saved for now, but leave your email and we\u2019ll make sure someone follows up so you don\u2019t lose it.</div>' +
      '<div class="am-field"><label>Email</label><input type="email" id="rec-email" placeholder="you@example.com"></div>' +
      '<button class="btn btn-primary btn-block" id="rec-send">Save my cart</button>';
    document.getElementById("recovery-overlay").hidden = false;
    document.getElementById("recovery-modal").hidden = false;
    document.getElementById("rec-send").onclick = function () {
      const email = document.getElementById("rec-email").value.trim();
      if (!email.includes("@")) return;
      const items = cart.map((c) => window.SITE_PRODUCTS[c.i].name + " x" + c.qty).join(", ");
      const total = naira(cart.reduce((s, c) => s + window.SITE_PRODUCTS[c.i].price * c.qty, 0));
      const endpoint = cfg.cartRecoveryEndpoint || "/api/cart-recovery";
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, items, total }),
      }).catch(() => {});
      body.innerHTML = '<div class="rm-title">Got it!</div><div class="rm-done">We\u2019ll be in touch at ' + email + ".</div>";
      setTimeout(closeRecovery, 1800);
    };
  }
  function closeRecovery() {
    document.getElementById("recovery-overlay").hidden = true;
    document.getElementById("recovery-modal").hidden = true;
  }
  document.addEventListener("mouseout", function (e) {
    if (e.clientY <= 0) maybeShowRecovery();
  });

  /* ----- cart ----- */
  function addToCart(i, variant) {
    const key = variantKey(variant);
    const found = cart.find((c) => c.i === i && variantKey(c.variant) === key);
    found ? found.qty++ : cart.push({ i, variant, qty: 1 });
    updateCartUi();
  }
  function openCart() {
    document.getElementById("cart-drawer").hidden = false;
    document.getElementById("cart-overlay").hidden = false;
  }
  function closeCart() {
    document.getElementById("cart-drawer").hidden = true;
    document.getElementById("cart-overlay").hidden = true;
  }
  function variantLabel(v) {
    return [v.size ? "Size " + v.size : "", v.color || ""].filter(Boolean).join(" \u00b7 ");
  }
  function updateCartUi() {
    const count = document.getElementById("cart-count");
    if (count) count.textContent = cart.reduce((s, c) => s + c.qty, 0);
    const box = document.getElementById("cart-items");
    box.innerHTML = "";
    if (cart.length === 0) {
      box.innerHTML = '<div class="cart-empty">Your cart is empty.</div>';
    }
    cart.forEach(function (c, idx) {
      const p = window.SITE_PRODUCTS[c.i];
      const vLabel = variantLabel(c.variant || {});
      const row = document.createElement("div");
      row.className = "cart-item";
      row.innerHTML = '<div class="ci-info"><span>' + esc(p.name) + "</span>" +
        (vLabel ? '<span class="ci-variant">' + vLabel + "</span>" : "") + "</div>" +
        '<span class="qty"><button data-dec="' + idx + '">\u2212</button>' + c.qty +
        '<button data-inc="' + idx + '">+</button></span><strong>' + naira(p.price * c.qty) + "</strong>";
      box.appendChild(row);
    });

    const subtotal = cart.reduce((s, c) => s + window.SITE_PRODUCTS[c.i].price * c.qty, 0);
    const couponWrap = document.getElementById("cart-coupon");
    const showCoupon = cfg.features.couponCodes && cfg.coupons && Object.keys(cfg.coupons).length > 0;
    if (couponWrap) couponWrap.hidden = !showCoupon;

    const discountPct = appliedCoupon ? appliedCoupon.pct : 0;
    const discountAmt = Math.round((subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal - discountAmt);

    const subRow = document.getElementById("cart-subtotal-row");
    const discRow = document.getElementById("cart-discount-row");
    if (subRow) subRow.hidden = !(showCoupon && appliedCoupon);
    if (discRow) discRow.hidden = !(showCoupon && appliedCoupon);
    const subEl = document.getElementById("cart-subtotal");
    if (subEl) subEl.textContent = naira(subtotal);
    const discEl = document.getElementById("cart-discount");
    if (discEl) discEl.textContent = "-" + naira(discountAmt);

    const msgEl = document.getElementById("coupon-msg");
    if (msgEl) {
      if (couponError) { msgEl.textContent = couponError; msgEl.className = "coupon-msg error"; }
      else if (appliedCoupon) { msgEl.textContent = "\u2713 \"" + appliedCoupon.code + "\" applied"; msgEl.className = "coupon-msg success"; }
      else { msgEl.textContent = ""; msgEl.className = "coupon-msg"; }
    }

    document.getElementById("cart-total").textContent = naira(total);
  }
  function applyCoupon() {
    const input = document.getElementById("coupon-input");
    if (!input) return;
    const code = input.value.trim().toUpperCase();
    couponError = "";
    if (!code) { couponError = "Enter a code."; appliedCoupon = null; updateCartUi(); return; }
    const pct = cfg.coupons ? cfg.coupons[code] : undefined;
    if (pct === undefined) { couponError = "That code isn't valid."; appliedCoupon = null; }
    else { appliedCoupon = { code, pct }; }
    updateCartUi();
  }

  document.addEventListener("click", function (e) {
    const t = e.target;
    if (t.dataset.open !== undefined) openProduct(Number(t.dataset.open));
    if (t.dataset.wish !== undefined) {
      const i = Number(t.dataset.wish);
      wished.has(i) ? wished.delete(i) : wished.add(i);
      t.classList.toggle("active");
    }
    if (t.dataset.inc !== undefined) { cart[Number(t.dataset.inc)].qty++; updateCartUi(); }
    if (t.dataset.dec !== undefined) {
      const c = cart[Number(t.dataset.dec)];
      c.qty--; if (c.qty <= 0) cart.splice(cart.indexOf(c), 1);
      updateCartUi();
    }
  });
  document.getElementById("cart-close").onclick = closeCart;
  document.getElementById("cart-overlay").onclick = closeCart;
  document.getElementById("product-close").onclick = closeProduct;
  document.getElementById("product-overlay").onclick = closeProduct;
  document.getElementById("account-close").onclick = closeAccount;
  document.getElementById("account-overlay").onclick = closeAccount;
  document.getElementById("recovery-close").onclick = closeRecovery;
  document.getElementById("recovery-overlay").onclick = closeRecovery;
  document.getElementById("hero-prev").onclick = function () { goHero(heroIdx - 1); restartHeroTimer(); };
  document.getElementById("hero-next").onclick = function () { goHero(heroIdx + 1); restartHeroTimer(); };
  document.getElementById("cart-checkout").onclick = function () {
    if (cart.length === 0) return;
    const itemsTxt = cart.map((c) => {
      const p = window.SITE_PRODUCTS[c.i];
      const vLabel = variantLabel(c.variant || {});
      return esc(p.name) + (vLabel ? " (" + vLabel + ")" : "") + " x" + c.qty;
    }).join(", ");
    const subtotal = cart.reduce((s, c) => s + window.SITE_PRODUCTS[c.i].price * c.qty, 0);
    const discountAmt = appliedCoupon ? Math.round((subtotal * appliedCoupon.pct) / 100) : 0;
    const totalTxt = naira(Math.max(0, subtotal - discountAmt)) +
      (appliedCoupon ? " (coupon " + appliedCoupon.code + " applied)" : "");
    if (cfg.features.customerAccounts) {
      addOrder({ date: new Date().toLocaleDateString(), items: itemsTxt, total: totalTxt });
    }
    if (cfg.features.whatsappOrder && cfg.contact.whatsapp) {
      window.open("https://wa.me/" + cfg.contact.whatsapp + "?text=" +
        encodeURIComponent("Hello! I want to order: " + itemsTxt + ". Total: " + totalTxt), "_blank");
    } else {
      alert("Connect your payment provider here (Paystack, Flutterwave, etc).");
    }
  };
  const couponBtn = document.getElementById("coupon-apply");
  if (couponBtn) couponBtn.onclick = applyCoupon;
  const couponInput = document.getElementById("coupon-input");
  if (couponInput) couponInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } });

  /* ----- live preview hook (used by the Wyntek customizer) ----- */
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "SITE_CONFIG_UPDATE" && e.data.config) {
      cfg = Object.assign({}, cfg, e.data.config);
      cfg.colors = Object.assign({}, window.SITE_CONFIG.colors, e.data.config.colors || {});
      cfg.features = Object.assign({}, window.SITE_CONFIG.features, e.data.config.features || {});
      cfg.contact = Object.assign({}, window.SITE_CONFIG.contact, e.data.config.contact || {});
      cfg.categories = e.data.config.categories || window.SITE_CONFIG.categories;
      displayCurrency = cfg.currency;
      render();
    }
  });

  // ---------------------------------------------------------------------
  // Live admin bootstrap: if this site has been connected to the Wyntek
  // admin (site.js sets WYNTEK_SITE_ID), fetch the owner's real, current
  // settings and SITE_PRODUCTS before the first render, instead of the
  // bundled demo data. Falls back to the bundled static data on any
  // failure (offline, not yet provisioned, API unreachable) so the site
  // always renders something rather than breaking.
  // ---------------------------------------------------------------------
  // Shows a plain "this copy isn't licensed" screen instead of the site.
  // Only used when there's no site ID at all (a raw/stripped copy that
  // never went through a real download) or the server explicitly says
  // this ID isn't recognized -- never for a network hiccup or the admin
  // server being briefly unreachable, which fall back to rendering with
  // the bundled data instead (see wyntekBootAndRender below).
  function wyntekShowUnlicensed() {
    var buyUrl = window.WYNTEK_STORE_URL || "";
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><title>Not licensed</title>' +
      '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;' +
      'justify-content:center;font-family:-apple-system,BlinkMacSystemFont,' +
      '"Segoe UI",Roboto,sans-serif;background:#171512;color:#f7f5f0;' +
      'text-align:center;padding:24px;box-sizing:border-box}' +
      '.wl-box{max-width:420px}h1{font-size:20px;margin:0 0 10px}' +
      'p{color:#b8b3a4;font-size:14px;line-height:1.5;margin:0 0 20px}' +
      'a{display:inline-block;background:#0f5132;color:#fff;text-decoration:none;' +
      'padding:11px 22px;border-radius:999px;font-size:14px;font-weight:600}</style></head>' +
      '<body><div class="wl-box"><h1>This copy isn\'t licensed</h1>' +
      '<p>This site needs a valid purchase to run. If you\'re the owner and think ' +
      "this is a mistake, contact support.</p>" +
      (buyUrl ? '<a href="' + buyUrl + '">Get a licensed copy</a>' : "") +
      "</div></body>";
  }

  function wyntekBootAndRender() {
    function doRender() {
      render();
    }
    // A missing/tampered license flag (not a missing siteId -- a real
    // purchase without active hosting legitimately has no siteId) is what
    // actually means "not a licensed download".
    if (typeof window.WYNTEK_LICENSED === "undefined") {
      wyntekShowUnlicensed();
      return;
    }
    if (!window.WYNTEK_API_BASE) {
      doRender();
      return;
    }
    var base = window.WYNTEK_API_BASE.replace(/\/$/, "");

    function applyData(data) {
      if (data && data.config) {
        cfg = data.config;
        window.SITE_CONFIG = cfg;
      }
      if (data && Array.isArray(data.items)) {
        window.SITE_PRODUCTS = data.items;
      }
      doRender();
    }

    // Legacy/fallback path: an explicit siteId baked in at download time.
    // Still how a copy downloaded before its buyer registers a domain
    // works, and how a copy downloaded after hosting was already active
    // works even before a domain gets registered.
    function bySiteId(id) {
      if (!id) {
        doRender();
        return;
      }
      var url = base + "/api/sites/" + id;
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 6000) : null;
      fetch(url, controller ? { signal: controller.signal } : {})
        .then(function (res) {
          if (timer) clearTimeout(timer);
          if (res.status === 404) {
            // Server explicitly doesn't recognize this site ID -- not a
            // network problem, this copy really isn't a valid download.
            wyntekShowUnlicensed();
            throw new Error("wyntek-unlicensed");
          }
          if (!res.ok) throw new Error("bad response");
          return res.json();
        })
        .then(applyData)
        .catch(function (err) {
          if (err && err.message === "wyntek-unlicensed") return; // already showed the block screen
          doRender(); // network hiccup / server briefly down -- don't punish a real customer for that
        });
    }

    // Tried first: resolve by this deployment's own domain, so granting/
    // revoking/moving hosting takes effect without the buyer ever
    // touching a file. A 403 here means a domain IS registered but has
    // been revoked (show the block screen). A 404/network issue just
    // means no domain is registered yet -- fall back to whatever siteId
    // was baked in at download time, exactly the old behavior.
    var domainUrl = base + "/api/sites/resolve?domain=" + encodeURIComponent(window.location.hostname);
    fetch(domainUrl)
      .then(function (res) {
        if (res.status === 403) {
          wyntekShowUnlicensed();
          throw new Error("wyntek-unlicensed");
        }
        if (!res.ok) throw new Error("no-domain-match");
        return res.json();
      })
      .then(applyData)
      .catch(function (err) {
        if (err && err.message === "wyntek-unlicensed") return;
        bySiteId(window.WYNTEK_SITE_ID || "");
      });
  }

  wyntekBootAndRender();
})();
