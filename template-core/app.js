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
  const cart = [];
  const wished = new Set();
  let heroIdx = 0;
  let heroTimer = null;
  let countdownTimer = null;
  let dealsDeadline = null;

  const naira = (n) =>
    (cfg.currency === "NGN" ? "\u20a6" : "$") + Number(n).toLocaleString("en-NG");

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

  function applyTheme() {
    const r = document.documentElement;
    r.style.setProperty("--primary", cfg.colors.primary);
    r.style.setProperty("--accent", cfg.colors.accent);
    r.style.setProperty("--bg", cfg.colors.background);
    r.style.setProperty("--text", cfg.colors.text);
    r.dataset.font = cfg.font;
    loadFont(cfg.font);
    document.title = cfg.siteName;
  }

  function stars(rating) {
    const r = Math.round(Number(rating) || 0);
    return "\u2605".repeat(r) + "\u2606".repeat(Math.max(0, 5 - r));
  }

  /* ---------------- hero carousel ---------------- */
  function heroSlides() {
    const isShop = cfg.siteType === "ecommerce";
    return [
      {
        eyebrow: isShop ? "Welcome" : "About us",
        title: cfg.siteName,
        text: cfg.tagline,
        cta: isShop ? "Shop now" : "See what we do",
        emoji: "\ud83d\uded2",
      },
      {
        eyebrow: "Easy ordering",
        title: "Order in one tap",
        text: "Add to cart and check out straight to WhatsApp \u2014 pay on delivery or by transfer, your choice.",
        cta: "Start shopping",
        emoji: "\ud83d\udcac",
      },
      {
        eyebrow: "This week",
        title: "New arrivals, weekly",
        text: "Fresh stock lands every week, and the best deals move fast \u2014 check the flash deals below.",
        cta: "See flash deals",
        emoji: "\u2728",
      },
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
    goHero(heroIdx, true);
    dots.querySelectorAll("[data-hero-dot]").forEach((b) => {
      b.onclick = function () { goHero(Number(b.dataset.heroDot)); restartHeroTimer(); };
    });
  }
  function goHero(i, skipClamp) {
    const slides = heroSlides();
    heroIdx = ((i % slides.length) + slides.length) % slides.length;
    const track = document.getElementById("hero-track");
    if (track) track.style.transform = "translateX(-" + (heroIdx * 100) + "%)";
    document.querySelectorAll("[data-hero-dot]").forEach((b, idx) => {
      b.classList.toggle("active", idx === heroIdx);
    });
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
      card.onclick = function () {
        const el = document.getElementById("product-grid");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      };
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
    const isShop = cfg.siteType === "ecommerce";

    document.getElementById("brand").textContent = cfg.siteName;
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

    // Products
    const grid = document.getElementById("product-grid");
    grid.className = cfg.layout === "list" ? "list" : "grid";
    grid.innerHTML = "";
    window.SITE_PRODUCTS.forEach(function (p, i) {
      const card = document.createElement("div");
      card.className = "product";
      const img = p.image
        ? '<div class="p-img" style="background:url(' + p.image + ') center/cover"></div>'
        : '<div class="p-img" style="background:' + (p.color || cfg.colors.primary) + '">' + (p.emoji || "\ud83d\uded2") + "</div>";
      const pct = p.compareAtPrice && p.compareAtPrice > p.price ? Math.round(100 - (p.price / p.compareAtPrice) * 100) : null;
      let actionsHtml = "";
      if (isShop) {
        actionsHtml = '<div class="p-actions">' +
          (cfg.features.cart ? '<button class="btn btn-primary" data-add="' + i + '">Add to cart</button>' : "") +
          (cfg.features.whatsappOrder
            ? '<a class="btn btn-outline" target="_blank" href="https://wa.me/' + cfg.contact.whatsapp +
              "?text=" + encodeURIComponent("Hi! I want to order: " + p.name + " (" + naira(p.price) + ")") +
              '">Order on WhatsApp</a>'
            : "") +
          "</div>";
      }
      card.innerHTML = img + (pct ? '<div class="ribbon">-' + pct + '%</div>' : "") +
        '<div class="p-body">' +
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

  /* ----- cart ----- */
  function openCart() {
    document.getElementById("cart-drawer").hidden = false;
    document.getElementById("cart-overlay").hidden = false;
  }
  function closeCart() {
    document.getElementById("cart-drawer").hidden = true;
    document.getElementById("cart-overlay").hidden = true;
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
      const row = document.createElement("div");
      row.className = "cart-item";
      row.innerHTML = "<span>" + esc(p.name) + "</span>" +
        '<span class="qty"><button data-dec="' + idx + '">\u2212</button>' + c.qty +
        '<button data-inc="' + idx + '">+</button></span><strong>' + naira(p.price * c.qty) + "</strong>";
      box.appendChild(row);
    });
    document.getElementById("cart-total").textContent =
      naira(cart.reduce((s, c) => s + window.SITE_PRODUCTS[c.i].price * c.qty, 0));
  }

  document.addEventListener("click", function (e) {
    const t = e.target;
    if (t.dataset.add !== undefined) {
      const i = Number(t.dataset.add);
      const found = cart.find((c) => c.i === i);
      found ? found.qty++ : cart.push({ i: i, qty: 1 });
      updateCartUi(); openCart();
    }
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
  document.getElementById("hero-prev").onclick = function () { goHero(heroIdx - 1); restartHeroTimer(); };
  document.getElementById("hero-next").onclick = function () { goHero(heroIdx + 1); restartHeroTimer(); };
  document.getElementById("cart-checkout").onclick = function () {
    if (cfg.features.whatsappOrder && cfg.contact.whatsapp) {
      const lines = cart.map((c) => window.SITE_PRODUCTS[c.i].name + " x" + c.qty).join(", ");
      window.open("https://wa.me/" + cfg.contact.whatsapp + "?text=" +
        encodeURIComponent("Hello! I want to order: " + lines), "_blank");
    } else {
      alert("Connect your payment provider here (Paystack, Flutterwave, etc).");
    }
  };

  /* ----- live preview hook (used by the Wyntek customizer) ----- */
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "SITE_CONFIG_UPDATE" && e.data.config) {
      cfg = Object.assign({}, cfg, e.data.config);
      cfg.colors = Object.assign({}, window.SITE_CONFIG.colors, e.data.config.colors || {});
      cfg.features = Object.assign({}, window.SITE_CONFIG.features, e.data.config.features || {});
      cfg.contact = Object.assign({}, window.SITE_CONFIG.contact, e.data.config.contact || {});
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
