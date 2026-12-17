/* =====================================================================
   Nordtrail core — shared layout, cart/user store, dataLayer, consent,
   auto-tracking and the on-page Inspector. You normally DON'T edit this:
   it is the "website". Your Contentsquare work goes in GTM or in your own
   script that listens to the dataLayer (see cs-solutions.js for a reference).
   ===================================================================== */
(function () {
  var NT = window.NT = {};
  var html = document.documentElement;
  NT.pageType = html.getAttribute("data-page-type") || "other";
  NT.CURRENCY = "USD";

  /* ---------------- utilities ---------------- */
  NT.$ = function (s, r) { return (r || document).querySelector(s); };
  NT.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  NT.money = function (n) { return "$" + Number(n).toFixed(2); };
  NT.qs = function (k) { return new URLSearchParams(location.search).get(k); };
  NT.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function ls(k, v) {
    try {
      if (v === undefined) { var r = localStorage.getItem(k); return r ? JSON.parse(r) : null; }
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v));
    } catch (e) { return null; }
  }
  NT.ls = ls;
  NT.uid = function (p) { return (p || "") + Math.random().toString(36).slice(2, 8).toUpperCase(); };

  /* ---------------- A/B test assignment (for dynamic-var practice) ---------------- */
  NT.abVariant = ls("nt_ab_hero") || (Math.random() < 0.5 ? "A" : "B");
  ls("nt_ab_hero", NT.abVariant);

  /* ---------------- stores ---------------- */
  NT.cart = {
    items: function () { return ls("nt_cart") || []; },
    save: function (items) { ls("nt_cart", items); NT.renderCartCount(); },
    count: function () { return this.items().reduce(function (a, i) { return a + i.qty; }, 0); },
    subtotal: function () { return this.items().reduce(function (a, i) { return a + i.qty * i.price; }, 0); },
    add: function (p, opts) {
      opts = opts || {};
      var items = this.items(), key = p.sku + "|" + (opts.color || p.colors[0]) + "|" + (opts.size || p.sizes[0]);
      var ex = items.filter(function (i) { return i.key === key; })[0];
      var qty = opts.qty || 1;
      if (ex) ex.qty += qty; else items.push({ key: key, sku: p.sku, name: p.name, price: p.price, qty: qty, color: opts.color || p.colors[0], size: opts.size || p.sizes[0], image: p.image, category: CATALOG.categories[p.category].label });
      this.save(items);
      NT.dl("add_to_cart", { ecommerce: { currency: NT.CURRENCY, value: p.price * qty, items: [CATALOG.toItem(p, { quantity: qty, item_variant: (opts.color || p.colors[0]) + " / " + (opts.size || p.sizes[0]), item_list_name: opts.list || undefined })] } });
      NT.openMiniCart();
    },
    setQty: function (key, qty) {
      var items = this.items(), it = items.filter(function (i) { return i.key === key; })[0];
      if (!it) return;
      var diff = qty - it.qty;
      if (qty <= 0) return this.remove(key);
      it.qty = qty; this.save(items);
      NT.dl(diff > 0 ? "add_to_cart" : "remove_from_cart", { ecommerce: { currency: NT.CURRENCY, value: Math.abs(diff) * it.price, items: [{ item_id: it.sku, item_name: it.name, price: it.price, quantity: Math.abs(diff), item_variant: it.color + " / " + it.size }] } });
    },
    remove: function (key) {
      var items = this.items(), it = items.filter(function (i) { return i.key === key; })[0];
      this.save(items.filter(function (i) { return i.key !== key; }));
      if (it) NT.dl("remove_from_cart", { ecommerce: { currency: NT.CURRENCY, value: it.qty * it.price, items: [{ item_id: it.sku, item_name: it.name, price: it.price, quantity: it.qty }] } });
    },
    clear: function () { ls("nt_cart", []); NT.renderCartCount(); }
  };
  NT.user = {
    get: function () { return ls("nt_user"); },
    login: function (u) { ls("nt_user", u); },
    logout: function () { ls("nt_user", null); }
  };
  NT.wishlist = {
    all: function () { return ls("nt_wish") || []; },
    toggle: function (sku) {
      var w = this.all(), on = w.indexOf(sku) === -1;
      ls("nt_wish", on ? w.concat(sku) : w.filter(function (s) { return s !== sku; }));
      NT.dl(on ? "add_to_wishlist" : "remove_from_wishlist", { item_id: sku });
      return on;
    }
  };

  /* ---------------- dataLayer ---------------- */
  window.dataLayer = window.dataLayer || [];
  NT.context = function () {
    var u = NT.user.get();
    return {
      page_type: NT.pageType,
      page_path: location.pathname + location.search,
      login_status: u ? "logged_in" : "guest",
      user_id: u ? u.id : undefined,
      user_tier: u ? u.tier : undefined,
      cart_value: Number(NT.cart.subtotal().toFixed(2)),
      cart_items: NT.cart.count(),
      ab_hero_variant: NT.abVariant,
      consent: (function () { try { return localStorage.getItem("nt_consent") || "unknown"; } catch (e) { return "unknown"; } })()
    };
  };
  NT.dl = function (event, params) {
    var obj = { event: event };
    if (params && params.ecommerce) window.dataLayer.push({ ecommerce: null }); // GA4/GTM good practice
    for (var k in (params || {})) obj[k] = params[k];
    window.dataLayer.push(obj);
    try { document.dispatchEvent(new CustomEvent("nt:dl", { detail: obj })); } catch (e) {}
    return obj;
  };

  /* ---------------- toast / modal / drawer ---------------- */
  NT.toast = function (msg, type) {
    var box = NT.$(".toasts") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "toasts" }));
    var t = document.createElement("div"); t.className = "toast " + (type || ""); t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  };
  NT.openModal = function (id, label) {
    var m = document.getElementById(id); if (!m) return;
    m.classList.add("show"); NT.$("#overlay").classList.add("show");
    NT.dl("modal_open", { modal_id: id, modal_name: label || id });
  };
  NT.closeModal = function (id) {
    var m = document.getElementById(id); if (!m || !m.classList.contains("show")) return;
    m.classList.remove("show"); NT.$("#overlay").classList.remove("show");
    NT.dl("modal_close", { modal_id: id });
  };
  NT.openMiniCart = function () { NT.renderMiniCart(); NT.$("#mini-cart").classList.add("show"); NT.$("#overlay").classList.add("show"); NT.dl("mini_cart_open", {}); };
  NT.closeMiniCart = function () { NT.$("#mini-cart").classList.remove("show"); NT.$("#overlay").classList.remove("show"); };

  /* ---------------- product card ---------------- */
  NT.productCard = function (p, list, index) {
    var wished = NT.wishlist.all().indexOf(p.sku) > -1;
    return '<div class="p-card" data-sku="' + p.sku + '" data-list="' + NT.esc(list || "") + '" data-index="' + (index || 0) + '">' +
      '<button class="wish ' + (wished ? "on" : "") + '" aria-label="Wishlist" data-wish="' + p.sku + '">' + (wished ? "♥" : "♡") + '</button>' +
      '<a href="product.html?id=' + p.sku + '" class="img select-item"><img src="' + p.image + '" alt="' + NT.esc(p.name) + '" loading="lazy" width="400" height="400"></a>' +
      '<div class="body">' +
      (p.compareAt ? '<span class="badge sale">Sale</span>' : '<span class="badge">' + CATALOG.categories[p.category].label + '</span>') +
      '<a class="name select-item" href="product.html?id=' + p.sku + '">' + NT.esc(p.name) + '</a>' +
      '<span class="small"><span class="stars">' + "★★★★★".slice(0, Math.round(p.rating)) + '</span> <span class="muted">(' + p.reviews + ')</span></span>' +
      '<span class="price">' + NT.money(p.price) + (p.compareAt ? '<s>' + NT.money(p.compareAt) + '</s>' : '') + '</span>' +
      '<div class="actions"><button class="btn sm" data-add="' + p.sku + '">Add to cart</button><button class="btn sm ghost" data-quick="' + p.sku + '">Quick view</button></div>' +
      '</div></div>';
  };
  // delegated product-card behaviour (works on every page)
  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add) { var card = add.closest(".p-card"); NT.cart.add(CATALOG.get(add.dataset.add), { list: card && card.dataset.list }); return; }
    var w = e.target.closest("[data-wish]");
    if (w) { var on = NT.wishlist.toggle(w.dataset.wish); w.classList.toggle("on", on); w.textContent = on ? "♥" : "♡"; NT.toast(on ? "Saved to wishlist" : "Removed from wishlist"); return; }
    var sel = e.target.closest(".select-item");
    if (sel) { var c = sel.closest(".p-card"), p = CATALOG.get(c.dataset.sku); NT.dl("select_item", { ecommerce: { item_list_name: c.dataset.list, items: [CATALOG.toItem(p, { index: +c.dataset.index, item_list_name: c.dataset.list })] } }); }
    var q = e.target.closest("[data-quick]");
    if (q) NT.quickView(CATALOG.get(q.dataset.quick));
  });
  NT.trackListView = function (list, products) {
    NT.dl("view_item_list", { ecommerce: { item_list_name: list, items: products.map(function (p, i) { return CATALOG.toItem(p, { index: i, item_list_name: list }); }) } });
  };
  NT.quickView = function (p) {
    var m = NT.$("#quick-view .qv-body");
    m.innerHTML = '<div class="grid grid-2"><img src="' + p.image + '" alt=""><div><h2>' + NT.esc(p.name) + '</h2><p class="price">' + NT.money(p.price) + '</p><p class="muted small">' + p.sku + '</p><button class="btn" data-add="' + p.sku + '">Add to cart</button> <a class="btn ghost" href="product.html?id=' + p.sku + '">Full details</a></div></div>';
    NT.openModal("quick-view", "Quick view: " + p.name);
    NT.dl("view_item", { view_type: "quick_view", ecommerce: { currency: NT.CURRENCY, value: p.price, items: [CATALOG.toItem(p)] } });
  };

  /* ---------------- layout ---------------- */
  var NAV = [
    ["index.html", "Home", "home"],
    ["shop.html", "Shop", "plp", true],
    ["blog.html", "Journal", "content"],
    ["app.html", "My Hub (SPA)", "app"],
    ["forms.html", "Forms", "forms"],
    ["bug-lab.html", "Bug Lab", "bug-lab"],
    ["lab.html", "Lab Guide", "lab"]
  ];
  function header() {
    var u = NT.user.get();
    var mega = Object.keys(CATALOG.categories).map(function (c) { return '<a href="shop.html?cat=' + c + '">' + CATALOG.categories[c].label + '</a>'; }).join("") +
      '<a href="shop.html?sale=1" style="color:var(--accent)">Sale</a><a href="shop.html">All products</a>';
    return '<div class="promo-bar" id="promo-bar">Free shipping over $150 · Use code <b>TRAIL10</b> for 10% off · <a href="shop.html?sale=1" data-track="promo_bar_click">Shop the sale →</a></div>' +
      '<header class="site"><div class="container bar">' +
      '<a class="logo" href="index.html">Nord<span>trail</span></a>' +
      '<nav class="main">' + NAV.map(function (n) {
        var active = (NT.pageType === n[2]) ? " active" : "";
        return '<div class="nav-item"><a class="top' + active + '" href="' + n[0] + '" data-track="nav_' + n[2] + '">' + n[1] + (n[3] ? " ▾" : "") + '</a>' + (n[3] ? '<div class="mega">' + mega + '</div>' : '') + '</div>';
      }).join("") + '</nav>' +
      '<form class="search-wrap" action="search.html" role="search" autocomplete="off"><input type="search" name="q" id="site-search" placeholder="Search jackets, tents…" aria-label="Search"><div class="suggest hidden" id="suggest"></div></form>' +
      '<div class="header-actions">' +
      '<a class="icon-btn" href="account.html" id="account-link">' + (u ? "Hi, " + NT.esc(u.firstName) : "Sign in") + '</a>' +
      '<button class="icon-btn" id="cart-btn" aria-label="Cart">Cart <span class="count" id="cart-count">0</span></button>' +
      '</div></div></header>';
  }
  function footer() {
    return '<footer class="site"><div class="container"><div class="cols">' +
      '<div><h4>Shop</h4>' + Object.keys(CATALOG.categories).map(function (c) { return '<div><a href="shop.html?cat=' + c + '">' + CATALOG.categories[c].label + '</a></div>'; }).join("") + '</div>' +
      '<div><h4>Help</h4><div><a href="forms.html">Contact us</a></div><div><a href="downloads/size-guide.pdf" download>Size guide (PDF)</a></div><div><a href="https://example.com/returns" target="_blank" rel="noopener">Returns policy (external)</a></div><div><a href="cart.html">Your cart</a></div></div>' +
      '<div><h4>Practice</h4><div><a href="lab.html">Lab Guide</a></div><div><a href="bug-lab.html">Bug Lab</a></div><div><a href="app.html">SPA</a></div><div><button class="link-btn" style="color:#cfd6d2" id="reset-consent">Change cookie consent</button></div></div>' +
      '<div><h4>Newsletter</h4><form id="footer-newsletter" novalidate><input type="email" name="email" placeholder="you@example.com" class="pii" aria-label="Email"><button class="btn sm accent" type="submit">Subscribe</button><div class="err" id="fn-err"></div></form></div>' +
      '</div><p class="small" style="margin-top:28px">Nordtrail is a fictional store built for analytics practice. No real orders, payments or accounts. Never type real personal data here.</p></div></footer>' +
      '<div class="overlay" id="overlay"></div>' +
      '<aside class="drawer" id="mini-cart" aria-label="Mini cart"><header><b>Your cart</b><button class="icon-btn" id="mini-close">✕</button></header><div class="items" id="mini-items"></div><footer><div class="summary-line total"><span>Subtotal</span><span id="mini-sub"></span></div><a class="btn block" href="cart.html" data-track="mini_cart_view_cart">View cart</a><div style="height:8px"></div><a class="btn block accent" href="checkout.html" data-track="mini_cart_checkout">Checkout</a></footer></aside>' +
      '<div class="modal" id="quick-view" role="dialog"><div class="box"><button class="close" data-close-modal="quick-view">✕</button><div class="qv-body"></div></div></div>' +
      '<div class="toasts"></div>';
  }
  NT.renderCartCount = function () { var c = NT.$("#cart-count"); if (c) c.textContent = NT.cart.count(); };
  NT.renderMiniCart = function () {
    var items = NT.cart.items();
    NT.$("#mini-items").innerHTML = items.length ? items.map(function (i) {
      return '<div class="mini-item"><img src="' + i.image + '" alt=""><div style="flex:1"><div><b>' + NT.esc(i.name) + '</b></div><div class="small muted">' + NT.esc(i.color) + ' / ' + NT.esc(i.size) + ' · Qty ' + i.qty + '</div></div><div>' + NT.money(i.price * i.qty) + '</div></div>';
    }).join("") : '<p class="muted">Your cart is empty.</p>';
    NT.$("#mini-sub").textContent = NT.money(NT.cart.subtotal());
  };

  /* ---------------- search autocomplete ---------------- */
  function bindSearch() {
    var input = NT.$("#site-search"), box = NT.$("#suggest"), hl = -1, timer;
    if (!input) return;
    if (NT.qs("q") && NT.pageType === "search") input.value = NT.qs("q");
    input.addEventListener("input", function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var res = CATALOG.search(input.value).slice(0, 6); hl = -1;
        if (!input.value.trim()) { box.classList.add("hidden"); return; }
        box.innerHTML = res.length ? res.map(function (p) { return '<a href="product.html?id=' + p.sku + '" data-suggest="' + p.sku + '">' + NT.esc(p.name) + ' <span class="muted small">' + NT.money(p.price) + '</span></a>'; }).join("") : '<a class="muted">No suggestions</a>';
        box.classList.remove("hidden");
      }, 150);
    });
    input.addEventListener("keydown", function (e) {
      var links = NT.$$("a[data-suggest]", box);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hl = Math.max(0, Math.min(links.length - 1, hl + (e.key === "ArrowDown" ? 1 : -1))); links.forEach(function (l, i) { l.classList.toggle("hl", i === hl); }); }
      if (e.key === "Enter" && hl > -1 && links[hl]) { e.preventDefault(); links[hl].click(); }
      if (e.key === "Escape") box.classList.add("hidden");
    });
    box.addEventListener("mousedown", function (e) { var a = e.target.closest("a[data-suggest]"); if (a) NT.dl("search_suggestion_click", { search_term: input.value, item_id: a.dataset.suggest }); });
    input.addEventListener("blur", function () { setTimeout(function () { box.classList.add("hidden"); }, 200); });
    input.form.addEventListener("submit", function (e) { if (!input.value.trim()) { e.preventDefault(); NT.toast("Type something to search", "error"); } });
  }

  /* ---------------- consent banner ---------------- */
  function consentBanner(force) {
    var state = null; try { state = localStorage.getItem("nt_consent"); } catch (e) {}
    if (state && !force) return;
    var old = NT.$("#consent"); if (old) old.remove();
    var b = document.createElement("div"); b.className = "consent"; b.id = "consent";
    b.innerHTML = '<b>Cookies & analytics</b><p class="small muted">We use Contentsquare to understand how visitors use this practice store (heatmaps, session replay). Accept to load it.</p><div class="row"><button class="btn sm" id="consent-accept">Accept all</button><button class="btn sm ghost" id="consent-decline">Decline</button><a class="small" href="lab.html#consent">How this works</a></div>';
    document.body.appendChild(b);
    NT.dl("consent_banner_view", {});
    NT.$("#consent-accept").onclick = function () { setConsent("granted"); };
    NT.$("#consent-decline").onclick = function () { setConsent("denied"); };
  }
  function setConsent(v) {
    var prev = null; try { prev = localStorage.getItem("nt_consent"); localStorage.setItem("nt_consent", v); } catch (e) {}
    var b = NT.$("#consent"); if (b) b.remove();
    NT.dl("consent_update", { consent_analytics: v, previous: prev || "unknown" });
    if (v === "granted" && window.__csLoadAll) window.__csLoadAll();
    if (v === "denied" && prev === "granted") NT.toast("Consent withdrawn — reload to stop the tag (and see the Lab Guide's opt-out exercise)");
  }
  NT.setConsent = setConsent;

  /* ---------------- auto-tracking ---------------- */
  function autoTracking() {
    // generic clicks: any element with data-track="name"
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-track]");
      if (t) NT.dl("ui_click", { click_name: t.getAttribute("data-track"), click_text: (t.innerText || "").trim().slice(0, 60) });
      var a = e.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (/\.(pdf|csv|zip|docx?|xlsx?)$/i.test(href)) NT.dl("file_download", { file_name: href.split("/").pop(), file_extension: href.split(".").pop(), link_url: a.href });
      else if (a.hostname && a.hostname !== location.hostname) NT.dl("outbound_click", { link_url: a.href, link_domain: a.hostname });
    }, true);
    // scroll depth
    var marks = [25, 50, 75, 90], sent = {};
    window.addEventListener("scroll", function () {
      var h = document.documentElement, pct = (h.scrollTop + innerHeight) / h.scrollHeight * 100;
      marks.forEach(function (m) { if (pct >= m && !sent[m]) { sent[m] = 1; NT.dl("scroll_depth", { percent_scrolled: m }); } });
    }, { passive: true });
    // JS errors land in the dataLayer too (Contentsquare's Error Analysis captures them natively)
    window.addEventListener("error", function (e) { if (e.message) NT.dl("js_error", { error_message: String(e.message).slice(0, 200), error_source: (e.filename || "").split("/").pop(), error_line: e.lineno }); });
    window.addEventListener("unhandledrejection", function (e) { NT.dl("js_error", { error_message: "Unhandled rejection: " + String(e.reason && e.reason.message || e.reason).slice(0, 180) }); });
  }

  /* ---------------- footer newsletter ---------------- */
  function bindNewsletter() {
    var f = NT.$("#footer-newsletter"); if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = f.email.value.trim(), err = NT.$("#fn-err");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { err.textContent = "Please enter a valid email."; NT.dl("form_error", { form_id: "footer-newsletter", field: "email", error_message: "invalid_email" }); return; }
      err.textContent = ""; f.reset(); NT.toast("Subscribed! (not really)");
      NT.dl("newsletter_signup", { location: "footer" });
    });
  }

  /* =====================================================================
     INSPECTOR — shows every dataLayer push and every _uxa command live.
     Persists across page loads (sessionStorage) so you can follow a journey.
     ===================================================================== */
  var Insp = { key: "nt_inspector_log", filter: "all" };
  Insp.load = function () { try { return JSON.parse(sessionStorage.getItem(Insp.key)) || []; } catch (e) { return []; } };
  Insp.save = function (l) { try { sessionStorage.setItem(Insp.key, JSON.stringify(l.slice(-250))); } catch (e) {} };
  Insp.add = function (kind, payload) {
    var l = Insp.load();
    var entry = { k: kind, t: new Date().toLocaleTimeString(), p: payload, pg: location.pathname.split("/").pop() || "index.html" };
    l.push(entry); Insp.save(l); Insp.renderOne(entry);
  };
  Insp.fmt = function (v) { try { return JSON.stringify(v, function (k, val) { return typeof val === "function" ? "ƒ()" : (val instanceof Element ? "<" + val.tagName.toLowerCase() + ">" : val); }); } catch (e) { return String(v); } };
  Insp.renderOne = function (e) {
    var log = NT.$("#cs-inspector .log"); if (!log) return;
    if (Insp.filter !== "all" && Insp.filter !== e.k) return;
    var d = document.createElement("div"); d.className = e.k;
    var label = e.k === "dl" ? "dataLayer" : e.k === "uxa" ? "_uxa" : "info";
    d.textContent = "[" + e.t + "] " + e.pg + " · " + label + " → " + Insp.fmt(e.p);
    log.appendChild(d); log.scrollTop = log.scrollHeight;
  };
  Insp.renderAll = function () { var log = NT.$("#cs-inspector .log"); if (!log) return; log.innerHTML = ""; Insp.load().forEach(Insp.renderOne); };
  Insp.mount = function () {
    var w = document.createElement("div"); w.id = "cs-inspector";
    if (sessionStorage.getItem("nt_insp_open") === "1") w.className = "open";
    w.innerHTML = '<div class="panel"><div class="ph"><b style="color:#7df0b5">Inspector</b>' +
      '<button data-f="all" class="on">All</button><button data-f="dl">dataLayer</button><button data-f="uxa">_uxa</button><button data-f="sys">info</button>' +
      '<button data-act="status">Status</button><button data-act="clear">Clear</button></div><div class="log"></div></div>' +
      '<button class="pill" title="Inspector (Ctrl+Shift+I is the browser\'s — this one is ours)">⚡ Inspector</button>';
    document.body.appendChild(w);
    w.querySelector(".pill").onclick = function () { w.classList.toggle("open"); sessionStorage.setItem("nt_insp_open", w.classList.contains("open") ? "1" : "0"); };
    w.querySelector(".ph").onclick = function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.f) { Insp.filter = b.dataset.f; NT.$$("[data-f]", w).forEach(function (x) { x.classList.toggle("on", x === b); }); Insp.renderAll(); }
      if (b.dataset.act === "clear") { Insp.save([]); Insp.renderAll(); }
      if (b.dataset.act === "status") Insp.add("sys", Insp.status());
    };
    Insp.renderAll();
  };
  Insp.status = function () {
    var cfg = window.CS_PRACTICE || {};
    return {
      loader: window.__csLoaderStatus, tag_id_set: !!cfg.TAG_ID, gtm_id: cfg.GTM_ID || null,
      tag_present: !!(window._uxa && !Array.isArray(window._uxa)) || typeof window.CS_CONF !== "undefined",
      solutions: (function () { try { return localStorage.getItem("cs_solutions") || (cfg.SOLUTIONS_DEFAULT ? "on(default)" : "off(default)"); } catch (e) { return "?"; } })(),
      consent: NT.context().consent, ab_variant: NT.abVariant
    };
  };
  // hook dataLayer.push
  (function hookDL() {
    var dl = window.dataLayer, orig = dl.push;
    dl.push = function () { for (var i = 0; i < arguments.length; i++) if (arguments[i] && arguments[i].event && arguments[i].event.indexOf("gtm.") !== 0) Insp.add("dl", arguments[i]); return orig.apply(dl, arguments); };
  })();
  // hook _uxa (re-hooks if the tag swaps the object/push function)
  var uxaSeen = 0;
  function hookUXA() {
    var u = window._uxa; if (!u) return;
    if (Array.isArray(u) && !u.__ntLoggedQueue) { for (var i = uxaSeen; i < u.length; i++) Insp.add("uxa", u[i]); u.__ntLoggedQueue = true; }
    if (typeof u.push === "function" && !u.push.__ntWrapped) {
      var orig = u.push;
      var wrapped = function () { for (var i = 0; i < arguments.length; i++) Insp.add("uxa", arguments[i]); return orig.apply(u, arguments); };
      wrapped.__ntWrapped = true;
      try { u.push = wrapped; } catch (e) {}
    }
  }
  setInterval(hookUXA, 250);

  /* ---------------- boot ---------------- */
  function boot() {
    document.body.insertAdjacentHTML("afterbegin", header());
    document.body.insertAdjacentHTML("beforeend", footer());
    NT.renderCartCount();
    NT.$("#cart-btn").onclick = NT.openMiniCart;
    NT.$("#mini-close").onclick = NT.closeMiniCart;
    NT.$("#overlay").onclick = function () { NT.closeMiniCart(); NT.$$(".modal.show").forEach(function (m) { NT.closeModal(m.id); }); };
    document.addEventListener("click", function (e) { var c = e.target.closest("[data-close-modal]"); if (c) NT.closeModal(c.getAttribute("data-close-modal")); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { NT.$$(".modal.show").forEach(function (m) { NT.closeModal(m.id); }); NT.closeMiniCart(); } });
    NT.$("#reset-consent").onclick = function () { consentBanner(true); };
    bindSearch(); bindNewsletter(); autoTracking(); Insp.mount(); hookUXA();
    Insp.add("sys", "page loaded: " + document.title);
    // the page_view event — every page sends one with the full context
    NT.dl("page_view", NT.context());
    consentBanner(false);
    if (typeof window.pageInit === "function") window.pageInit();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
