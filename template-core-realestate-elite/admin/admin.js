(function () {
  "use strict";
  var SITE_ID = window.WYNTEK_SITE_ID || "";
  var API_BASE = (window.WYNTEK_API_BASE || "").replace(/\/$/, "");
  var KIND = "listings"; // "listings" | "products"
  var ITEM_LABEL = "Listing"; // "Listing" | "Product"
  var ITEM_LABEL_PLURAL = "Listings"; // "Listings" | "Products"
  var CONFIG_SCHEMA = [{"path": "siteName", "label": "Site name", "type": "text", "group": "Basics"}, {"path": "tagline", "label": "Tagline", "type": "text", "group": "Basics"}, {"path": "listingFocus", "label": "Listing focus", "type": "select", "group": "Basics", "options": ["sale", "rent", "both"]}, {"path": "currency", "label": "Currency", "type": "select", "group": "Basics", "options": ["NGN", "USD"]}, {"path": "colors.primary", "label": "Primary color", "type": "color", "group": "Colors"}, {"path": "colors.accent", "label": "Accent color", "type": "color", "group": "Colors"}, {"path": "colors.background", "label": "Background color", "type": "color", "group": "Colors"}, {"path": "colors.text", "label": "Text color", "type": "color", "group": "Colors"}, {"path": "font", "label": "Font pairing", "type": "select", "group": "Design", "options": ["sans", "serif", "rounded"]}, {"path": "layout", "label": "Layout", "type": "select", "group": "Design", "options": ["grid", "list"]}, {"path": "features.search", "label": "Search bar", "type": "toggle", "group": "Features"}, {"path": "features.savedListings", "label": "Saved listings", "type": "toggle", "group": "Features"}, {"path": "features.mortgageCalc", "label": "Mortgage calculator", "type": "toggle", "group": "Features"}, {"path": "features.testimonials", "label": "Testimonials", "type": "toggle", "group": "Features"}, {"path": "features.whatsappInquiry", "label": "Inquire via WhatsApp", "type": "toggle", "group": "Features"}, {"path": "agent.name", "label": "Agent name", "type": "text", "group": "Agent"}, {"path": "agent.title", "label": "Agent title", "type": "text", "group": "Agent"}, {"path": "agent.bio", "label": "Agent bio", "type": "textarea", "group": "Agent"}, {"path": "agent.photo", "label": "Agent photo", "type": "image", "group": "Agent"}, {"path": "contact.whatsapp", "label": "WhatsApp number", "type": "text", "group": "Contact"}, {"path": "contact.email", "label": "Email", "type": "text", "group": "Contact"}, {"path": "contact.phone", "label": "Phone", "type": "text", "group": "Contact"}, {"path": "contact.address", "label": "Office address", "type": "text", "group": "Contact"}, {"path": "contact.instagram", "label": "Instagram handle", "type": "text", "group": "Contact"}, {"path": "features.advancedFilters", "label": "Advanced filters", "type": "toggle", "group": "Features"}, {"path": "features.gallery", "label": "Photo gallery", "type": "toggle", "group": "Features"}, {"path": "features.mapView", "label": "Map view", "type": "toggle", "group": "Features"}, {"path": "features.compareListings", "label": "Compare listings", "type": "toggle", "group": "Features"}, {"path": "features.darkMode", "label": "Dark mode", "type": "toggle", "group": "Features"}, {"path": "heroImage", "label": "Hero background photo", "type": "image", "group": "Design"}, {"path": "fxRate", "label": "\u20a6 per $1 (for currency toggle)", "type": "number", "group": "Basics"}, {"path": "features.exclusiveCollection", "label": "Private Collection", "type": "toggle", "group": "Features"}, {"path": "features.virtualTours", "label": "Virtual tours", "type": "toggle", "group": "Features"}, {"path": "features.amenityTags", "label": "Amenity tags", "type": "toggle", "group": "Features"}, {"path": "features.neighborhoodGuide", "label": "Neighborhood guide", "type": "toggle", "group": "Features"}, {"path": "features.teamShowcase", "label": "Team showcase", "type": "toggle", "group": "Features"}, {"path": "features.currencyToggle", "label": "Currency toggle (\u20a6/$)", "type": "toggle", "group": "Features"}, {"path": "features.printBrochure", "label": "Print brochure", "type": "toggle", "group": "Features"}, {"path": "features.privateAccessGate", "label": "Private Collection access gate", "type": "toggle", "group": "Features"}, {"path": "accessRequestEndpoint", "label": "Access request webhook URL (optional)", "type": "text", "group": "Advanced"}];
  var ITEM_SCHEMA = [{"path": "title", "label": "Title", "type": "text"}, {"path": "price", "label": "Price (\u20a6)", "type": "number"}, {"path": "type", "label": "For sale or rent", "type": "select", "options": ["sale", "rent"]}, {"path": "beds", "label": "Bedrooms", "type": "number"}, {"path": "baths", "label": "Bathrooms", "type": "number"}, {"path": "sqft", "label": "Size (sqft)", "type": "number"}, {"path": "city", "label": "City / area", "type": "text"}, {"path": "address", "label": "Address", "type": "text"}, {"path": "lat", "label": "Latitude (for map)", "type": "number"}, {"path": "lng", "label": "Longitude (for map)", "type": "number"}, {"path": "description", "label": "Description", "type": "textarea"}, {"path": "images", "label": "Photos", "type": "images"}, {"path": "emoji", "label": "Emoji (shown if no photo)", "type": "text"}, {"path": "color", "label": "Accent color", "type": "color"}, {"path": "featured", "label": "Featured", "type": "toggle"}, {"path": "exclusive", "label": "Private Collection (exclusive)", "type": "toggle"}];
  var PW_KEY = "wyntek_site_pw:" + SITE_ID;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getPath(obj, path) {
    return path.split(".").reduce(function (o, k) { return o == null ? undefined : o[k]; }, obj);
  }
  function setPath(obj, path, value) {
    var parts = path.split(".");
    var cur = obj;
    for (var i = 0; i < parts.length - 1; i += 1) {
      if (typeof cur[parts[i]] !== "object" || cur[parts[i]] == null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = value;
  }

  function api(pathSuffix, opts) {
    opts = opts || {};
    var headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    var pw = sessionStorage.getItem(PW_KEY) || "";
    if (pw) headers["x-site-password"] = pw;
    return fetch(API_BASE + "/api/sites/" + SITE_ID + pathSuffix, Object.assign({}, opts, { headers: headers }))
      .then(function (res) {
        return res
          .json()
          .catch(function () { return {}; })
          .then(function (body) {
            if (!res.ok) {
              var err = new Error(body.error || "Request failed (" + res.status + ")");
              err.status = res.status;
              throw err;
            }
            return body;
          });
      });
  }

  function uploadImage(file) {
    var form = new FormData();
    form.append("file", file);
    var pw = sessionStorage.getItem(PW_KEY) || "";
    return fetch(API_BASE + "/api/sites/" + SITE_ID + "/upload", {
      method: "POST",
      headers: pw ? { "x-site-password": pw } : {},
      body: form,
    }).then(function (res) {
      return res.json().then(function (body) {
        if (!res.ok) throw new Error(body.error || "Upload failed");
        return API_BASE + body.path;
      });
    });
  }

  // Hosting-subscriber perk: a zip of this site's own data (config + items)
  // and every photo uploaded through this admin. Gated server-side too
  // (see /api/sites/<id>/backup) -- isSubscriber here only controls
  // whether the button is shown, not whether the download is allowed.
  function downloadBackup(btn) {
    var pw = sessionStorage.getItem(PW_KEY) || "";
    var originalLabel = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Preparing…";
    fetch(API_BASE + "/api/sites/" + SITE_ID + "/backup", {
      headers: pw ? { "x-site-password": pw } : {},
    })
      .then(function (res) {
        if (!res.ok) {
          return res
            .json()
            .catch(function () { return {}; })
            .then(function (body) {
              throw new Error(body.error || "Backup failed (" + res.status + ")");
            });
        }
        return res.blob();
      })
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url;
        a.download = "site-backup-" + SITE_ID + ".zip";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        toast("Backup downloaded.");
      })
      .catch(function (err) { toast(err.message, true); })
      .then(function () {
        btn.disabled = false;
        btn.textContent = originalLabel;
      });
  }

  var root = document.getElementById("wa-root");
  var config = null;
  var items = [];
  var activeTab = "content";
  var isSubscriber = false; // set from /hosting-status on load; gates the Backups section

  function h(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  // ---------------------------------------------------------------- login

  function showLogin(message) {
    root.innerHTML = "";
    root.appendChild(
      h(
        '<div class="wa-center">' +
          '<div class="wa-card wa-login">' +
          "<h1>Site admin</h1>" +
          '<p class="wa-sub">Enter the password from your download page.</p>' +
          (message ? '<p class="wa-error">' + esc(message) + "</p>" : "") +
          '<form id="wa-login-form">' +
          '<input type="password" id="wa-pw" placeholder="Password" autocomplete="current-password" autofocus required />' +
          '<button type="submit">Log in</button>' +
          "</form>" +
          "</div>" +
          "</div>"
      )
    );
    document.getElementById("wa-login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var pw = document.getElementById("wa-pw").value;
      sessionStorage.setItem(PW_KEY, pw);
      api("/login", { method: "POST" })
        .then(function () { loadDashboard(); })
        .catch(function (err) { showLogin(err.message); });
    });
  }

  function logout() {
    sessionStorage.removeItem(PW_KEY);
    showLogin();
  }

  // ------------------------------------------------------------ dashboard

  function loadDashboard() {
    root.innerHTML = '<div class="wa-center"><div class="wa-loading">Loading your site…</div></div>';
    Promise.all([
      api("/config"),
      api("/items"),
      // Best-effort: a failure here (network hiccup, older backend) should
      // never block the dashboard from loading -- it just means the
      // Backups section stays hidden, same as for a non-subscriber.
      api("/hosting-status").catch(function () { return { subscribed: false }; }),
    ])
      .then(function (results) {
        config = results[0].config;
        items = results[1].items;
        isSubscriber = Boolean(results[2] && results[2].subscribed);
        renderShell();
      })
      .catch(function (err) {
        showLogin(err.status === 401 ? "Wrong password" : err.message);
      });
  }

  function renderShell() {
    root.innerHTML = "";
    root.appendChild(
      h(
        '<div class="wa-app">' +
          '<header class="wa-header">' +
          '<div class="wa-header-title">Site admin</div>' +
          '<nav class="wa-tabs">' +
          '<button class="wa-tab" data-tab="content">' + esc(ITEM_LABEL_PLURAL) + "</button>" +
          '<button class="wa-tab" data-tab="settings">Settings</button>' +
          "</nav>" +
          '<button class="wa-logout" id="wa-logout">Log out</button>' +
          "</header>" +
          '<main id="wa-main"></main>' +
          "</div>"
      )
    );
    root.querySelectorAll(".wa-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        activeTab = btn.getAttribute("data-tab");
        renderShell();
      });
    });
    document.getElementById("wa-logout").addEventListener("click", logout);
    root.querySelector('[data-tab="' + activeTab + '"]').classList.add("wa-tab-active");
    var main = document.getElementById("wa-main");
    if (activeTab === "content") renderContentTab(main);
    else renderSettingsTab(main);
  }

  function toast(msg, isError) {
    var el = h('<div class="wa-toast' + (isError ? " wa-toast-error" : "") + '">' + esc(msg) + "</div>");
    document.body.appendChild(el);
    setTimeout(function () {
      el.classList.add("wa-toast-out");
      setTimeout(function () { el.remove(); }, 300);
    }, 2200);
  }

  // -------------------------------------------------------------- content

  function money(n) {
    var num = Number(n) || 0;
    return "\u20a6" + num.toLocaleString("en-NG");
  }

  function renderContentTab(main) {
    main.innerHTML = "";
    var addBtn = h('<button class="wa-btn wa-btn-primary">+ Add ' + esc(ITEM_LABEL) + "</button>");
    addBtn.addEventListener("click", function () { openItemEditor({}); });

    var toolbar = h('<div class="wa-toolbar"></div>');
    toolbar.appendChild(addBtn);
    main.appendChild(toolbar);

    if (!items.length) {
      main.appendChild(
        h('<div class="wa-empty">No ' + esc(ITEM_LABEL_PLURAL.toLowerCase()) + ' yet. Add your first one above.</div>')
      );
      return;
    }

    var grid = h('<div class="wa-grid"></div>');
    items.forEach(function (item) {
      var titleField = KIND === "listings" ? "title" : "name";
      var img = KIND === "listings" ? (item.images && item.images[0]) : item.image;
      var card = h(
        '<div class="wa-item-card">' +
          (img
            ? '<div class="wa-item-photo" style="background-image:url(\'' + esc(img) + "')\"></div>"
            : '<div class="wa-item-photo wa-item-photo-empty">' + esc(item.emoji || "") + "</div>") +
          '<div class="wa-item-body">' +
          '<div class="wa-item-title">' + esc(item[titleField] || "Untitled") + "</div>" +
          '<div class="wa-item-sub">' + money(item.price) + "</div>" +
          '<div class="wa-item-actions">' +
          '<button class="wa-btn wa-btn-sm" data-edit>Edit</button>' +
          '<button class="wa-btn wa-btn-sm wa-btn-danger" data-delete>Delete</button>' +
          "</div></div></div>"
      );
      card.querySelector("[data-edit]").addEventListener("click", function () { openItemEditor(item); });
      card.querySelector("[data-delete]").addEventListener("click", function () {
        if (!confirm("Delete this " + ITEM_LABEL.toLowerCase() + "? This can't be undone.")) return;
        api("/items/" + item.id, { method: "DELETE" })
          .then(function () {
            items = items.filter(function (i) { return i.id !== item.id; });
            renderContentTab(main);
            toast(ITEM_LABEL + " deleted.");
          })
          .catch(function (err) { toast(err.message, true); });
      });
      grid.appendChild(card);
    });
    main.appendChild(grid);
  }

  function fieldInput(schemaField, value) {
    var f = schemaField;
    if (f.type === "textarea") {
      return h('<textarea data-field="' + f.path + '" rows="3">' + esc(value || "") + "</textarea>");
    }
    if (f.type === "number") {
      return h('<input type="number" data-field="' + f.path + '" value="' + esc(value != null ? value : "") + '" />');
    }
    if (f.type === "toggle") {
      return h(
        '<label class="wa-toggle"><input type="checkbox" data-field="' +
          f.path +
          '"' +
          (value ? " checked" : "") +
          " /><span></span></label>"
      );
    }
    if (f.type === "select") {
      var opts = (f.options || [])
        .map(function (o) { return '<option value="' + esc(o) + '"' + (o === value ? " selected" : "") + ">" + esc(o) + "</option>"; })
        .join("");
      return h('<select data-field="' + f.path + '">' + opts + "</select>");
    }
    if (f.type === "color") {
      return h('<input type="color" data-field="' + f.path + '" value="' + esc(value || "#000000") + '" />');
    }
    if (f.type === "stringlist") {
      return h(
        '<input type="text" data-field="' +
          f.path +
          '" data-list="1" value="' +
          esc(Array.isArray(value) ? value.join(", ") : "") +
          '" placeholder="Comma-separated" />'
      );
    }
    if (f.type === "image") {
      var wrap = h(
        '<div class="wa-image-field">' +
          '<input type="text" data-field="' + f.path + '" value="' + esc(value || "") + '" placeholder="https://…" />' +
          '<label class="wa-btn wa-btn-sm wa-upload-btn">Upload<input type="file" accept="image/*" data-upload-for="' +
          f.path +
          '" hidden /></label>' +
          (value ? '<img class="wa-image-preview" src="' + esc(value) + '" />' : "") +
          "</div>"
      );
      return wrap;
    }
    return h('<input type="text" data-field="' + f.path + '" value="' + esc(value || "") + '" />');
  }

  function collectFormValues(formEl, schema, target) {
    schema.forEach(function (f) {
      var el = formEl.querySelector('[data-field="' + f.path + '"]');
      if (!el) return;
      var val;
      if (f.type === "toggle") val = el.checked;
      else if (f.type === "number") val = el.value === "" ? 0 : Number(el.value);
      else if (f.type === "stringlist") {
        val = el.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
      } else val = el.value;
      setPath(target, f.path, val);
    });
  }

  function wireImageUploads(container) {
    container.querySelectorAll("[data-upload-for]").forEach(function (input) {
      input.addEventListener("change", function () {
        var file = input.files[0];
        if (!file) return;
        var path = input.getAttribute("data-upload-for");
        var textInput = container.querySelector('[data-field="' + path + '"]');
        var label = input.closest(".wa-image-field");
        label.classList.add("wa-uploading");
        uploadImage(file)
          .then(function (url) {
            textInput.value = url;
            label.classList.remove("wa-uploading");
            var existingPreview = label.querySelector(".wa-image-preview");
            if (existingPreview) existingPreview.remove();
            label.appendChild(h('<img class="wa-image-preview" src="' + esc(url) + '" />'));
          })
          .catch(function (err) {
            label.classList.remove("wa-uploading");
            toast(err.message, true);
          });
      });
    });
  }

  // ITEM_SCHEMA may include one "images" (multi) field for listings; handled
  // as a simple list of URLs with an upload button that appends to it.
  function imagesListField(value) {
    var urls = Array.isArray(value) ? value.slice() : [];
    var wrap = h(
      '<div class="wa-images-field">' +
        '<div class="wa-images-list"></div>' +
        '<label class="wa-btn wa-btn-sm wa-upload-btn">+ Add photo<input type="file" accept="image/*" data-images-upload hidden /></label>' +
        "</div>"
    );
    var list = wrap.querySelector(".wa-images-list");
    function renderList() {
      list.innerHTML = "";
      urls.forEach(function (u, idx) {
        var row = h(
          '<div class="wa-image-row"><img src="' +
            esc(u) +
            '" /><button type="button" class="wa-btn wa-btn-sm wa-btn-danger" data-remove-idx="' +
            idx +
            '">Remove</button></div>'
        );
        row.querySelector("[data-remove-idx]").addEventListener("click", function () {
          urls.splice(idx, 1);
          renderList();
        });
        list.appendChild(row);
      });
    }
    renderList();
    wrap.querySelector("[data-images-upload]").addEventListener("change", function (e) {
      var file = e.target.files[0];
      if (!file) return;
      uploadImage(file)
        .then(function (url) {
          urls.push(url);
          renderList();
        })
        .catch(function (err) { toast(err.message, true); });
    });
    wrap.getValue = function () { return urls; };
    return wrap;
  }

  function openItemEditor(item) {
    var isNew = !item.id;
    var overlay = h('<div class="wa-modal-overlay"></div>');
    var modal = h(
      '<div class="wa-modal">' +
        '<div class="wa-modal-header"><h2>' + (isNew ? "Add " : "Edit ") + esc(ITEM_LABEL) + '</h2>' +
        '<button type="button" class="wa-modal-close" aria-label="Close">\u00d7</button></div>' +
        '<form id="wa-item-form" class="wa-form"></form>' +
        "</div>"
    );
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.remove(); });
    modal.querySelector(".wa-modal-close").addEventListener("click", function () { overlay.remove(); });

    var form = modal.querySelector("#wa-item-form");
    var imagesWrap = null;
    ITEM_SCHEMA.forEach(function (f) {
      var row = h('<div class="wa-field-row"></div>');
      row.appendChild(h("<label>" + esc(f.label) + "</label>"));
      if (f.type === "images") {
        imagesWrap = imagesListField(getPath(item, f.path));
        row.appendChild(imagesWrap);
      } else {
        var input = fieldInput(f, getPath(item, f.path));
        row.appendChild(input);
      }
      form.appendChild(row);
    });
    wireImageUploads(form);

    var actions = h(
      '<div class="wa-form-actions">' +
        '<button type="submit" class="wa-btn wa-btn-primary">Save</button>' +
        '<button type="button" class="wa-btn" id="wa-cancel">Cancel</button>' +
        "</div>"
    );
    form.appendChild(actions);
    actions.querySelector("#wa-cancel").addEventListener("click", function () { overlay.remove(); });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var payload = {};
      collectFormValues(form, ITEM_SCHEMA.filter(function (f) { return f.type !== "images"; }), payload);
      if (imagesWrap) {
        var imagesField = ITEM_SCHEMA.filter(function (f) { return f.type === "images"; })[0];
        if (imagesField) setPath(payload, imagesField.path, imagesWrap.getValue());
      }
      var request = isNew
        ? api("/items", { method: "POST", body: JSON.stringify(payload) })
        : api("/items/" + item.id, { method: "PUT", body: JSON.stringify(payload) });
      request
        .then(function (result) {
          var saved = result.item;
          if (isNew) items.push(saved);
          else items = items.map(function (i) { return i.id === saved.id ? saved : i; });
          overlay.remove();
          renderShell();
          toast(ITEM_LABEL + " saved.");
        })
        .catch(function (err) { toast(err.message, true); });
    });
  }

  // ------------------------------------------------------------- settings

  function renderSettingsTab(main) {
    main.innerHTML = "";
    var form = h('<form id="wa-settings-form" class="wa-form wa-settings-form"></form>');
    var groups = {};
    var order = [];
    CONFIG_SCHEMA.forEach(function (f) {
      if (!groups[f.group]) { groups[f.group] = []; order.push(f.group); }
      groups[f.group].push(f);
    });
    order.forEach(function (groupName) {
      var section = h('<fieldset class="wa-fieldset"><legend>' + esc(groupName) + "</legend></fieldset>");
      groups[groupName].forEach(function (f) {
        var row = h('<div class="wa-field-row wa-field-row-' + f.type + '"></div>');
        row.appendChild(h("<label>" + esc(f.label) + "</label>"));
        row.appendChild(fieldInput(f, getPath(config, f.path)));
        section.appendChild(row);
      });
      form.appendChild(section);
    });
    wireImageUploads(form);
    var actions = h('<div class="wa-form-actions"><button type="submit" class="wa-btn wa-btn-primary">Save settings</button></div>');
    form.appendChild(actions);
    main.appendChild(form);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var payload = JSON.parse(JSON.stringify(config));
      collectFormValues(form, CONFIG_SCHEMA, payload);
      api("/config", { method: "PUT", body: JSON.stringify(payload) })
        .then(function (result) {
          config = result.config;
          toast("Settings saved.");
        })
        .catch(function (err) { toast(err.message, true); });
    });

    if (isSubscriber) {
      var backupSection = h(
        '<fieldset class="wa-fieldset">' +
          "<legend>Backups</legend>" +
          '<p class="wa-sub">Download a full backup of your site\u2019s data and photos \u2014 included with your hosting plan.</p>' +
          '<button type="button" class="wa-btn" id="wa-download-backup">Download backup</button>' +
          "</fieldset>"
      );
      main.appendChild(backupSection);
      backupSection.querySelector("#wa-download-backup").addEventListener("click", function () {
        downloadBackup(this);
      });
    }
  }

  // ---------------------------------------------------------------- start

  function boot() {
    if (!SITE_ID) {
      root.innerHTML =
        '<div class="wa-center"><div class="wa-card"><h1>Not connected</h1>' +
        "<p class=\"wa-sub\">This copy of the site isn't linked to a live admin yet. " +
        "Contact us if you'd like it upgraded.</p></div></div>";
      return;
    }

    if (sessionStorage.getItem(PW_KEY)) {
      loadDashboard();
    } else {
      showLogin();
    }
  }

  // Resolve by this deployment's own domain first, so a newly granted (or
  // moved) site connects without ever touching a file -- same mechanism
  // as the storefront's app.js. Falls back to whatever siteId was baked
  // in at download time if no domain is registered yet.
  if (API_BASE) {
    fetch(API_BASE + "/api/sites/resolve?domain=" + encodeURIComponent(window.location.hostname))
      .then(function (res) {
        if (!res.ok) throw new Error("no-domain-match");
        return res.json();
      })
      .then(function (data) {
        if (data && data.siteId) {
          SITE_ID = data.siteId;
          PW_KEY = "wyntek_site_pw:" + SITE_ID;
        }
        boot();
      })
      .catch(function () {
        boot();
      });
  } else {
    boot();
  }
})();
