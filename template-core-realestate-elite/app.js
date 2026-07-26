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
  const compared = new Set();
  const unlocked = new Set(); // idx of exclusive listings a visitor has requested access to (this session)
  let filter = { type: "", city: "", max: "", beds: "", baths: "", min: 0 };
  let galleryIdx = 0;
  let leafletLoaded = false;
  let mapInstance = null;
  let displayCurrency = null; // set from cfg.currency on first render
  let statsAnimated = false;
  let pendingGateIdx = null;

  const SYMBOL = { NGN: "\u20a6", USD: "$" };

  function money(n) {
    const cur = displayCurrency || cfg.currency;
    let amount = Number(n) || 0;
    if (cur !== cfg.currency) {
      const rate = Number(cfg.fxRate) || 1600;
      amount = cfg.currency === "NGN" ? amount / rate : amount * rate;
    }
    const decimals = cur === "USD" && amount < 1000 ? 2 : 0;
    return SYMBOL[cur] + amount.toLocaleString("en-US", { maximumFractionDigits: decimals });
  }

  /* ---- font loading: only fetch the font pair actually selected ---- */
  const FONT_MAP = {
    noir: "family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=Sora:wght@300;400;500;600",
    modern: "family=Inter:wght@400;500;600;700",
    elegant: "family=Playfair+Display:wght@500;600;700&family=Lora:wght@400;500",
    classic: "family=Cormorant+Garamond:wght@500;600;700&family=Source+Serif+4:wght@400;500",
    rounded: "family=Quicksand:wght@500;600;700&family=Nunito+Sans:wght@400;600",
    editorial: "family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600",
    minimal: "family=Manrope:wght@400;500;600;700",
    luxury: "family=DM+Serif+Display&family=DM+Sans:wght@400;500;600",
    geometric: "family=Poppins:wght@500;600;700&family=Work+Sans:wght@400;500",
    heritage: "family=Libre+Caslon+Display&family=Libre+Franklin:wght@400;500;600",
  };
  let currentFontKey = null;
  function loadFont(key) {
    if (currentFontKey === key || !FONT_MAP[key]) return;
    currentFontKey = key;
    const old = document.getElementById("google-font-link");
    if (old) old.remove();
    const link = document.createElement("link");
    link.id = "google-font-link";
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?" + FONT_MAP[key] + "&display=swap";
    document.head.appendChild(link);
  }

  /* ---- Noir / Ivory theme ----
     Elite ships dark ("noir") by default -- that's the signature look,
     not a toggle most buyers are expected to flip. "Ivory" is offered
     as the one alternate mode. Controlled by features.darkMode:
     true -> defaults to noir, false -> defaults to ivory. Either way
     the visitor's last choice is remembered per-browser. */
  function applyThemeMode() {
    // localStorage can throw (not just return null) in restricted-origin
    // contexts -- Puppeteer's page.setContent() screenshot renders, Safari
    // private browsing, storage-blocking extensions/iframes. An uncaught
    // throw here would abort this entire script before render() ever runs,
    // leaving the whole page blank, so this must never be unguarded.
    let stored = null;
    try { stored = localStorage.getItem("wyntek-theme"); } catch { /* storage unavailable */ }
    const mode = stored || (cfg.features.darkMode === false ? "ivory" : "noir");
    document.documentElement.dataset.theme = mode;
  }
  function toggleThemeMode() {
    const cur = document.documentElement.dataset.theme === "noir" ? "ivory" : "noir";
    document.documentElement.dataset.theme = cur;
    try { localStorage.setItem("wyntek-theme", cur); } catch { /* storage unavailable */ }
    applyTheme();
  }

  function applyTheme() {
    const r = document.documentElement;
    r.style.setProperty("--primary", cfg.colors.primary);
    r.style.setProperty("--accent", cfg.colors.accent);
    r.dataset.font = cfg.font;
    loadFont(cfg.font);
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
      if (filter.min && l.price < Number(filter.min)) return false;
      if (filter.beds && l.beds < Number(filter.beds)) return false;
      if (filter.baths && l.baths < Number(filter.baths)) return false;
      return true;
    });
  }

  function isGated(l, idx) {
    return !!(cfg.features.privateAccessGate && l.exclusive && !l.openAccess && !unlocked.has(idx));
  }

  const PLACEHOLDER_ICON = '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/>' +
    '<path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/></svg>';
  function listingImg(l, extraClass) {
    const cls = "l-img" + (extraClass ? " " + extraClass : "");
    if (l.images && l.images.length) {
      return '<div class="' + cls + '" style="background:url(' + l.images[0] + ') center/cover"></div>';
    }
    return '<div class="' + cls + ' l-img-placeholder">' + PLACEHOLDER_ICON + "</div>";
  }

  function badgesHtml(l) {
    let html = "";
    if (l.exclusive) html += '<span class="l-tag l-tag-exclusive">Private</span>';
    else if (l.featured) html += '<span class="l-tag">Featured</span>';
    if (cfg.features.virtualTours && l.tourUrl) html += '<span class="l-tag l-tag-tour">360&deg; Tour</span>';
    return html;
  }

  function amenityChips(l, limit) {
    if (!cfg.features.amenityTags || !l.amenities || !l.amenities.length) return "";
    const list = limit ? l.amenities.slice(0, limit) : l.amenities;
    return '<div class="amenity-chips">' +
      list.map(function (a) { return '<span class="chip">' + a + "</span>"; }).join("") +
      "</div>";
  }

  /* ---- marquee ticker ---- */
  function renderMarquee() {
    const box = document.getElementById("marquee");
    const track = document.getElementById("marquee-track");
    const items = ["By appointment only", "Off-market inventory", "Discreet representation", "Private client service"];
    box.hidden = false;
    const html = items.concat(items).map(function (t) { return "<span>" + t + "</span>"; }).join("");
    track.innerHTML = html;
  }

  function render() {
    if (displayCurrency === null) displayCurrency = cfg.currency;
    applyTheme();
    renderMarquee();

    document.getElementById("brand").textContent = cfg.siteName;
    document.getElementById("footer-brand").textContent =
      cfg.siteName + " \u00a9 " + new Date().getFullYear();
    document.getElementById("hero-title").textContent = cfg.siteName;
    document.getElementById("hero-tagline").textContent = cfg.tagline;
    document.getElementById("hero-eyebrow").textContent =
      cfg.listingFocus === "rent" ? "Homes for rent" : cfg.listingFocus === "sale" ? "Homes for sale" : "By private appointment";

    const heroBg = document.getElementById("hero-bg");
    const hero = document.querySelector(".hero");
    if (cfg.heroImage) {
      heroBg.style.setProperty("--hero-photo", "url('" + cfg.heroImage + "')");
      hero.classList.add("has-photo");
    } else {
      heroBg.style.removeProperty("--hero-photo");
      hero.classList.remove("has-photo");
    }

    document.getElementById("search-bar").hidden = !cfg.features.search;
    document.getElementById("advanced-filters").hidden = !cfg.features.advancedFilters;
    const typeSelect = document.getElementById("s-type");
    Array.from(typeSelect.options).forEach(function (o) {
      o.hidden = o.value && cfg.listingFocus !== "both" && o.value !== cfg.listingFocus;
    });

    // Stats bar
    const statsBox = document.getElementById("hero-stats");
    statsBox.innerHTML = "";
    (cfg.stats || []).forEach(function (s) {
      const d = document.createElement("div");
      d.className = "hero-stat";
      const m = String(esc(s.value)).match(/^([\d.,]+)(.*)$/);
      if (m) {
        d.innerHTML = '<span class="n" data-target="' + m[1].replace(/,/g, "") + '" data-suffix="' + m[2] + '">0' + m[2] + '</span><span class="l">' + esc(s.label) + "</span>";
      } else {
        d.innerHTML = '<span class="n">' + esc(s.value) + '</span><span class="l">' + esc(s.label) + "</span>";
      }
      statsBox.appendChild(d);
    });
    statsAnimated = false;
    armStatsObserver();

    // Nav
    const nav = document.getElementById("nav");
    nav.innerHTML = "";
    [["#listings", "Listings"], ["#exclusive-section", "Private Collection", "exclusiveCollection"], ["#map-section", "Map", "mapView"],
     ["#neighborhood-section", "Areas", "neighborhoodGuide"], ["#team-section", "Team", "teamShowcase"],
     ["#calc-section", "Calculator", "mortgageCalc"], ["#reviews-section", "Reviews", "testimonials"],
     ["#lead-section", "Contact"]].forEach(function (item) {
      if (item[2] && !cfg.features[item[2]]) return;
      const a = document.createElement("a");
      a.href = item[0]; a.textContent = item[1]; nav.appendChild(a);
    });

    // Header actions (currency toggle + noir/ivory toggle + saved badge)
    const actions = document.getElementById("header-actions");
    actions.innerHTML = "";
    if (cfg.features.currencyToggle) {
      const c = document.createElement("button");
      c.className = "currency-toggle";
      c.id = "currency-toggle-btn";
      c.textContent = displayCurrency;
      c.setAttribute("aria-label", "Switch currency");
      c.onclick = function () {
        displayCurrency = displayCurrency === "NGN" ? "USD" : "NGN";
        c.textContent = displayCurrency;
        renderListings();
        runCalculator();
      };
      actions.appendChild(c);
    }
    if (cfg.features.darkMode !== undefined) {
      const t = document.createElement("button");
      t.className = "theme-toggle";
      t.id = "theme-toggle-btn";
      t.setAttribute("aria-label", "Switch between Noir and Ivory");
      t.textContent = document.documentElement.dataset.theme === "noir" ? "Ivory" : "Noir";
      t.onclick = function () { toggleThemeMode(); t.textContent = document.documentElement.dataset.theme === "noir" ? "Ivory" : "Noir"; };
      actions.appendChild(t);
    }
    if (cfg.features.savedListings) {
      const b = document.createElement("button");
      b.className = "badge-btn";
      b.innerHTML = 'Saved <span class="count" id="saved-count">0</span>';
      b.onclick = openSaved;
      actions.appendChild(b);
    }

    renderExclusive();
    renderListings();

    // Map view
    document.getElementById("map-section").hidden = !cfg.features.mapView;
    if (cfg.features.mapView) initMap();

    // Neighborhood guide
    const neighSection = document.getElementById("neighborhood-section");
    neighSection.hidden = !cfg.features.neighborhoodGuide;
    if (cfg.features.neighborhoodGuide) {
      const grid = document.getElementById("neighborhood-grid");
      grid.innerHTML = "";
      (window.SITE_NEIGHBORHOODS || []).forEach(function (n) {
        const d = document.createElement("div");
        d.className = "neighborhood-card";
        d.innerHTML = '<span class="n-emoji">' + esc(n.emoji || "\ud83d\udccd") + '</span><div class="n-name">' + esc(n.name) +
          '</div><p class="n-note">' + esc(n.note) + "</p>";
        grid.appendChild(d);
      });
    }

    // Team
    const teamSection = document.getElementById("team-section");
    teamSection.hidden = !cfg.features.teamShowcase;
    if (cfg.features.teamShowcase) {
      const grid = document.getElementById("team-grid");
      grid.innerHTML = "";
      (cfg.team || []).forEach(function (agent) {
        const card = document.createElement("div");
        card.className = "team-card";
        const photo = agent.photo
          ? '<div class="team-photo" style="background:url(' + esc(agent.photo) + ') center/cover"></div>'
          : '<div class="team-photo" style="background:' + cfg.colors.primary + '"></div>';
        let actionsHtml = "";
        if (cfg.contact.whatsapp) {
          actionsHtml += '<a class="btn btn-outline btn-sm" target="_blank" href="https://wa.me/' + cfg.contact.whatsapp +
            '?text=' + encodeURIComponent("Hi " + agent.name + ", I'd like to talk about a property.") + '">Message</a>';
        }
        card.innerHTML = photo + '<div class="team-name">' + esc(agent.name) + '</div><div class="team-title">' +
          esc(agent.title) + '</div><p class="team-bio">' + esc(agent.bio) + '</p><div class="team-actions">' + actionsHtml + "</div>";
        grid.appendChild(card);
      });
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
    updateCompareUi();
    runCalculator();
  }

  /* ----- animated stats ----- */
  function animateStats() {
    if (statsAnimated) return;
    statsAnimated = true;
    document.querySelectorAll("#hero-stats .n[data-target]").forEach(function (el) {
      const target = parseFloat(el.dataset.target);
      if (!isFinite(target)) return;
      const suffix = el.dataset.suffix || "";
      const decimals = el.dataset.target.indexOf(".") > -1 ? 1 : 0;
      const start = performance.now();
      const dur = 1100;
      function tick(now) {
        const p = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }
  function armStatsObserver() {
    const box = document.getElementById("hero-stats");
    if (!box || !("IntersectionObserver" in window)) { animateStats(); return; }
    const obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { animateStats(); obs.disconnect(); } });
    }, { threshold: 0.4 });
    obs.observe(box);
  }

  function listingCardHtml(l, idx, gated) {
    if (gated) {
      return listingImg(l) +
        badgesHtml(l) +
        '<div class="lock-overlay"><span class="lock-icon">&#128274;</span>' +
        '<span class="lock-label">Access by request</span>' +
        '<button class="btn btn-primary" data-gate-open="' + idx + '">Request Access</button></div>' +
        '<div class="l-body"><div class="l-price">' + money(l.price) + '</div>' +
        '<div class="l-title">' + esc(l.title) + '</div>' +
        '<div class="l-loc">' + esc(l.city) + '</div></div>';
    }
    return listingImg(l) +
      badgesHtml(l) +
      '<div class="l-body"><div class="l-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + '</div>' +
      '<div class="l-title">' + esc(l.title) + '</div>' +
      '<div class="l-loc">' + esc(l.city) + '</div>' +
      '<div class="l-meta">' +
      (l.beds ? '<span>' + l.beds + ' bed</span>' : "") +
      (l.baths ? '<span>' + l.baths + ' bath</span>' : "") +
      (l.sqft ? '<span>' + l.sqft.toLocaleString() + ' sqft</span>' : "") +
      "</div>" +
      amenityChips(l, 3) +
      (cfg.features.compareListings
        ? '<div class="l-card-actions"><label class="compare-check"><input type="checkbox" data-compare="' + idx + '" ' +
          (compared.has(idx) ? "checked" : "") + '> Compare</label></div>'
        : "") +
      "</div>" +
      (cfg.features.savedListings
        ? '<button class="save-btn' + (saved.has(idx) ? " active" : "") + '" data-save="' + idx + '" aria-label="Save">&#9829;</button>'
        : "");
  }

  function renderExclusive() {
    const section = document.getElementById("exclusive-section");
    if (!cfg.features.exclusiveCollection) { section.hidden = true; return; }
    const items = filteredListings().filter(function (l) { return l.exclusive; });
    section.hidden = items.length === 0;
    const anyGated = items.some(function (l) { return isGated(l, window.SITE_LISTINGS.indexOf(l)); });
    document.getElementById("gate-banner").hidden = !(cfg.features.privateAccessGate && anyGated);
    const row = document.getElementById("exclusive-row");
    row.classList.toggle("active", items.length > 0);
    row.innerHTML = "";
    items.forEach(function (l) {
      const idx = window.SITE_LISTINGS.indexOf(l);
      const gated = isGated(l, idx);
      const card = document.createElement("div");
      card.className = "listing" + (gated ? " locked" : "");
      card.dataset.open = idx;
      if (gated) card.dataset.gated = "1";
      card.innerHTML = listingCardHtml(l, idx, gated);
      row.appendChild(card);
    });
  }

  function renderListings() {
    const list = filteredListings();
    const showcase = document.getElementById("showcase-row");
    const grid = document.getElementById("listing-grid");
    const searching = filter.type || filter.city || filter.max || filter.beds || filter.baths || filter.min;
    const useShowcase = cfg.layout === "showcase" && !searching;

    document.getElementById("result-count").textContent = list.length + (list.length === 1 ? " listing" : " listings");
    document.getElementById("empty-state").hidden = list.length > 0;
    document.getElementById("listings-title").textContent = searching ? "Search results" : "Featured listings";

    let featuredList = [], restList = list;
    if (useShowcase) {
      featuredList = list.filter(function (l) { return l.featured && !l.exclusive; }).slice(0, 3);
      const featIdx = new Set(featuredList.map(function (l) { return window.SITE_LISTINGS.indexOf(l); }));
      restList = list.filter(function (l) { return !featIdx.has(window.SITE_LISTINGS.indexOf(l)); });
    }

    showcase.classList.toggle("active", useShowcase && featuredList.length > 0);
    showcase.innerHTML = "";
    featuredList.forEach(function (l) {
      const idx = window.SITE_LISTINGS.indexOf(l);
      const card = document.createElement("div");
      card.className = "listing";
      card.dataset.open = idx;
      card.innerHTML = listingCardHtml(l, idx, false);
      showcase.appendChild(card);
    });

    grid.className = cfg.layout === "list" ? "list" : "grid";
    grid.innerHTML = "";
    restList.filter(function (l) { return !l.exclusive; }).forEach(function (l) {
      const idx = window.SITE_LISTINGS.indexOf(l);
      const card = document.createElement("div");
      card.className = "listing";
      card.dataset.open = idx;
      card.innerHTML = listingCardHtml(l, idx, false);
      grid.appendChild(card);
    });

    renderExclusive();
  }

  /* ----- listing detail modal (with gallery + mini map) ----- */
  function galleryHtml(l) {
    const imgs = (l.images && l.images.length) ? l.images : null;
    if (!imgs) {
      return '<div class="m-img" style="background:' + (l.color || cfg.colors.primary) + '">' + (l.emoji || "\ud83c\udfe0") + "</div>";
    }
    galleryIdx = 0;
    const dots = imgs.map(function (_, i) { return '<span class="' + (i === 0 ? "active" : "") + '" data-gdot="' + i + '"></span>'; }).join("");
    return '<div class="m-img gallery" style="background:url(' + imgs[0] + ') center/cover" id="gallery-img">' +
      (imgs.length > 1
        ? '<button class="gallery-nav prev" id="g-prev">&#8249;</button><button class="gallery-nav next" id="g-next">&#8250;</button>' +
          '<div class="gallery-dots">' + dots + "</div>"
        : "") + "</div>";
  }

  function openModal(idx) {
    const l = window.SITE_LISTINGS[idx];
    if (!l) return;
    if (isGated(l, idx)) { openGate(idx); return; }
    const box = document.getElementById("modal-box");
    box.innerHTML =
      galleryHtml(l) +
      '<div class="m-body">' + badgesHtml(l) +
      '<div class="m-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + "</div>" +
      '<div class="m-title">' + esc(l.title) + "</div>" +
      '<div class="m-loc">' + esc(l.address) + ", " + esc(l.city) + "</div>" +
      '<div class="m-meta">' +
      (l.beds ? "<span>" + l.beds + " bed</span>" : "") +
      (l.baths ? "<span>" + l.baths + " bath</span>" : "") +
      (l.sqft ? "<span>" + l.sqft.toLocaleString() + " sqft</span>" : "") +
      "</div>" +
      amenityChips(l) +
      (cfg.features.mapView && l.lat ? '<div class="m-map" id="modal-map"></div>' : "") +
      '<p class="m-desc">' + (esc(l.description) || "") + "</p>" +
      '<div class="m-actions">' +
      (cfg.features.whatsappInquiry && cfg.contact.whatsapp
        ? '<a class="btn btn-primary" target="_blank" href="https://wa.me/' + cfg.contact.whatsapp +
          "?text=" + encodeURIComponent("Hi! I'm interested in: " + l.title + " (" + l.city + ")") + '">Inquire on WhatsApp</a>'
        : "") +
      (cfg.features.virtualTours && l.tourUrl
        ? '<a class="btn btn-outline" target="_blank" href="' + l.tourUrl + '">Take the 360&deg; tour \u2197</a>'
        : "") +
      (cfg.features.printBrochure
        ? '<button class="btn btn-outline" id="m-brochure" data-brochure="' + idx + '">Download brochure</button>'
        : "") +
      '<button class="btn btn-outline" id="m-close">Close</button>' +
      "</div></div>";
    document.getElementById("modal-overlay").hidden = false;
    document.getElementById("m-close").onclick = closeModal;
    const brochureBtn = document.getElementById("m-brochure");
    if (brochureBtn) brochureBtn.onclick = function () { printBrochure(l); };

    const imgs = l.images && l.images.length ? l.images : null;
    if (imgs && imgs.length > 1) {
      const imgEl = document.getElementById("gallery-img");
      const dots = box.querySelectorAll("[data-gdot]");
      function show(i) {
        galleryIdx = (i + imgs.length) % imgs.length;
        imgEl.style.background = "url(" + imgs[galleryIdx] + ") center/cover";
        dots.forEach(function (d) { d.classList.toggle("active", Number(d.dataset.gdot) === galleryIdx); });
      }
      document.getElementById("g-prev").onclick = function () { show(galleryIdx - 1); };
      document.getElementById("g-next").onclick = function () { show(galleryIdx + 1); };
      dots.forEach(function (d) { d.onclick = function () { show(Number(d.dataset.gdot)); }; });
    }

    if (cfg.features.mapView && l.lat) {
      ensureLeaflet(function () {
        const m = L.map("modal-map", { zoomControl: false, attributionControl: false }).setView([l.lat, l.lng], 14);
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png").addTo(m);
        L.marker([l.lat, l.lng]).addTo(m);
      });
    }
  }
  function closeModal() { document.getElementById("modal-overlay").hidden = true; }

  /* ----- private access request gate (Elite-only) ----- */
  function openGate(idx) {
    pendingGateIdx = idx;
    const l = window.SITE_LISTINGS[idx];
    const box = document.getElementById("gate-box");
    box.innerHTML =
      '<button class="btn btn-outline m-close" id="gate-close">Close</button>' +
      '<div class="m-body">' +
      '<span class="lock-icon-lg">&#128274;</span>' +
      '<h3>Request access</h3>' +
      '<p class="gate-copy">"' + (l ? esc(l.title) : "This listing") + '" is part of our private collection. Share your details and a broker will confirm access, usually within a few hours.</p>' +
      '<form class="gate-form" id="gate-form">' +
      '<input id="g-name" type="text" placeholder="Full name" required>' +
      '<input id="g-email" type="email" placeholder="Email address" required>' +
      '<input id="g-phone" type="text" placeholder="Phone or WhatsApp" required>' +
      '<textarea id="g-message" rows="2" placeholder="Anything we should know? (optional)"></textarea>' +
      '<button type="submit" class="btn btn-primary btn-block">Submit request</button>' +
      "</form></div>";
    document.getElementById("gate-overlay").hidden = false;
    document.getElementById("gate-close").onclick = closeGate;
    document.getElementById("gate-form").addEventListener("submit", submitGate);
  }
  function closeGate() { document.getElementById("gate-overlay").hidden = true; pendingGateIdx = null; }

  function submitGate(e) {
    e.preventDefault();
    const idx = pendingGateIdx;
    const l = window.SITE_LISTINGS[idx];
    const payload = {
      name: document.getElementById("g-name").value,
      email: document.getElementById("g-email").value,
      phone: document.getElementById("g-phone").value,
      message: document.getElementById("g-message").value,
      listing: l ? esc(l.title) : "",
      source: "private-collection-gate",
      siteName: cfg.siteName,
    };

    function showSuccess() {
      const box = document.getElementById("gate-box");
      box.innerHTML =
        '<button class="btn btn-outline m-close" id="gate-close-2">Close</button>' +
        '<div class="m-body gate-success">' +
        '<span class="lock-icon-lg">&#10003;</span>' +
        '<h3>Request received</h3>' +
        '<p class="gate-copy">Thank you. Our team will confirm access shortly, and in the meantime you can preview full details below.</p>' +
        '<button class="btn btn-primary" id="gate-view">View listing</button>' +
        "</div>";
      document.getElementById("gate-close-2").onclick = closeGate;
      document.getElementById("gate-view").onclick = function () {
        closeGate();
        if (idx !== null) { unlocked.add(idx); renderListings(); openModal(idx); }
      };
    }

    // Try the configured backend endpoint first (e.g. the bundled
    // /api/request-access.js function once deployed). Fall back to
    // WhatsApp, then email, then a friendly local confirmation --
    // the form should never feel broken even with zero setup.
    if (cfg.accessRequestEndpoint) {
      fetch(cfg.accessRequestEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).then(showSuccess).catch(function () {
        sendFallback(payload);
        showSuccess();
      });
    } else {
      sendFallback(payload);
      showSuccess();
    }
  }

  function sendFallback(payload) {
    if (cfg.features.whatsappInquiry && cfg.contact.whatsapp) {
      const text = "Private collection access request\nName: " + payload.name + "\nPhone: " + payload.phone +
        "\nEmail: " + payload.email + "\nListing: " + payload.listing + (payload.message ? "\nNote: " + payload.message : "");
      window.open("https://wa.me/" + cfg.contact.whatsapp + "?text=" + encodeURIComponent(text), "_blank");
    } else if (cfg.contact.email) {
      window.location.href = "mailto:" + cfg.contact.email + "?subject=" + encodeURIComponent("Private collection access request: " + payload.listing) +
        "&body=" + encodeURIComponent("Name: " + payload.name + "\nPhone: " + payload.phone + "\nEmail: " + payload.email + "\n\n" + payload.message);
    }
  }

  /* ----- printable brochure ----- */
  function printBrochure(l) {
    const box = document.getElementById("brochure-print");
    box.innerHTML =
      '<div class="b-brand">' + cfg.siteName + "</div>" +
      '<h1>' + esc(l.title) + "</h1>" +
      '<div class="b-loc">' + esc(l.address) + ", " + esc(l.city) + "</div>" +
      '<div class="b-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + "</div>" +
      '<div class="b-meta">' +
      (l.beds ? l.beds + " bed &nbsp;&middot;&nbsp; " : "") +
      (l.baths ? l.baths + " bath &nbsp;&middot;&nbsp; " : "") +
      (l.sqft ? l.sqft.toLocaleString() + " sqft" : "") +
      "</div>" +
      '<p class="b-desc">' + (esc(l.description) || "") + "</p>" +
      (l.amenities && l.amenities.length
        ? '<div class="b-amenities"><strong>Amenities</strong><br>' + l.amenities.join(", ") + "</div>"
        : "") +
      '<div class="b-contact">' +
      (cfg.contact.phone ? cfg.contact.phone + " &nbsp;&middot;&nbsp; " : "") +
      (cfg.contact.email || "") +
      "</div>";
    window.print();
  }

  /* ----- map view (all listings) ----- */
  function ensureLeaflet(cb) {
    if (window.L) { cb(); return; }
    if (leafletLoaded) { setTimeout(function () { ensureLeaflet(cb); }, 150); return; }
    leafletLoaded = true;
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(css);
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = cb;
    document.body.appendChild(script);
  }

  function initMap() {
    const pts = window.SITE_LISTINGS.filter(function (l) { return l.lat && l.lng; });
    if (!pts.length) return;
    ensureLeaflet(function () {
      if (mapInstance) { mapInstance.remove(); mapInstance = null; }
      mapInstance = L.map("map").setView([pts[0].lat, pts[0].lng], 11);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(mapInstance);
      pts.forEach(function (l) {
        const idx = window.SITE_LISTINGS.indexOf(l);
        if (isGated(l, idx)) return; // don't leak private-collection pins on the public map
        L.marker([l.lat, l.lng]).addTo(mapInstance)
          .bindPopup('<strong>' + esc(l.title) + '</strong><br>' + money(l.price) + (l.type === "rent" ? "/yr" : "") +
            '<br><a href="#" data-map-open="' + idx + '">View details</a>');
      });
      mapInstance.on("popupopen", function (e) {
        const link = e.popup.getElement().querySelector("[data-map-open]");
        if (link) link.onclick = function (ev) { ev.preventDefault(); openModal(Number(link.dataset.mapOpen)); };
      });
    });
  }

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

  /* ----- compare tray + modal ----- */
  function updateCompareUi() {
    const tray = document.getElementById("compare-tray");
    if (!cfg.features.compareListings) { tray.hidden = true; return; }
    tray.hidden = compared.size === 0;
    document.getElementById("compare-count").textContent = compared.size + (compared.size === 1 ? " selected" : " selected");
    document.getElementById("compare-open").disabled = compared.size < 2;
  }
  function openCompare() {
    const items = Array.from(compared).map(function (i) { return window.SITE_LISTINGS[i]; }).filter(Boolean);
    if (items.length < 2) return;
    const box = document.getElementById("compare-box");
    const rows = [
      ["Price", function (l) { return '<span class="ct-price">' + money(l.price) + (l.type === "rent" ? "/yr" : "") + "</span>"; }],
      ["Type", function (l) { return l.type === "rent" ? "For rent" : "For sale"; }],
      ["Beds", function (l) { return l.beds || "\u2014"; }],
      ["Baths", function (l) { return l.baths || "\u2014"; }],
      ["Size", function (l) { return l.sqft ? l.sqft.toLocaleString() + " sqft" : "\u2014"; }],
      ["Location", function (l) { return esc(l.city); }],
      ["Amenities", function (l) { return (l.amenities && l.amenities.length) ? l.amenities.join(", ") : "\u2014"; }],
    ];
    let html = '<button class="btn btn-outline m-close" id="compare-close">Close</button><div class="m-body">' +
      '<h2 class="section-title" style="margin-top:0">Compare listings</h2>' +
      '<table class="compare-table"><tr><th></th>' +
      items.map(function (l) { return "<td class=\"ct-title\">" + esc(l.title) + "</td>"; }).join("") + "</tr>";
    rows.forEach(function (row) {
      html += "<tr><th>" + row[0] + "</th>" + items.map(function (l) { return "<td>" + row[1](l) + "</td>"; }).join("") + "</tr>";
    });
    html += "</table></div>";
    box.innerHTML = html;
    document.getElementById("compare-overlay").hidden = false;
    document.getElementById("compare-close").onclick = function () { document.getElementById("compare-overlay").hidden = true; };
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
      isFinite(payment) ? money(Math.round(payment)) : "\u2014";
  }
  ["c-price", "c-down", "c-rate", "c-years"].forEach(function (id) {
    document.getElementById(id).addEventListener("input", runCalculator);
  });

  /* ----- search + advanced filters ----- */
  document.getElementById("s-min").addEventListener("input", function (e) {
    document.getElementById("s-min-out").textContent = Number(e.target.value) > 0 ? money(Number(e.target.value)) : "Any";
  });
  document.getElementById("search-bar").addEventListener("submit", function (e) {
    e.preventDefault();
    filter = {
      type: document.getElementById("s-type").value,
      city: document.getElementById("s-city").value,
      max: document.getElementById("s-max").value,
      beds: document.getElementById("s-beds").value,
      baths: document.getElementById("s-baths").value,
      min: document.getElementById("s-min").value,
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
      const text = "Hi, I'm " + name + " (" + phone + "). " + (message || "I'd like to request a private consultation.");
      window.open("https://wa.me/" + cfg.contact.whatsapp + "?text=" + encodeURIComponent(text), "_blank");
    } else if (cfg.contact.email) {
      window.location.href = "mailto:" + cfg.contact.email + "?subject=" + encodeURIComponent("Private consultation request from " + name) +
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
    if (t.dataset.gateOpen !== undefined) {
      openGate(Number(t.dataset.gateOpen));
      return;
    }
    if (t.dataset.save !== undefined) {
      const idx = Number(t.dataset.save);
      saved.has(idx) ? saved.delete(idx) : saved.add(idx);
      t.classList.toggle("active");
      updateSavedUi();
      return;
    }
    if (t.dataset.compare !== undefined) {
      const idx = Number(t.dataset.compare);
      compared.has(idx) ? compared.delete(idx) : compared.add(idx);
      updateCompareUi();
      return;
    }
    const card = t.closest("[data-open]");
    if (card && t.tagName !== "INPUT" && t.tagName !== "LABEL") openModal(Number(card.dataset.open));
  });
  document.getElementById("saved-close").onclick = closeSaved;
  document.getElementById("saved-overlay").onclick = closeSaved;
  document.getElementById("modal-overlay").onclick = function (e) {
    if (e.target.id === "modal-overlay") closeModal();
  };
  document.getElementById("gate-overlay").onclick = function (e) {
    if (e.target.id === "gate-overlay") closeGate();
  };
  document.getElementById("compare-overlay").onclick = function (e) {
    if (e.target.id === "compare-overlay") document.getElementById("compare-overlay").hidden = true;
  };
  document.getElementById("compare-open").onclick = openCompare;
  document.getElementById("compare-clear").onclick = function () { compared.clear(); updateCompareUi(); };

  /* ----- live preview hook (used by the Wyntek customizer) ----- */
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "SITE_CONFIG_UPDATE" && e.data.config) {
      const prevCurrency = cfg.currency;
      cfg = Object.assign({}, window.SITE_CONFIG, e.data.config);
      cfg.colors = Object.assign({}, window.SITE_CONFIG.colors, e.data.config.colors || {});
      cfg.features = Object.assign({}, window.SITE_CONFIG.features, e.data.config.features || {});
      cfg.contact = Object.assign({}, window.SITE_CONFIG.contact, e.data.config.contact || {});
      if (e.data.config.team) cfg.team = e.data.config.team;
      window.SITE_CONFIG = cfg;
      if (cfg.currency !== prevCurrency) displayCurrency = cfg.currency;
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
      applyThemeMode();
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
