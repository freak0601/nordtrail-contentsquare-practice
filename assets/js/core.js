/* =====================================================================
   Nordtrail core — shared layout, cart/user store, dataLayer, consent,
   auto-tracking and the on-page Inspector. You normally DON'T edit this:
   it is "the website". Your Contentsquare work goes in GTM.

   TWO MODES (switch on lab.html):
   - dataLayer mode (default): the site pushes GA4-style events to dataLayer.
   - HARD mode: the site pushes NOTHING. You must detect everything in GTM with
     click / form / element-visibility / history-change triggers and DOM variables.
     Stable hooks for that: data-action, data-sku, data-price…, element ids,
     JSON-LD on product pages, #order-confirmation data-* on the thank-you page,
     and first-party cookies nt_login / nt_user_id / nt_user_tier.
   ===================================================================== */
(function () {
  var NT = window.NT = {};
  var html = document.documentElement;
  NT.pageType = html.getAttribute("data-page-type") || "other";
  NT.CURRENCY = "USD";
  NT.FREE_SHIP = 150;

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
  NT.cookie = function (k, v, days) {
    if (v === undefined) { var m = document.cookie.match("(?:^|; )" + k + "=([^;]*)"); return m ? decodeURIComponent(m[1]) : null; }
    document.cookie = k + "=" + encodeURIComponent(v) + "; path=/; max-age=" + (v === "" ? 0 : (days || 30) * 86400) + "; SameSite=Lax";
  };
  NT.stars = function (r) { var n = Math.round(r); return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); };

  /* ---------------- mode ---------------- */
  NT.dlEnabled = (function () { try { return localStorage.getItem("nt_dl_mode") !== "off"; } catch (e) { return true; } })();
  html.setAttribute("data-tracking-mode", NT.dlEnabled ? "datalayer" : "hard");

  /* ---------------- A/B test assignment ---------------- */
  NT.abVariant = ls("nt_ab_hero") || (Math.random() < 0.5 ? "A" : "B");
  ls("nt_ab_hero", NT.abVariant);
  NT.cookie("nt_ab_hero", NT.abVariant, 90);

  /* ---------------- stores ---------------- */
  NT.cart = {
    items: function () { return ls("nt_cart") || []; },
    save: function (items) { ls("nt_cart", items); NT.renderCartCount(); if (window.onCartChange) { try { window.onCartChange(); } catch (e) {} } },
    count: function () { return this.items().reduce(function (a, i) { return a + i.qty; }, 0); },
    subtotal: function () { return this.items().reduce(function (a, i) { return a + i.qty * i.price; }, 0); },
    add: function (p, opts) {
      opts = opts || {};
      var color = opts.color || p.colors[0], size = opts.size || p.sizes[0], qty = opts.qty || 1;
      var items = this.items(), key = p.sku + "|" + color + "|" + size + (opts.meta ? "|" + NT.uid() : "");
      var ex = items.filter(function (i) { return i.key === key; })[0];
      if (ex) ex.qty += qty; else items.push({ key: key, sku: p.sku, name: p.name, price: p.price, qty: qty, color: color, size: size, image: p.image, category: CATALOG.categories[p.category].label, meta: opts.meta || null });
      this.save(items);
      NT.dl("add_to_cart", { ecommerce: { currency: NT.CURRENCY, value: NT.r2(p.price * qty), items: [NT.cartItem({ sku: p.sku, name: p.name, price: p.price, qty: qty, color: color, size: size }, { item_list_name: opts.list || undefined })] } });
      if (!opts.silent) NT.openMiniCart();
    },
    setQty: function (key, qty) {
      var items = this.items(), it = items.filter(function (i) { return i.key === key; })[0];
      if (!it) return;
      if (qty <= 0) return this.remove(key);
      var diff = qty - it.qty;
      it.qty = qty; this.save(items);
      NT.dl(diff > 0 ? "add_to_cart" : "remove_from_cart", { ecommerce: { currency: NT.CURRENCY, value: NT.r2(Math.abs(diff) * it.price), items: [NT.cartItem(it, { quantity: Math.abs(diff) })] } });
    },
    remove: function (key) {
      var items = this.items(), it = items.filter(function (i) { return i.key === key; })[0];
      this.save(items.filter(function (i) { return i.key !== key; }));
      if (it) NT.dl("remove_from_cart", { ecommerce: { currency: NT.CURRENCY, value: NT.r2(it.qty * it.price), items: [NT.cartItem(it)] } });
    },
    clear: function () { ls("nt_cart", []); NT.renderCartCount(); }
  };

  /* ---------- ONE item builder for every ecommerce event (same fields everywhere) ----------
     value rule on every event: sum(price x quantity) of the items sent, minus any discount,
     rounded to 2 decimals. Tax and shipping are never inside value; they have their own fields. */
  /* Remove personal data from free text before it reaches the dataLayer (search terms, etc.) */
  NT.redact = function (s) {
    return String(s == null ? "" : s)
      .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]")
      .replace(/\+?\d[\d\s().-]{5,}\d/g, "[number]")
      .slice(0, 100);
  };
  NT.r2 = function (n) { return Math.round((Number(n) || 0) * 100) / 100; };
  NT.cartItem = function (i, extra) {
    var p = window.CATALOG && CATALOG.get(i.sku);
    var it = p ? CATALOG.toItem(p) : { item_id: i.sku, item_name: i.name, item_brand: "Nordtrail", item_category: i.category || "Other", price: i.price, quantity: 1 };
    it.price = NT.r2(i.price); it.quantity = i.qty;
    var v = [i.color, i.size].filter(function (x) { return x && x !== "One size"; }).join(" / ");
    if (v) it.item_variant = v;
    for (var k in (extra || {})) it[k] = extra[k];
    return it;
  };
  NT.cartItems = function () { return NT.cart.items().map(function (i) { return NT.cartItem(i); }); };
  NT.GIFT_WRAP_ITEM = function () { return { item_id: "NT-GIFTWRAP", item_name: "Gift wrapping", item_brand: "Nordtrail", item_category: "Services", price: 5, quantity: 1 }; };
  NT.cartDiscount = function () { var pr = ls("nt_promo"); return pr ? NT.r2(NT.cart.subtotal() * pr.pct / 100) : 0; };
  NT.ecValue = function (items, discount) { return NT.r2(items.reduce(function (a, it) { return a + it.price * it.quantity; }, 0) - (discount || 0)); };
  NT.user = {
    get: function () { return ls("nt_user"); },
    login: function (u) {
      ls("nt_user", u);
      NT.cookie("nt_login", "1"); NT.cookie("nt_user_id", u.id); NT.cookie("nt_user_tier", u.tier);
      if (document.body) document.body.setAttribute("data-login-status", "logged_in");
    },
    logout: function () {
      ls("nt_user", null);
      NT.cookie("nt_login", ""); NT.cookie("nt_user_id", ""); NT.cookie("nt_user_tier", "");
      if (document.body) document.body.setAttribute("data-login-status", "guest");
    }
  };
  NT.wishlist = {
    all: function () { return ls("nt_wish") || []; },
    toggle: function (sku) {
      var w = this.all(), on = w.indexOf(sku) === -1;
      ls("nt_wish", on ? w.concat(sku) : w.filter(function (s) { return s !== sku; }));
      NT.dl(on ? "add_to_wishlist" : "remove_from_wishlist", { item_id: sku });
      NT.renderCartCount();
      return on;
    }
  };
  NT.recent = {
    add: function (sku) { var r = (ls("nt_recent") || []).filter(function (s) { return s !== sku; }); r.unshift(sku); ls("nt_recent", r.slice(0, 8)); },
    list: function (exclude) { return (ls("nt_recent") || []).filter(function (s) { return s !== exclude; }).map(CATALOG.get).filter(Boolean); }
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
  /* Implementation-checker log (localStorage): every site event + every _uxa command, across pages */
  NT.checkLog = function (kind, data) {
    try {
      var l = JSON.parse(localStorage.getItem("nt_check_log") || "[]");
      // every entry carries the setup it was recorded under, so the checker grades only the current container's work
      var c = window.CS_PRACTICE || {}, sol = false;
      try { var sv = localStorage.getItem("cs_solutions"); sol = (sv ? sv === "on" : !!c.SOLUTIONS_DEFAULT) && localStorage.getItem("nt_dl_mode") !== "off"; } catch (e) {}
      l.push({ k: kind, ts: Date.now(), pg: location.pathname.split("/").pop() || "index.html", d: data, gtm: c.GTM_ID || "", cs: c.TAG_ID || "", key: sol });
      localStorage.setItem("nt_check_log", JSON.stringify(l.slice(-800)));
    } catch (e) {}
  };
  NT.dl = function (event, params) {
    var obj = { event: event };
    for (var k in (params || {})) obj[k] = params[k];
    NT.checkLog("site", obj); // recorded in both modes, so the checker can compare expected vs. sent
    if (!NT.dlEnabled) return obj; // HARD MODE: the site pushes nothing
    if (params && params.ecommerce) window.dataLayer.push({ ecommerce: null });
    window.dataLayer.push(obj);
    try { document.dispatchEvent(new CustomEvent("nt:dl", { detail: obj })); } catch (e) {}
    return obj;
  };

  /* ---------------- toast / modal / drawer ---------------- */
  NT.toast = function (msg, type) {
    var box = NT.$(".toasts") || document.body.appendChild(Object.assign(document.createElement("div"), { className: "toasts" }));
    var t = document.createElement("div"); t.className = "toast " + (type || ""); t.setAttribute("role", type === "error" ? "alert" : "status"); t.textContent = msg; box.appendChild(t);
    setTimeout(function () { t.remove(); }, 3500);
  };
  NT.openModal = function (id, label) {
    var m = document.getElementById(id); if (!m) return;
    m.classList.add("show"); NT.$("#overlay").classList.add("show"); document.body.classList.add("no-scroll");
    NT.dl("modal_open", { modal_id: id, modal_name: label || id });
  };
  NT.closeModal = function (id, method) {
    var m = document.getElementById(id); if (!m || !m.classList.contains("show")) return;
    m.classList.remove("show"); NT.$("#overlay").classList.remove("show"); document.body.classList.remove("no-scroll");
    NT.dl("modal_close", { modal_id: id, close_method: method || "programmatic" });
  };
  NT.openMiniCart = function () { NT.renderMiniCart(); NT.$("#mini-cart").classList.add("show"); NT.$("#overlay").classList.add("show"); NT.dl("mini_cart_open", { cart_items: NT.cart.count(), cart_value: NT.r2(NT.cart.subtotal()) }); };
  NT.closeMiniCart = function (method) {
    var m = NT.$("#mini-cart"), wasOpen = m && m.classList.contains("show");
    if (m) m.classList.remove("show");
    if (!NT.$(".modal.show") && !NT.$("#mobile-menu.show")) NT.$("#overlay").classList.remove("show");
    if (wasOpen) NT.dl("mini_cart_close", { close_method: method || "programmatic", cart_items: NT.cart.count(), cart_value: Number(NT.cart.subtotal().toFixed(2)) });
  };
  NT.closeMobileMenu = function (method) {
    var mm = NT.$("#mobile-menu"); if (!mm || !mm.classList.contains("show")) return;
    mm.classList.remove("show"); if (!NT.$(".modal.show") && !NT.$("#mini-cart.show")) NT.$("#overlay").classList.remove("show");
    NT.dl("mobile_menu_close", { close_method: method || "programmatic" });
  };

  /* ---------------- product card ---------------- */
  NT.productCard = function (p, list, index) {
    var wished = NT.wishlist.all().indexOf(p.sku) > -1, cat = CATALOG.categories[p.category].label;
    var badge = p.compareAt ? '<span class="badge sale">Sale</span>' : p.isNew ? '<span class="badge new">New</span>' : '';
    return '<article class="p-card" data-component="product-card" data-sku="' + p.sku + '" data-name="' + NT.esc(p.name) + '" data-price="' + p.price + '" data-category="' + cat + '" data-list="' + NT.esc(list || "") + '" data-position="' + ((index || 0) + 1) + '">' +
      '<button class="wish ' + (wished ? "on" : "") + '" aria-label="Add ' + NT.esc(p.name) + ' to wishlist" data-action="wishlist-toggle" data-wish="' + p.sku + '">' + (wished ? "♥" : "♡") + '</button>' +
      '<a href="product.html?id=' + p.sku + '" class="img select-item" data-action="select-item"><img src="' + p.image + '" alt="' + NT.esc(p.name) + '" loading="lazy" width="600" height="600">' + (badge ? '<span class="badges">' + badge + '</span>' : '') + '</a>' +
      '<div class="body">' +
      '<span class="muted small">' + cat + '</span>' +
      '<a class="name select-item" data-action="select-item" href="product.html?id=' + p.sku + '">' + NT.esc(p.name) + '</a>' +
      '<span class="small"><span class="stars" aria-label="' + p.rating + ' out of 5">' + NT.stars(p.rating) + '</span> <span class="muted">(' + p.reviews + ')</span></span>' +
      '<span class="price">' + NT.money(p.price) + (p.compareAt ? '<s>' + NT.money(p.compareAt) + '</s>' : '') + '</span>' +
      '<div class="swatch-row">' + p.colors.map(function (c) { return '<i title="' + c + '" style="background:' + (CATALOG.colorHex[c] || "#ccc") + '"></i>'; }).join("") + '</div>' +
      '<div class="actions"><button class="btn sm" data-action="add-to-cart" data-add="' + p.sku + '">Add to cart</button><button class="btn sm ghost" data-action="quick-view" data-quick="' + p.sku + '">Quick view</button></div>' +
      '</div></article>';
  };
  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-add]");
    if (add) { var card = add.closest(".p-card"); NT.cart.add(CATALOG.get(add.dataset.add), { list: card && card.dataset.list }); return; }
    var w = e.target.closest("[data-wish]");
    if (w) { var on = NT.wishlist.toggle(w.dataset.wish); w.classList.toggle("on", on); w.textContent = on ? "♥" : "♡"; NT.toast(on ? "Saved to wishlist" : "Removed from wishlist"); return; }
    var sel = e.target.closest(".select-item");
    if (sel) { var c = sel.closest(".p-card"); if (c) { var p = CATALOG.get(c.dataset.sku); NT.dl("select_item", { ecommerce: { item_list_name: c.dataset.list, items: [CATALOG.toItem(p, { index: +c.dataset.position - 1, item_list_name: c.dataset.list })] } }); } }
    var q = e.target.closest("[data-quick]");
    if (q) NT.quickView(CATALOG.get(q.dataset.quick));
  });
  NT.trackListView = function (list, products) {
    NT.dl("view_item_list", { ecommerce: { item_list_name: list, items: products.map(function (p, i) { return CATALOG.toItem(p, { index: i, item_list_name: list }); }) } });
  };
  NT.quickView = function (p) {
    var m = NT.$("#quick-view .qv-body");
    m.innerHTML = '<div class="grid grid-2" data-component="quick-view" data-sku="' + p.sku + '" data-name="' + NT.esc(p.name) + '" data-price="' + p.price + '"><img src="' + p.image + '" alt="' + NT.esc(p.name) + '" style="border-radius:12px"><div><span class="muted small">' + CATALOG.categories[p.category].label + '</span><h2>' + NT.esc(p.name) + '</h2><p class="price" style="font-size:1.3rem">' + NT.money(p.price) + '</p><p class="muted">' + NT.esc(p.blurb) + '</p><p class="small"><span class="stars">' + NT.stars(p.rating) + '</span> ' + p.rating + ' (' + p.reviews + ' reviews)</p><button class="btn" data-action="add-to-cart" data-add="' + p.sku + '">Add to cart</button> <a class="btn ghost" href="product.html?id=' + p.sku + '" data-action="quick-view-details">Full details</a></div></div>';
    NT.openModal("quick-view", "Quick view: " + p.name);
    NT.dl("view_item", { view_type: "quick_view", ecommerce: { currency: NT.CURRENCY, value: p.price, items: [CATALOG.toItem(p)] } });
  };
  NT.rail = function (el, products, list) {
    if (!el || !products.length) { if (el) el.closest("section") && el.closest("section").classList.add("hidden"); return; }
    el.innerHTML = products.map(function (p, i) { return NT.productCard(p, list, i); }).join("");
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en, obs) { if (en[0].isIntersecting) { NT.trackListView(list, products); obs.disconnect(); } }, { threshold: 0.3 }).observe(el);
    }
  };

  /* ---------------- layout ---------------- */
  var NAV = [
    ["shop.html", "Shop", "plp", true],
    ["shop.html?sale=1", "Sale", "sale"],
    ["journal.html", "Journal", "content"],
    ["stores.html", "Stores", "stores"],
    ["help.html", "Help", "help"]
  ];
  function header() {
    var u = NT.user.get();
    var megaCats = CATALOG.visibleCategories().map(function (c) {
      var cat = CATALOG.categories[c];
      return '<a class="mega-tile" href="shop.html?cat=' + c + '" data-action="nav-category" data-category="' + c + '"><img src="' + cat.image + '" alt="" loading="lazy"><span>' + cat.label + '</span></a>';
    }).join("");
    var mega = '<div class="mega"><div class="mega-cols"><div><b>Shop by category</b>' + CATALOG.visibleCategories().map(function (c) { return '<a href="shop.html?cat=' + c + '" data-action="nav-category" data-category="' + c + '">' + CATALOG.categories[c].label + '</a>'; }).join("") +
      '<a href="shop.html" data-action="nav-all">All products</a><a href="shop.html?sale=1" class="accent-link" data-action="nav-sale">Sale</a><a href="gift-cards.html" data-action="nav-giftcards">Gift cards</a></div><div class="mega-tiles">' + megaCats + '</div></div></div>';
    var announcements = ["Free shipping on orders over $150", "Use code <b>TRAIL10</b> for 10% off your first order", "60-day free returns — no questions asked"];
    return '<div class="promo-bar" id="promo-bar" data-component="announcement-bar"><span id="announce" data-index="0">' + announcements[0] + '</span> · <a href="shop.html?sale=1" data-action="promo-bar-click" data-track="promo_bar_click">Shop the sale →</a></div>' +
      '<header class="site" id="site-header"><div class="container bar">' +
      '<button class="icon-btn hamburger" id="menu-btn" aria-label="Open menu" aria-controls="mobile-menu" data-action="mobile-menu-open">☰</button>' +
      '<a class="logo" href="index.html" data-action="logo-click">Nord<span>trail</span></a>' +
      '<nav class="main" aria-label="Main">' + NAV.map(function (n) {
        var active = (NT.pageType === n[2] || (n[2] === "sale" && NT.qs("sale"))) ? " active" : "";
        return '<div class="nav-item"><a class="top' + active + '" href="' + n[0] + '" data-action="nav-click" data-nav="' + n[1].toLowerCase() + '" data-track="nav_' + n[2] + '">' + n[1] + (n[3] ? " ▾" : "") + '</a>' + (n[3] ? mega : '') + '</div>';
      }).join("") + '</nav>' +
      '<form class="search-wrap" id="site-search-form" action="search.html" role="search" autocomplete="off"><input type="search" name="q" id="site-search" placeholder="Search jackets, tents, boots…" aria-label="Search"><div class="suggest hidden" id="suggest"></div></form>' +
      '<div class="header-actions">' +
      '<a class="icon-btn" href="account.html" id="account-link" data-action="account-link">' + (u ? 'Hi, <span class="pii" data-cs-mask>' + NT.esc(u.firstName) + '</span>' : "Sign in") + '</a>' +
      '<a class="icon-btn" href="wishlist.html" id="wishlist-link" aria-label="Wishlist" data-action="wishlist-link">♡ <span class="count" id="wish-count">0</span></a>' +
      '<button class="icon-btn" id="cart-btn" aria-label="Cart" data-action="mini-cart-open">Cart <span class="count" id="cart-count">0</span></button>' +
      '</div></div></header>' +
      '<nav class="mobile-menu" id="mobile-menu" aria-label="Mobile menu"><div class="row" style="justify-content:space-between"><a class="logo" href="index.html">Nord<span>trail</span></a><button class="icon-btn" id="menu-close" aria-label="Close menu" data-action="mobile-menu-close">✕</button></div>' +
      '<b class="muted small" style="display:block;margin-top:20px">SHOP</b>' + CATALOG.visibleCategories().map(function (c) { return '<a href="shop.html?cat=' + c + '" data-action="mobile-nav" data-category="' + c + '">' + CATALOG.categories[c].label + '</a>'; }).join("") +
      '<a href="shop.html?sale=1" data-action="mobile-nav">Sale</a><a href="gift-cards.html" data-action="mobile-nav">Gift cards</a>' +
      '<b class="muted small" style="display:block;margin-top:20px">MORE</b><a href="journal.html">Journal</a><a href="stores.html">Stores</a><a href="help.html">Help centre</a><a href="track-order.html">Track an order</a><a href="account.html">' + (u ? "My account" : "Sign in / Register") + '</a><a href="app.html">My Hub</a>' +
      '<b class="muted small" style="display:block;margin-top:20px">PRACTICE</b><a href="lab.html">Lab Guide</a><a href="checker.html">Implementation Checker</a><a href="bug-lab.html">Bug Lab</a><a href="forms.html">Forms lab</a></nav>';
  }
  function footer() {
    var cats = CATALOG.visibleCategories().map(function (c) { return '<li><a href="shop.html?cat=' + c + '">' + CATALOG.categories[c].label + '</a></li>'; }).join("");
    return '<section class="newsletter-band" id="newsletter-band" data-component="newsletter-band"><div class="container row" style="justify-content:space-between">' +
      '<div><h3 style="margin:0">Get the weekly trail report</h3><p class="muted" style="margin:4px 0 0">New routes, gear tests and member-only offers.</p></div>' +
      '<form id="footer-newsletter" name="footer-newsletter" class="row" novalidate data-form="newsletter"><input type="email" name="email" placeholder="you@example.com" class="pii" aria-label="Email address" style="min-width:240px"><button class="btn accent" type="submit" data-action="newsletter-submit">Subscribe</button></form>' +
      '</div><div class="container"><div class="field-error err" id="fn-err" role="alert"></div><div class="form-success hidden" id="fn-ok" role="status">✅ You\'re subscribed. Check your inbox (not really).</div></div></section>' +
      '<footer class="site" id="site-footer"><div class="container"><div class="cols">' +
      '<div><a class="logo" href="index.html" style="color:#fff">Nord<span>trail</span></a><p class="small" style="margin-top:10px">Outdoor gear built for the long way round. Designed in Oslo, tested everywhere.</p><div class="row social"><a href="https://www.instagram.com/" target="_blank" rel="noopener" data-action="social-click" data-network="instagram">Instagram</a><a href="https://www.youtube.com/" target="_blank" rel="noopener" data-action="social-click" data-network="youtube">YouTube</a><a href="https://www.linkedin.com/" target="_blank" rel="noopener" data-action="social-click" data-network="linkedin">LinkedIn</a></div></div>' +
      '<div><h4>Shop</h4><ul>' + cats + '<li><a href="shop.html?sale=1">Sale</a></li><li><a href="gift-cards.html">Gift cards</a></li></ul></div>' +
      '<div><h4>Help</h4><ul><li><a href="help.html">Help centre</a></li><li><a href="track-order.html">Track an order</a></li><li><a href="shipping-returns.html">Shipping &amp; returns</a></li><li><a href="downloads/size-guide.pdf" download>Size guide (PDF)</a></li><li><a href="forms.html">Contact us</a></li></ul></div>' +
      '<div><h4>Company</h4><ul><li><a href="about.html">About us</a></li><li><a href="journal.html">Journal</a></li><li><a href="stores.html">Store locator</a></li><li><a href="app.html">My Hub</a></li><li><a href="lab.html">Lab Guide</a> · <a href="checker.html">Checker</a> · <a href="bug-lab.html">Bug Lab</a></li></ul></div>' +
      '</div><div class="legal row"><span class="small">© 2026 Nordtrail AS — a fictional store built for analytics practice. Never enter real personal or payment data.</span><span class="row small"><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a><a href="privacy.html#cookies">Cookie policy</a><button class="link-btn small" style="color:#cfd6d2" id="reset-consent" data-action="cookie-preferences-open">Cookie preferences</button></span></div></div></footer>' +
      '<div class="overlay" id="overlay"></div>' +
      '<aside class="drawer" id="mini-cart" aria-label="Mini cart" data-component="mini-cart"><header><b>Your cart</b><button class="icon-btn" id="mini-close" data-action="mini-cart-close">✕</button></header><div class="ship-progress" id="mini-ship"></div><div class="items" id="mini-items"></div><footer><div class="summary-line total"><span>Subtotal</span><span id="mini-sub"></span></div><a class="btn block" href="cart.html" data-action="mini-cart-view-cart" data-track="mini_cart_view_cart">View cart</a><div style="height:8px"></div><a class="btn block accent" href="checkout.html" data-action="mini-cart-checkout" data-track="mini_cart_checkout">Checkout</a></footer></aside>' +
      '<div class="modal" id="quick-view" role="dialog" aria-label="Quick view"><div class="box"><button class="close" data-close-modal="quick-view" aria-label="Close">✕</button><div class="qv-body"></div></div></div>' +
      '<div class="modal" id="cookie-prefs" role="dialog" aria-label="Cookie preferences" data-component="cookie-preferences"><div class="box"><button class="close" data-close-modal="cookie-prefs" aria-label="Close">✕</button>' +
      '<h3>Cookie preferences</h3><p class="small muted">Choose which optional cookies we can use. Strictly necessary cookies (cart, login) are always on.</p>' +
      '<div class="pref-row"><div><b>Strictly necessary</b><div class="small muted">Cart, sign-in, security.</div></div><span class="badge">Always on</span></div>' +
      '<div class="pref-row"><div><b>Analytics</b><div class="small muted">Contentsquare experience analytics (heatmaps, session replay).</div></div><label class="switch"><input type="checkbox" id="pref-analytics"><span></span></label></div>' +
      '<div class="pref-row"><div><b>Marketing</b><div class="small muted">Personalised ads (no ad tags are installed — for practice only).</div></div><label class="switch"><input type="checkbox" id="pref-marketing"><span></span></label></div>' +
      '<div class="row" style="margin-top:16px"><button class="btn" id="pref-save" data-action="cookie-preferences-save">Save preferences</button><button class="btn ghost" id="pref-all" data-action="cookie-accept-all">Accept all</button></div></div></div>' +
      '<div class="toasts" aria-live="polite"></div>';
  }
  NT.renderCartCount = function () {
    var c = NT.$("#cart-count"); if (c) c.textContent = NT.cart.count();
    var w = NT.$("#wish-count"); if (w) w.textContent = NT.wishlist.all().length;
  };
  NT.shipProgress = function () {
    var sub = NT.cart.subtotal(), gap = NT.FREE_SHIP - sub, pct = Math.min(100, sub / NT.FREE_SHIP * 100);
    return '<div class="small">' + (gap > 0 ? "You're <b>" + NT.money(gap) + "</b> away from free shipping" : "🎉 You've unlocked <b>free shipping</b>") + '</div><div class="bar-track"><i style="width:' + pct + '%"></i></div>';
  };
  NT.renderMiniCart = function () {
    var items = NT.cart.items();
    NT.$("#mini-items").innerHTML = items.length ? items.map(function (i) {
      return '<div class="mini-item" data-key="' + NT.esc(i.key) + '" data-sku="' + i.sku + '"><img src="' + i.image + '" alt=""><div style="flex:1"><div><b>' + NT.esc(i.name) + '</b></div><div class="small muted">' + NT.esc(i.color) + ' / ' + NT.esc(i.size) + ' · Qty ' + i.qty + '</div><button class="link-btn small" data-action="mini-cart-remove" data-mini-remove="' + NT.esc(i.key) + '">Remove</button></div><div>' + NT.money(i.price * i.qty) + '</div></div>';
    }).join("") : '<div class="empty-state"><p class="muted">Your cart is empty.</p><a class="btn sm" href="shop.html">Start shopping</a></div>';
    NT.$("#mini-sub").textContent = NT.money(NT.cart.subtotal());
    NT.$("#mini-ship").innerHTML = items.length ? NT.shipProgress() : "";
  };

  /* ---------------- info tooltips: <button class="info-tip" data-tip="…" data-tip-id="…"> ---------------- */
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".info-tip");
    NT.$$(".tip-pop").forEach(function (p) { if (!b || p.previousElementSibling !== b) p.remove(); });
    if (!b) return;
    e.preventDefault();
    var next = b.nextElementSibling;
    if (next && next.classList.contains("tip-pop")) { next.remove(); return; }
    var pop = document.createElement("span"); pop.className = "tip-pop"; pop.setAttribute("role", "tooltip"); pop.textContent = b.getAttribute("data-tip");
    b.insertAdjacentElement("afterend", pop);
    NT.dl("info_tooltip_open", { tooltip_id: b.getAttribute("data-tip-id") || "tip", page_type: NT.pageType });
  });
  NT.tip = function (id, text) { return '<button type="button" class="info-tip" data-action="info-tooltip" data-tip-id="' + id + '" data-tip="' + NT.esc(text) + '" aria-label="More information">i</button>'; };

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
        box.innerHTML = res.length ? res.map(function (p) { return '<a href="product.html?id=' + p.sku + '" data-action="search-suggestion" data-suggest="' + p.sku + '"><img src="' + p.image + '" alt=""><span>' + NT.esc(p.name) + ' <span class="muted small">' + NT.money(p.price) + '</span></span></a>'; }).join("") + '<a href="search.html?q=' + encodeURIComponent(input.value) + '" class="see-all" data-action="search-see-all">See all results for "' + NT.esc(input.value) + '"</a>' : '<a class="muted">No suggestions</a>';
        box.classList.remove("hidden");
      }, 150);
    });
    input.addEventListener("keydown", function (e) {
      var links = NT.$$("a[data-suggest]", box);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); hl = Math.max(0, Math.min(links.length - 1, hl + (e.key === "ArrowDown" ? 1 : -1))); links.forEach(function (l, i) { l.classList.toggle("hl", i === hl); }); }
      if (e.key === "Enter" && hl > -1 && links[hl]) { e.preventDefault(); links[hl].click(); }
      if (e.key === "Escape") box.classList.add("hidden");
    });
    box.addEventListener("mousedown", function (e) { var a = e.target.closest("a[data-suggest]"); if (a) NT.dl("search_suggestion_click", { search_term: NT.redact(input.value), item_id: a.dataset.suggest }); });
    input.addEventListener("blur", function () { setTimeout(function () { box.classList.add("hidden"); }, 200); });
    var focused = false;
    input.addEventListener("focus", function () { if (!focused) { focused = true; NT.dl("search_focus", { location: "header" }); } });
    input.addEventListener("search", function () { if (!input.value) NT.dl("search_clear", { location: "header" }); });
    input.form.addEventListener("submit", function (e) {
      if (!input.value.trim()) { e.preventDefault(); NT.toast("Type something to search", "error"); NT.dl("form_error", { form_id: "site-search-form", field: "q", error_message: "empty_search" }); return; }
      NT.dl("search_submit", { search_term: NT.redact(input.value.trim()), location: "header" });
    });
  }

  /* ---------------- consent ---------------- */
  function consentBanner(force) {
    var state = null; try { state = localStorage.getItem("nt_consent"); } catch (e) {}
    if (state && !force) return;
    var old = NT.$("#consent"); if (old) old.remove();
    var b = document.createElement("div"); b.className = "consent"; b.id = "consent"; b.setAttribute("data-component", "cookie-banner"); b.setAttribute("role", "dialog"); b.setAttribute("aria-label", "Cookie consent");
    b.innerHTML = '<b>We value your privacy</b><p class="small muted">We use cookies for the shop to work, and — with your permission — Contentsquare analytics to see how people use the site. <a href="privacy.html#cookies">Cookie policy</a></p><div class="row"><button class="btn sm" id="consent-accept" data-action="cookie-accept-all">Accept all</button><button class="btn sm ghost" id="consent-decline" data-action="cookie-reject-all">Reject all</button><button class="link-btn small" id="consent-manage" data-action="cookie-preferences-open">Manage preferences</button></div>';
    document.body.appendChild(b);
    NT.dl("consent_banner_view", {});
    NT.$("#consent-accept").onclick = function () { setConsent("granted", true); };
    NT.$("#consent-decline").onclick = function () { setConsent("denied", false); };
    NT.$("#consent-manage").onclick = openPrefs;
  }
  function openPrefs() {
    var c = null; try { c = localStorage.getItem("nt_consent"); } catch (e) {}
    NT.$("#pref-analytics").checked = c === "granted";
    NT.$("#pref-marketing").checked = !!ls("nt_consent_marketing");
    NT.openModal("cookie-prefs", "Cookie preferences");
  }
  function setConsent(v, marketing) {
    var prev = null; try { prev = localStorage.getItem("nt_consent"); localStorage.setItem("nt_consent", v); } catch (e) {}
    ls("nt_consent_marketing", !!marketing);
    NT.cookie("nt_consent_analytics", v === "granted" ? "1" : "0", 180);
    var b = NT.$("#consent"); if (b) b.remove();
    NT.dl("consent_update", { consent_analytics: v, consent_marketing: marketing ? "granted" : "denied", previous: prev || "unknown" });
    if (v === "granted" && window.__csLoadAll) window.__csLoadAll();
    if (v === "denied" && prev === "granted") NT.toast("Analytics consent withdrawn");
  }
  NT.setConsent = setConsent;

  /* ---------------- accessibility: tie every visible <label> in a .field to its control ---------------- */
  function linkLabels(root) {
    var n = 0;
    NT.$$(".field > label:not([for])", root).forEach(function (lab) {
      var c = lab.parentElement.querySelector("input:not([type=checkbox]):not([type=radio]), select, textarea");
      if (!c || c.closest("label")) return;
      if (!c.id) c.id = "fld-" + (c.name || "x") + "-" + (++n) + "-" + Math.random().toString(36).slice(2, 6);
      lab.setAttribute("for", c.id);
    });
  }
  NT.linkLabels = linkLabels;

  /* ---------------- auto-tracking (dataLayer mode only) ---------------- */
  function autoTracking() {
    document.addEventListener("click", function (e) {
      // ONE event per click: elements with data-action are reported by element_click (which then carries click_name);
      // ui_click is only for data-track elements that have no data-action
      var t = e.target.closest("[data-track]");
      if (t && !e.target.closest("[data-action]")) NT.dl("ui_click", { click_name: t.getAttribute("data-track"), click_text: (t.innerText || "").trim().slice(0, 60) });
      var a = e.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (/\.(pdf|csv|zip|docx?|xlsx?)$/i.test(href)) NT.dl("file_download", { file_name: href.split("/").pop(), file_extension: href.split(".").pop(), link_url: a.href });
      else if (a.hostname && a.hostname !== location.hostname) NT.dl("outbound_click", { link_url: a.href, link_domain: a.hostname });
    }, true);
    // ---- navigation ----
    document.addEventListener("click", function (e) {
      if (e.target.closest("#cs-inspector")) return;
      var a = e.target.closest("a");
      if (a) {
        var text = (a.innerText || a.getAttribute("aria-label") || "").trim().slice(0, 60);
        if (a.closest(".mega")) NT.dl("nav_click", { nav_item: text, nav_location: "mega_menu", link_url: a.href });
        else if (a.closest("nav.main")) NT.dl("nav_click", { nav_item: text, nav_location: "header", link_url: a.href });
        else if (a.closest("#mobile-menu")) NT.dl("nav_click", { nav_item: text, nav_location: "mobile_menu", link_url: a.href });
        else if (a.closest('nav[aria-label="Breadcrumb"]')) NT.dl("breadcrumb_click", { link_text: text, link_url: a.href });
        else if (a.matches("[data-network]")) NT.dl("social_click", { network: a.getAttribute("data-network") });
        else if (a.closest("footer.site")) NT.dl("footer_link_click", { link_text: text, link_url: a.href });
        if (a.classList.contains("logo")) NT.dl("logo_click", { location: a.closest("#mobile-menu") ? "mobile_menu" : "header" });
      }
      // ---- catch-all: every element that carries data-action ----
      var el = e.target.closest("[data-action]");
      if (el) {
        var comp = el.closest("[data-component]");
        NT.dl("element_click", { element_action: el.getAttribute("data-action"), click_name: (el.closest("[data-track]") || el.querySelector("[data-track]") || el).getAttribute("data-track") || undefined, element_text: (el.innerText || el.value || el.getAttribute("aria-label") || "").trim().slice(0, 60), element_id: el.id || undefined, component: comp ? comp.getAttribute("data-component") : undefined, page_type: NT.pageType });
      }
    });
    // ---- mega menu opened by hover / keyboard focus ----
    NT.$$("nav.main .nav-item").forEach(function (item) {
      var mega = item.querySelector(".mega"); if (!mega) return; var t;
      function opened(how) { clearTimeout(t); t = setTimeout(function () { if (getComputedStyle(mega).display !== "none") NT.dl("mega_menu_open", { menu: item.querySelector("a.top").textContent.replace("▾", "").trim(), open_method: how }); }, 250); }
      item.addEventListener("mouseenter", function () { opened("hover"); });
      item.addEventListener("focusin", function (e) { if (e.target.matches("a.top")) opened("keyboard"); });
      item.addEventListener("mouseleave", function () { clearTimeout(t); });
    });
    // ---- selects, radios, checkboxes inside forms (never free-text values) ----
    document.addEventListener("change", function (e) {
      var f = e.target, form = f.form || f.closest("form");
      if (!form || !f.name || f.closest("#cs-inspector")) return;
      if (!(f.tagName === "SELECT" || f.type === "radio" || f.type === "checkbox")) return;
      NT.dl("form_field_change", { form_id: form.id || form.getAttribute("name") || "form", field: f.name, field_type: f.tagName === "SELECT" ? "select" : f.type, value: f.type === "checkbox" ? f.checked : String(f.value).slice(0, 60) });
    });
    // ---- copy, back to top ----
    document.addEventListener("copy", function () { var s = String(window.getSelection() || ""); if (s) NT.dl("text_copy", { length: s.length, page_type: NT.pageType }); });
    var btt = document.createElement("button"); btt.id = "back-to-top"; btt.className = "back-to-top hidden"; btt.setAttribute("aria-label", "Back to top"); btt.setAttribute("data-action", "back-to-top"); btt.textContent = "↑";
    document.body.appendChild(btt);
    btt.onclick = function () { window.scrollTo({ top: 0, behavior: "smooth" }); NT.dl("back_to_top_click", { scroll_y: Math.round(window.scrollY) }); };
    window.addEventListener("scroll", function () { btt.classList.toggle("hidden", window.scrollY < 1200); }, { passive: true });
    var marks = [25, 50, 75, 90], sent = {};
    window.addEventListener("scroll", function () {
      var h = document.documentElement, pct = (h.scrollTop + innerHeight) / h.scrollHeight * 100;
      marks.forEach(function (m) { if (pct >= m && !sent[m]) { sent[m] = 1; NT.dl("scroll_depth", { percent_scrolled: m }); } });
    }, { passive: true });
    window.addEventListener("error", function (e) { if (e.message) NT.dl("js_error", { error_message: String(e.message).slice(0, 200), error_source: (e.filename || "").split("/").pop(), error_line: e.lineno }); });
    window.addEventListener("unhandledrejection", function (e) { NT.dl("js_error", { error_message: "Unhandled rejection: " + String(e.reason && e.reason.message || e.reason).slice(0, 180) }); });
  }

  function bindNewsletter() {
    var f = NT.$("#footer-newsletter"); if (!f) return;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = f.email.value.trim(), err = NT.$("#fn-err"), ok = NT.$("#fn-ok");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { err.textContent = "Please enter a valid email address."; ok.classList.add("hidden"); NT.dl("form_error", { form_id: "footer-newsletter", field: "email", error_message: "invalid_email" }); return; }
      err.textContent = ""; f.reset(); ok.classList.remove("hidden");
      NT.dl("newsletter_signup", { location: "footer" });
    });
  }

  function rotateAnnouncements() {
    var msgs = ["Free shipping on orders over $150", "Use code <b>TRAIL10</b> for 10% off your first order", "60-day free returns — no questions asked"], i = 0, el = NT.$("#announce");
    setInterval(function () { i = (i + 1) % msgs.length; el.innerHTML = msgs[i]; el.setAttribute("data-index", i); }, 6000);
  }

  /* =====================================================================
     INSPECTOR — every dataLayer push and every _uxa command, live.
     ===================================================================== */
  var Insp = { key: "nt_inspector_log", filter: "all" };
  Insp.load = function () { try { return JSON.parse(sessionStorage.getItem(Insp.key)) || []; } catch (e) { return []; } };
  Insp.save = function (l) { try { sessionStorage.setItem(Insp.key, JSON.stringify(l.slice(-250))); } catch (e) {} };
  Insp.add = function (kind, payload) {
    var l = Insp.load();
    var entry = { k: kind, t: new Date().toLocaleTimeString(), p: payload, pg: location.pathname.split("/").pop() || "index.html" };
    l.push(entry); Insp.save(l); Insp.renderOne(entry);
    if (kind === "uxa") NT.checkLog("uxa", payload);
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
    w.innerHTML = '<div class="panel"><div class="ph"><b style="color:#7df0b5">Inspector</b><span class="mode-pill">' + (NT.dlEnabled ? "dataLayer mode" : "HARD mode") + '</span>' +
      '<button data-f="all" class="on">All</button><button data-f="dl">dataLayer</button><button data-f="uxa">_uxa</button><button data-f="sys">info</button>' +
      '<button data-act="status">Status</button><button data-act="clear">Clear</button></div><div class="log"></div></div>' +
      '<button class="pill" title="Analytics inspector for practice">⚡ Inspector</button>';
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
      mode: NT.dlEnabled ? "dataLayer" : "hard (no site dataLayer events)",
      loader: window.__csLoaderStatus, tag_id_set: !!cfg.TAG_ID, gtm_id: cfg.GTM_ID || null,
      tag_present: !!(window._uxa && !Array.isArray(window._uxa)) || typeof window.CS_CONF !== "undefined",
      gtm_present: !!(window.google_tag_manager),
      solutions: (function () { try { return localStorage.getItem("cs_solutions") || (cfg.SOLUTIONS_DEFAULT ? "on(default)" : "off(default)"); } catch (e) { return "?"; } })(),
      consent: NT.context().consent, ab_variant: NT.abVariant
    };
  };
  (function hookDL() {
    var dl = window.dataLayer, orig = dl.push;
    dl.push = function () {
      for (var i = 0; i < arguments.length; i++) {
        var a = arguments[i];
        if (a && a.event && (NT.dlEnabled ? a.event.indexOf("gtm.") !== 0 : true)) Insp.add("dl", a);
      }
      return orig.apply(dl, arguments);
    };
  })();
  function hookUXA() {
    var u = window._uxa; if (!u) return;
    if (Array.isArray(u) && !u.__ntLoggedQueue) { for (var i = 0; i < u.length; i++) Insp.add("uxa", u[i]); u.__ntLoggedQueue = true; }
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
    var u = NT.user.get();
    document.body.setAttribute("data-login-status", u ? "logged_in" : "guest");
    if (u && !NT.cookie("nt_login")) NT.user.login(u); // keep cookies in sync
    document.body.insertAdjacentHTML("afterbegin", header());
    document.documentElement.classList.add("nt-has-header");
    linkLabels(document); // releases the space reserved in CSS, in the same frame: no layout shift
    document.body.insertAdjacentHTML("beforeend", footer());
    NT.renderCartCount();
    NT.$("#cart-btn").onclick = NT.openMiniCart;
    NT.$("#mini-close").onclick = function () { NT.closeMiniCart("close_button"); };
    NT.$("#mini-items").addEventListener("click", function (e) { var b = e.target.closest("[data-mini-remove]"); if (b) { NT.cart.remove(b.getAttribute("data-mini-remove")); NT.renderMiniCart(); } });
    var mm = NT.$("#mobile-menu");
    NT.$("#menu-btn").onclick = function () { mm.classList.add("show"); NT.$("#overlay").classList.add("show"); NT.dl("mobile_menu_open", {}); };
    NT.$("#menu-close").onclick = function () { NT.closeMobileMenu("close_button"); };
    NT.$("#overlay").onclick = function () { NT.closeMiniCart("overlay"); NT.closeMobileMenu("overlay"); NT.$$(".modal.show").forEach(function (m) { NT.closeModal(m.id, "overlay"); }); NT.$("#overlay").classList.remove("show"); };
    document.addEventListener("click", function (e) { var c = e.target.closest("[data-close-modal]"); if (c) NT.closeModal(c.getAttribute("data-close-modal"), c.classList.contains("close") ? "close_button" : "cancel_button"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { NT.$$(".modal.show").forEach(function (m) { NT.closeModal(m.id, "escape"); }); NT.closeMiniCart("escape"); NT.closeMobileMenu("escape"); } });
    NT.$("#reset-consent").onclick = openPrefs;
    NT.$("#pref-save").onclick = function () { NT.closeModal("cookie-prefs"); setConsent(NT.$("#pref-analytics").checked ? "granted" : "denied", NT.$("#pref-marketing").checked); NT.toast("Preferences saved"); };
    NT.$("#pref-all").onclick = function () { NT.closeModal("cookie-prefs"); setConsent("granted", true); NT.toast("All cookies accepted"); };
    bindSearch(); bindNewsletter(); rotateAnnouncements(); autoTracking(); Insp.mount(); hookUXA();
    Insp.add("sys", "page loaded: " + document.title + (NT.dlEnabled ? "" : " (HARD mode — site pushes no dataLayer events)"));
    NT.dl("page_view", NT.context());
    consentBanner(false);
    if (typeof window.pageInit === "function") window.pageInit();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
