/* Renders the whole site from SITE_CONFIG + SITE_LISTINGS.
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
  const saved = new Set();
  let filter = { type: "", city: "", max: "" };

  const money = (n) =>
    (cfg.currency === "USD" ? "$" : "\u20a6") + Number(n).toLocaleString("en-US");

  function applyTheme() {
    const r = document.documentElement;
    r.style.setProperty("--primary", cfg.colors.primary);
    r.style.setProperty("--accent", cfg.colors.accent);
    r.style.setProperty("--bg", cfg.colors.background);
    r.style.setProperty("--text", cfg.colors.text);
    r.dataset.font = cfg.font;
    document.title = cfg.siteName;
  }

  function matchesFocus(listing) {
    return cfg.listingFocus === "both" || listing.type === cfg.listingFocus;
  }

  function filteredListings() {
    return window.SITE_LISTINGS.filter(function (l) {
      if (!matchesFocus(l)) return false;
      if (filter.type && l.type !== filter.type) return false;
      if (filter.city && !esc(l.city).toLowerCase().includes(filter.city.toLowerCase())) return false;
      if (filter.max && l.price > Number(filter.max)) return false;
      return true;
    });
  }

  function listingImg(l) {
    return l.image
      ? '<div class="l-img" style="background:url(' + l.image + ') center/cover"></div>'
      : '<div class="l-img" style="background:' + (l.color || cfg.colors.primary) + '">' + (l.emoji || "\ud83c\udfe0") + "</div>";
  }

  function render() {
    applyTheme();

    document.getElementById("brand").textContent = cfg.siteName;
    document.getElementById("footer-brand").textContent =
      cfg.siteName + " \u00a9 " + new Date().getFullYear();
    document.getElementById("hero-title").textContent = cfg.siteName;
    document.getElementById("hero-tagline").textContent = cfg.tagline;
    document.getElementById("hero-eyebrow").textContent =
      cfg.listingFocus === "rent" ? "Homes for rent" : cfg.listingFocus === "sale" ? "Homes for sale" : "Find your next address";

    document.getElementById("search-bar").hidden = !cfg.features.search;
    const typeSelect = document.getElementById("s-type");
    Array.from(typeSelect.options).forEach(function (o) {
      o.hidden = o.value && cfg.listingFocus !== "both" && o.value !== cfg.listingFocus;
    });

    // Nav
    const nav = document.getElementById("nav");
    nav.innerHTML = "";
    [["#listings", "Listings"], ["#agent-section", "Agent"], ["#calc-section", "Calculator", "mortgageCalc"],
     ["#reviews-section", "Reviews", "testimonials"], ["#lead-section", "Contact"]].forEach(function (item) {
      if (item[2] && !cfg.features[item[2]]) return;
      const a = document.createElement("a");
      a.href = item[0]; a.textContent = item[1]; nav.appendChild(a);
    });

    // Header actions (saved badge)
    const actions = document.getElementById("header-actions");
    actions.innerHTML = "";
    if (cfg.features.savedListings) {
      const b = document.createElement("button");
      b.className = "badge-btn";
      b.innerHTML = 'Saved <span class="count" id="saved-count">0</span>';
      b.onclick = openSaved;
      actions.appendChild(b);
    }

    renderListings();

    // Agent
    document.getElementById("agent-name").textContent = cfg.agent.name;
    document.getElementById("agent-title").textContent = cfg.agent.title;
    document.getElementById("agent-bio").textContent = cfg.agent.bio;
    const photo = document.getElementById("agent-photo");
    photo.style.background = cfg.agent.photo
      ? "url(" + cfg.agent.photo + ") center/cover"
      : cfg.colors.primary;
    const agentActions = document.getElementById("agent-actions");
    agentActions.innerHTML = "";
    if (cfg.contact.whatsapp) {
      agentActions.innerHTML += '<a class="btn btn-primary" target="_blank" href="https://wa.me/' +
        cfg.contact.whatsapp + '?text=' + encodeURIComponent("Hi " + cfg.agent.name + ", I'd like to talk about a property.") +
        '">Chat on WhatsApp</a>';
    }
    if (cfg.contact.phone) {
      agentActions.innerHTML += '<a class="btn btn-outline" href="tel:' + cfg.contact.phone.replace(/\s+/g, "") + '">Call</a>';
    }

    // Mortgage calculator
    document.getElementById("calc-section").hidden = !cfg.features.mortgageCalc;

    // Reviews
    const revSection = document.getElementById("reviews-section");
    revSection.hidden = !cfg.features.testimonials;
    if (cfg.features.testimonials) {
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
    if (cfg.contact.phone) fc.innerHTML += '<a href="tel:' + cfg.contact.phone.replace(/\s+/g, "") + '">' + cfg.contact.phone + "</a>";
    if (cfg.contact.email) fc.innerHTML += '<a href="mailto:' + esc(cfg.contact.email) + '">' + esc(cfg.contact.email) + "</a>";
    if (cfg.contact.instagram) fc.innerHTML += '<a target="_blank" href="https://instagram.com/' + cfg.contact.instagram + '">Instagram</a>';
    if (cfg.contact.address) fc.innerHTML += "<span>" + esc(cfg.contact.address) + "</span>";

    updateSavedUi();
    runCalculator();
  }

  function renderListings() {
    const list = filteredListings();
    const grid = document.getElementById("listing-grid");
    grid.className = cfg.layout === "list" ? "list" : "grid";
    grid.innerHTML = "";
    document.getElementById("result-count").textContent = list.length + (list.length === 1 ? " listing" : " listings");
    document.getElementById("empty-state").hidden = list.length > 0;
    document.getElementById("listings-title").textContent =
      filter.type || filter.city || filter.max ? "Search results" : "Featured listings";

    list.forEach(function (l, i) {
      const idx = window.SITE_LISTINGS.indexOf(l);
      const card = document.createElement("div");
      card.className = "listing";
      card.dataset.open = idx;
      card.innerHTML = listingImg(l) +
        (l.featured ? '<span class="l-tag">Featured</span>' : "") +
        '<div class="l-body"><div class="l-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + '</div>' +
        '<div class="l-title">' + esc(l.title) + '</div>' +
        '<div class="l-loc">' + esc(l.city) + '</div>' +
        '<div class="l-meta">' +
        (l.beds ? '<span>' + l.beds + ' bed</span>' : "") +
        (l.baths ? '<span>' + l.baths + ' bath</span>' : "") +
        (l.sqft ? '<span>' + l.sqft.toLocaleString() + ' sqft</span>' : "") +
        "</div></div>" +
        (cfg.features.savedListings
          ? '<button class="save-btn' + (saved.has(idx) ? " active" : "") + '" data-save="' + idx + '" aria-label="Save">&#9829;</button>'
          : "");
      grid.appendChild(card);
    });
  }

  /* ----- listing modal ----- */
  function openModal(idx) {
    const l = window.SITE_LISTINGS[idx];
    if (!l) return;
    const box = document.getElementById("modal-box");
    box.innerHTML =
      '<div class="m-img" style="background:' + (l.image ? "url(" + l.image + ") center/cover" : (l.color || cfg.colors.primary)) + '">' +
      (l.image ? "" : (l.emoji || "\ud83c\udfe0")) + "</div>" +
      '<div class="m-body"><div class="m-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + "</div>" +
      '<div class="m-title">' + esc(l.title) + "</div>" +
      '<div class="m-loc">' + esc(l.address) + ", " + esc(l.city) + "</div>" +
      '<div class="m-meta">' +
      (l.beds ? "<span>" + l.beds + " bed</span>" : "") +
      (l.baths ? "<span>" + l.baths + " bath</span>" : "") +
      (l.sqft ? "<span>" + l.sqft.toLocaleString() + " sqft</span>" : "") +
      "</div>" +
      '<p class="m-desc">' + (esc(l.description) || "") + "</p>" +
      '<div class="m-actions">' +
      (cfg.features.whatsappInquiry && cfg.contact.whatsapp
        ? '<a class="btn btn-primary" target="_blank" href="https://wa.me/' + cfg.contact.whatsapp +
          "?text=" + encodeURIComponent("Hi! I'm interested in: " + l.title + " (" + l.city + ")") + '">Inquire on WhatsApp</a>'
        : "") +
      '<button class="btn btn-outline" id="m-close">Close</button>' +
      "</div></div>";
    document.getElementById("modal-overlay").hidden = false;
    document.getElementById("m-close").onclick = closeModal;
  }
  function closeModal() { document.getElementById("modal-overlay").hidden = true; }

  /* ----- saved listings drawer ----- */
  function openSaved() {
    document.getElementById("saved-drawer").hidden = false;
    document.getElementById("saved-overlay").hidden = false;
  }
  function closeSaved() {
    document.getElementById("saved-drawer").hidden = true;
    document.getElementById("saved-overlay").hidden = true;
  }
  function updateSavedUi() {
    const count = document.getElementById("saved-count");
    if (count) count.textContent = saved.size;
    const box = document.getElementById("saved-items");
    if (!box) return;
    box.innerHTML = "";
    if (saved.size === 0) {
      box.innerHTML = '<div class="cart-empty">No saved listings yet.</div>';
    }
    Array.from(saved).forEach(function (idx) {
      const l = window.SITE_LISTINGS[idx];
      if (!l) return;
      const row = document.createElement("div");
      row.className = "cart-item";
      row.innerHTML = "<span>" + esc(l.title) + "</span><strong>" + money(l.price) + "</strong>";
      box.appendChild(row);
    });
  }

  /* ----- mortgage calculator ----- */
  function runCalculator() {
    if (!cfg.features.mortgageCalc) return;
    const price = Number(document.getElementById("c-price").value) || 0;
    const down = Number(document.getElementById("c-down").value) || 0;
    const rate = Number(document.getElementById("c-rate").value) || 0;
    const years = Number(document.getElementById("c-years").value) || 1;
    const principal = Math.max(price - down, 0);
    const monthlyRate = rate / 100 / 12;
    const n = years * 12;
    let payment;
    if (monthlyRate === 0) {
      payment = principal / n;
    } else {
      payment = (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n));
    }
    document.getElementById("calc-output").textContent =
      isFinite(payment) ? money(Math.round(payment)) : "—";
  }
  ["c-price", "c-down", "c-rate", "c-years"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", runCalculator);
  });

  /* ----- search ----- */
  document.getElementById("search-bar").addEventListener("submit", function (e) {
    e.preventDefault();
    filter = {
      type: document.getElementById("s-type").value,
      city: document.getElementById("s-city").value,
      max: document.getElementById("s-max").value,
    };
    renderListings();
    document.getElementById("listings").scrollIntoView({ behavior: "smooth" });
  });

  /* ----- lead form ----- */
  document.getElementById("lead-form").addEventListener("submit", function (e) {
    e.preventDefault();
    const name = document.getElementById("l-name").value;
    const phone = document.getElementById("l-phone").value;
    const message = document.getElementById("l-message").value;
    if (cfg.features.whatsappInquiry && cfg.contact.whatsapp) {
      const text = "Hi, I'm " + name + " (" + phone + "). " + (message || "I'd like to know more about your listings.");
      window.open("https://wa.me/" + cfg.contact.whatsapp + "?text=" + encodeURIComponent(text), "_blank");
    } else if (cfg.contact.email) {
      window.location.href = "mailto:" + cfg.contact.email + "?subject=" + encodeURIComponent("Property inquiry from " + name) +
        "&body=" + encodeURIComponent("Phone: " + phone + "\n\n" + message);
    } else {
      alert("Connect a form backend or WhatsApp number here to receive inquiries.");
    }
  });

  /* ----- clicks ----- */
  document.addEventListener("click", function (e) {
    const t = e.target;
    if (t.id === "nav-toggle") {
      const nav = document.getElementById("nav");
      const open = nav.classList.toggle("open");
      t.setAttribute("aria-expanded", open ? "true" : "false");
      return;
    }
    if (t.closest("#nav a")) {
      document.getElementById("nav").classList.remove("open");
    }
    if (t.dataset.save !== undefined) {
      const idx = Number(t.dataset.save);
      saved.has(idx) ? saved.delete(idx) : saved.add(idx);
      t.classList.toggle("active");
      updateSavedUi();
      return;
    }
    const card = t.closest("[data-open]");
    if (card) openModal(Number(card.dataset.open));
  });
  document.getElementById("saved-close").onclick = closeSaved;
  document.getElementById("saved-overlay").onclick = closeSaved;
  document.getElementById("modal-overlay").onclick = function (e) {
    if (e.target.id === "modal-overlay") closeModal();
  };

  /* ----- live preview hook (used by the Wyntek customizer) ----- */
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "SITE_CONFIG_UPDATE" && e.data.config) {
      cfg = Object.assign({}, window.SITE_CONFIG, e.data.config);
      cfg.colors = Object.assign({}, window.SITE_CONFIG.colors, e.data.config.colors || {});
      cfg.features = Object.assign({}, window.SITE_CONFIG.features, e.data.config.features || {});
      cfg.agent = Object.assign({}, window.SITE_CONFIG.agent, e.data.config.agent || {});
      cfg.contact = Object.assign({}, window.SITE_CONFIG.contact, e.data.config.contact || {});
      window.SITE_CONFIG = cfg;
      render();
    }
  });

  // ---------------------------------------------------------------------
  // Live admin bootstrap: if this site has been connected to the Wyntek
  // admin (site.js sets WYNTEK_SITE_ID), fetch the owner's real, current
  // settings and SITE_LISTINGS before the first render, instead of the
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
        window.SITE_LISTINGS = data.items;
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
