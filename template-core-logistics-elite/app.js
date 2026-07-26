/* Renders the courier site from SITE_CONFIG + SITE_SHIPMENTS + SITE_SERVICES.
   Tracking looks up a code in SITE_SHIPMENTS (the owner maintains that list,
   or edits it via admin/index.html). Supports the customizer live-preview
   postMessage, and the standard Wyntek boot/licensing layer. */
(function () {
  const esc = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));

  let cfg = window.SITE_CONFIG;
  function apiBase() {
    var b = (cfg.apiBase || window.WYNTEK_API_BASE || "").replace(/\/$/, "");
    return b; // "" means same-origin (/api/...)
  }

  function money() {} // placeholder (no pricing in base tier)

  function applyTheme() {
    const r = document.documentElement;
    r.style.setProperty("--primary", cfg.colors.primary);
    r.style.setProperty("--accent", cfg.colors.accent);
    r.style.setProperty("--bg", cfg.colors.background);
    r.style.setProperty("--text", cfg.colors.text);
    r.dataset.font = cfg.font;
    document.title = cfg.siteName + " \u2014 " + cfg.tagline;
  }

  function render() {
    applyTheme();
    const f = cfg.features || {};

    document.getElementById("brand").textContent = cfg.siteName;
    document.getElementById("footer-brand").textContent = cfg.siteName;
    document.getElementById("hero-title").textContent = (cfg.hero && cfg.hero.headline) || cfg.tagline;
    document.getElementById("hero-sub").textContent = (cfg.hero && cfg.hero.sub) || "";
    document.getElementById("cta-title").textContent = "Ready to send with " + cfg.siteName + "?";
    document.getElementById("footer-addr").textContent = (cfg.contact && cfg.contact.address) || "";

    // Nav
    const nav = document.getElementById("nav");
    nav.innerHTML = "";
    const links = [["#estimate", "Estimate"], ["#services", "Services"], ["#coverage", "Coverage"], ["#reviews", "Reviews"], ["#track", "Track"]];
    links.forEach(function (l) {
      const a = document.createElement("a");
      a.href = l[0]; a.textContent = l[1]; nav.appendChild(a);
    });

    // Quote / CTA buttons -> WhatsApp
    const wa = (cfg.contact && cfg.contact.whatsapp) || "";
    const quoteHref = wa
      ? "https://wa.me/" + wa + "?text=" + encodeURIComponent("Hi " + cfg.siteName + ", I'd like a delivery quote.")
      : "#track";
    const bookHref = wa
      ? "https://wa.me/" + wa + "?text=" + encodeURIComponent("Hi " + cfg.siteName + ", I'd like to book a pickup.")
      : "#track";
    const hq = document.getElementById("hero-quote");
    hq.href = quoteHref; if (wa) hq.target = "_blank";
    hq.style.display = f.quoteWhatsApp === false ? "none" : "";
    const cb = document.getElementById("cta-btn");
    cb.href = bookHref; if (wa) cb.target = "_blank";

    // Services
    const sg = document.getElementById("service-grid");
    const servicesOn = f.services !== false;
    document.getElementById("services").style.display = servicesOn ? "" : "none";
    if (servicesOn) {
      sg.innerHTML = "";
      (window.SITE_SERVICES || []).forEach(function (s) {
        const d = document.createElement("div");
        d.className = "service";
        d.innerHTML = '<div class="ico">' + (s.icon || "\uD83D\uDCE6") + "</div><h3>" + esc(s.title) + "</h3><p>" + esc(s.desc) + "</p>";
        sg.appendChild(d);
      });
    }

    // Coverage
    const covOn = f.coverage !== false;
    document.getElementById("coverage").style.display = covOn ? "" : "none";
    if (covOn) {
      const ct = document.getElementById("coverage-tags");
      ct.innerHTML = "";
      (cfg.coverage || []).forEach(function (area) {
        const s = document.createElement("span");
        s.textContent = area; ct.appendChild(s);
      });
    }

    // Reviews
    const revOn = f.reviews !== false;
    document.getElementById("reviews").style.display = revOn ? "" : "none";
    if (revOn) {
      const rg = document.getElementById("review-grid");
      rg.innerHTML = "";
      (window.SITE_REVIEWS || []).forEach(function (r) {
        const d = document.createElement("div");
        d.className = "review";
        d.innerHTML = '<div class="stars">' + "\u2605".repeat(r.stars || 5) + "</div><p>\u201c" +
          esc(r.text) + '\u201d</p><div class="who">' + esc(r.who) + "</div>";
        rg.appendChild(d);
      });
    }

    // Tracking box
    const trackOn = f.tracking !== false;
    document.getElementById("track").style.display = trackOn ? "" : "none";

    // ELITE: live stats
    loadStats();

    // estimator + booking sections
    const estimateSection = document.getElementById("estimate");
    const showTools = (f.rateEstimator !== false) || (f.booking !== false);
    if (estimateSection) estimateSection.style.display = showTools ? "" : "none";
    const estCard = document.querySelector("#estimate .tool-card:first-child");
    const bkCard = document.querySelector("#estimate .tool-card:last-child");
    if (estCard) estCard.style.display = f.rateEstimator !== false ? "" : "none";
    if (bkCard) bkCard.style.display = f.booking !== false ? "" : "none";
  }

  function currency(n) { return "\u20a6" + Math.round(n).toLocaleString("en-NG"); }

  function runEstimate() {
    const rates = cfg.rates || { baseFee: 1500, perKm: 120, sizeMultiplier: { small: 1, medium: 1.4, large: 2 } };
    const km = Math.max(1, Number(document.getElementById("est-km").value) || 1);
    const size = document.getElementById("est-size").value;
    const mult = (rates.sizeMultiplier && rates.sizeMultiplier[size]) || 1;
    const est = (rates.baseFee + rates.perKm * km) * mult;
    const low = Math.round(est / 100) * 100;
    const high = Math.round((est * 1.25) / 100) * 100;
    const out = document.getElementById("est-out");
    out.className = "est-out show";
    out.innerHTML = '<div class="price">' + currency(low) + " \u2013 " + currency(high) + "</div>" +
      '<div class="note">' + esc((cfg.rates && cfg.rates.note) || "Estimates only. Final price confirmed at pickup.") + "</div>";
  }

  function bookPickup() {
    const wa = (cfg.contact && cfg.contact.whatsapp) || "";
    const from = document.getElementById("bk-from").value.trim();
    const to = document.getElementById("bk-to").value.trim();
    const phone = document.getElementById("bk-phone").value.trim();
    if (!from || !to) { alert("Please fill in the pickup and delivery addresses."); return; }
    const msg = "Hi " + cfg.siteName + ", I'd like to book a pickup.\nFrom: " + from + "\nTo: " + to + (phone ? "\nPhone: " + phone : "");
    if (wa) window.open("https://wa.me/" + wa + "?text=" + encodeURIComponent(msg), "_blank");
    else alert("Add your WhatsApp number in config.js to receive bookings.");
  }

  function renderTrackResult(code) {
    const box = document.getElementById("track-result");
    const q = String(code || "").trim().toUpperCase();
    if (!q) { box.innerHTML = ""; return; }
    const list = window.SITE_SHIPMENTS || [];
    const found = list.find(function (s) { return String(s.code).toUpperCase() === q; });
    if (!found) {
      box.innerHTML = '<div class="track-empty">No shipment found for <strong>' + esc(q) +
        "</strong>. Double-check the number, or contact us and we'll help.</div>";
      return;
    }
    const delivered = /deliver/i.test(esc(found.status));
    let html = '<div class="track-status"><span class="code">' + esc(found.code) + '</span>' +
      '<span class="pill' + (delivered ? " delivered" : "") + '">' + esc(found.status) + "</span></div>";
    html += '<div class="track-meta">To ' + (esc(found.destination) || "") +
      (esc(found.recipient) ? " \u00b7 " + esc(found.recipient) : "") +
      (esc(found.updated) ? " \u00b7 Updated " + esc(found.updated) : "") + "</div>";
    html += '<ul class="timeline">';
    (found.history || []).forEach(function (h) {
      html += '<li class="' + (h.done ? "done" : "pending") + '"><span class="node"></span>' +
        '<div class="t-label">' + esc(h.label) + "</div>" +
        (esc(h.place) ? '<div class="t-place">' + esc(h.place) + "</div>" : "") + "</li>";
    });
    html += "</ul>";
    box.innerHTML = html;
  }

  function renderShipmentObject(box, found) {
    const delivered = /deliver/i.test(esc(found.status));
    let html = '<div class="track-status"><span class="code">' + esc(found.code) + '</span>' +
      '<span class="pill' + (delivered ? " delivered" : "") + '">' + esc(found.status) + "</span></div>";
    html += '<div class="track-meta">To ' + (esc(found.destination) || "") +
      (esc(found.recipient) ? " \u00b7 " + esc(found.recipient) : "") +
      (esc(found.updated) ? " \u00b7 Updated " + esc(found.updated) : "") + "</div>";
    html += '<ul class="timeline">';
    (found.history || []).forEach(function (h) {
      html += '<li class="' + (h.done ? "done" : "pending") + '"><span class="node"></span>' +
        '<div class="t-label">' + esc(h.label) + "</div>" +
        (esc(h.place) || esc(h.at) ? '<div class="t-place">' + [esc(h.place), esc(h.at)].filter(Boolean).join(" \u00b7 ") + "</div>" : "") + "</li>";
    });
    html += "</ul>";
    box.innerHTML = html;
  }

  function trackViaApi(code) {
    const box = document.getElementById("track-result");
    const q = String(code || "").trim();
    if (!q) { box.innerHTML = ""; return; }
    box.innerHTML = '<div class="track-empty">Checking live status\u2026</div>';
    fetch(apiBase() + "/api/track/" + encodeURIComponent(q))
      .then(function (r) { if (!r.ok) throw new Error("notfound"); return r.json(); })
      .then(function (d) { renderShipmentObject(box, d.shipment); })
      .catch(function () {
        // fall back to any bundled demo data, else show not-found
        var list = window.SITE_SHIPMENTS || [];
        var f = list.find(function (s) { return String(s.code).toUpperCase() === q.toUpperCase(); });
        if (f) renderShipmentObject(box, f);
        else box.innerHTML = '<div class="track-empty">No shipment found for <strong>' + esc(q) +
          "</strong>. Double-check the number, or contact us.</div>";
      });
  }

  function loadStats() {
    if (!(cfg.features && cfg.features.stats)) return;
    var wrap = document.getElementById("stats-in");
    if (!wrap) return;
    var items = cfg.stats || [];
    wrap.innerHTML = items.map(function (s) {
      return '<div class="stat"><div class="value">' + esc(s.value) + '</div><div class="label">' + esc(s.label) + "</div></div>";
    }).join("");
    // If the live API is up, replace the first stat with the real delivered count.
    if (cfg.features.liveApi) {
      fetch(apiBase() + "/api/stats").then(function (r) { return r.json(); }).then(function (d) {
        if (d && typeof d.total === "number" && items[0]) {
          var first = wrap.querySelector(".stat .value");
          if (first) first.textContent = (d.delivered || 0) + "+";
        }
      }).catch(function () {});
    }
  }

  document.addEventListener("submit", function (e) {
    if (e.target && e.target.id === "track-form") {
      e.preventDefault();
      var code = document.getElementById("track-input").value;
      if (cfg.features && cfg.features.liveApi) trackViaApi(code);
      else renderTrackResult(code);
    }
  });

  document.addEventListener("click", function (e) {
    if (e.target && e.target.id === "est-go") { e.preventDefault(); runEstimate(); }
    if (e.target && e.target.id === "bk-go") { e.preventDefault(); bookPickup(); }
  });

  // Customizer live preview
  window.addEventListener("message", function (e) {
    if (e.data && e.data.type === "SITE_CONFIG_UPDATE" && e.data.config) {
      const u = e.data.config;
      cfg = Object.assign({}, window.SITE_CONFIG, u);
      cfg.colors = Object.assign({}, window.SITE_CONFIG.colors, u.colors || {});
      cfg.features = Object.assign({}, window.SITE_CONFIG.features, u.features || {});
      cfg.hero = Object.assign({}, window.SITE_CONFIG.hero, u.hero || {});
      cfg.contact = Object.assign({}, window.SITE_CONFIG.contact, u.contact || {});
      if (u.coverage) cfg.coverage = u.coverage;
      window.SITE_CONFIG = cfg;
      render();
    }
  });

  // ---- Wyntek boot / licensing layer (matches other templates) ----
  function wyntekShowUnlicensed() {
    var buyUrl = window.WYNTEK_STORE_URL || "";
    document.documentElement.innerHTML =
      '<head><meta charset="utf-8"><title>Not licensed</title>' +
      '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0F1B2D;' +
      'color:#F4F7FB;text-align:center;padding:24px;box-sizing:border-box}.wl-box{max-width:420px}' +
      'h1{font-size:20px;margin:0 0 10px}p{color:#9FB0C6;font-size:14px;line-height:1.5;margin:0 0 20px}' +
      'a{display:inline-block;background:#FF7A00;color:#231000;text-decoration:none;padding:11px 22px;' +
      'border-radius:999px;font-size:14px;font-weight:700}</style></head>' +
      '<body><div class="wl-box"><h1>This copy isn\'t licensed</h1>' +
      '<p>This site needs a valid purchase to run. If you\'re the owner and think this is a mistake, contact support.</p>' +
      (buyUrl ? '<a href="' + buyUrl + '">Get a licensed copy</a>' : "") + "</div></body>";
  }

  function wyntekBootAndRender() {
    // A missing/tampered license flag (not a missing siteId) is what
    // actually means "not a licensed download" -- a real purchase
    // without active hosting legitimately has no siteId.
    if (typeof window.WYNTEK_LICENSED === "undefined") { wyntekShowUnlicensed(); return; }
    if (!window.WYNTEK_API_BASE) { render(); return; }
    var base = window.WYNTEK_API_BASE.replace(/\/$/, "");

    function applyData(data) {
      if (data && data.config) { cfg = data.config; window.SITE_CONFIG = cfg; }
      if (data && Array.isArray(data.items)) { window.SITE_SHIPMENTS = data.items; }
      render();
    }

    // Legacy/fallback: explicit siteId baked in at download time.
    function bySiteId(id) {
      if (!id) { render(); return; }
      var url = base + "/api/sites/" + id;
      var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      var timer = controller ? setTimeout(function () { controller.abort(); }, 6000) : null;
      fetch(url, controller ? { signal: controller.signal } : {})
        .then(function (res) {
          if (timer) clearTimeout(timer);
          if (res.status === 404) { wyntekShowUnlicensed(); throw new Error("wyntek-unlicensed"); }
          if (!res.ok) throw new Error("bad response");
          return res.json();
        })
        .then(applyData)
        .catch(function (err) {
          if (err && err.message === "wyntek-unlicensed") return;
          render();
        });
    }

    // Tried first: resolve by this deployment's own domain, so hosting
    // changes take effect without ever touching a file. 403 = a domain IS
    // registered but revoked (block screen). 404/network issue = no
    // domain registered yet -- fall back to the baked-in siteId, if any.
    var domainUrl = base + "/api/sites/resolve?domain=" + encodeURIComponent(window.location.hostname);
    fetch(domainUrl)
      .then(function (res) {
        if (res.status === 403) { wyntekShowUnlicensed(); throw new Error("wyntek-unlicensed"); }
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
