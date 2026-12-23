/* =====================================================================
   CS-SOLUTIONS.JS — reference implementation ("answer key").
   OFF by default. Turn it on from lab.html once you've tried each exercise
   yourself, then compare its _uxa commands with yours in the Inspector.

   Design: the site pushes GA4-style events to window.dataLayer. This file
   listens to that dataLayer and translates events into Contentsquare tag
   commands — the same pattern you'd build in GTM with custom-event triggers.

   Syntax follows docs.contentsquare.com/en/web/command-reference (checked Dec 2026).
   Some features need paid modules (Error Analysis, Revenue/Merchandising,
   Product Analytics). Commands for modules you don't have are ignored by the tag.
   ===================================================================== */
(function () {
  if (window.__csSolutionsLoaded) return;
  window.__csSolutionsLoaded = true;

  var MERCHANT = "Nordtrail";
  var ENABLE_PRODUCT_ANALYTICS = false; // set true only if your project has Product Analytics (trackEvent/identify)

  window._uxa = window._uxa || [];
  function cs() { window._uxa.push(Array.prototype.slice.call(arguments)); }
  function ls(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function clip(s, n) { return String(s == null ? "" : s).slice(0, n || 30); }

  var pageType = document.documentElement.getAttribute("data-page-type") || "other";

  /* ---------- EX 8 · PRIVACY — must run BEFORE the tag loads ---------- */
  // Mask every element we flagged as personal data (class="pii" / "sensitive").
  // Alternative without JS: add the data-cs-mask attribute to those elements.
  cs("setPIISelectors", { PIISelectors: [".pii, .sensitive"] });
  // Keep the account area out of Session Replay entirely.
  cs("excludeURLforReplay", "/account\\.html");
  // Strip the email that leaks into an API URL on the Bug Lab page.
  cs("networkRequest:maskUrls", ["api/users/:user_email/orders"]);

  /* ---------- EX 2 · Natural pageview path for hash-based steps ---------- */
  // checkout.html#payment  ->  /checkout.html?__payment  (the docs' recommended hash pattern)
  if (location.hash) cs("setPath", location.pathname + location.hash.replace("#", "?__"), { lifespan: "onNextPageviewOnly" });
  // The confirmation URL carries the order ID (?order=NT...): one URL per order. Strip it so all orders map to one page.
  if (pageType === "confirmation") cs("setPath", location.pathname, { lifespan: "onNextPageviewOnly" });

  /* ---------- EX 3 · Custom variables (set before the tag = on the first pageview) ---------- */
  var user = ls("nt_user");
  cs("setCustomVariable", 1, "page_type", pageType, "page");
  cs("setCustomVariable", 2, "login_status", user ? "logged_in" : "guest", "visit");
  if (user) cs("setCustomVariable", 3, "user_tier", user.tier, "visit");
  cs("setCustomVariable", 4, "ab_hero_variant", ls("nt_ab_hero") || "unassigned", "visit");
  var cart = ls("nt_cart") || [];
  var items = cart.reduce(function (a, i) { return a + i.qty; }, 0);
  cs("setCustomVariable", 5, "cart_state", items === 0 ? "empty" : items < 3 ? "1-2 items" : "3+ items", "page");

  /* EX 4 · Dynamic variables are sent from events below (experiment_impression, search, payment). */

  /* ---------- dataLayer -> Contentsquare mapping ---------- */
  var firstVirtualView = true;
  var importantModals = { "popin": 1, "quick-view": 1, "nps": 1, "chat-modal": 1, "size-guide": 1 };

  function sentTx() { return ls("cs_sent_tx") || []; }
  function markTx(id) { var l = sentTx(); l.push(id); try { localStorage.setItem("cs_sent_tx", JSON.stringify(l.slice(-50))); } catch (e) {} }

  var handlers = {
    /* EX 2 · SPA + multi-step: artificial pageviews */
    virtual_page_view: function (e) {
      if (firstVirtualView) { firstVirtualView = false; return; } // the natural pageview already covers the first view
      var path = pageType === "checkout"
        ? location.pathname + location.hash.replace("#", "?__")
        : e.virtual_path;
      cs("setCustomVariable", 1, "page_type", pageType, "page");
      cs("trackPageview", path);
    },
    /* EX 2 · modals that matter get their own artificial pageview, and we "return" on close */
    modal_open: function (e) {
      if (!importantModals[e.modal_id]) return cs("trackPageEvent", "Modal open - " + e.modal_id);
      cs("trackPageview", location.pathname + location.search + (location.search ? "&" : "?") + "cs-popin-" + e.modal_id);
    },
    modal_close: function (e) {
      if (importantModals[e.modal_id]) cs("trackPageview", location.pathname + location.search);
    },

    /* v3 · drawers, size guide, checkout helpers */
    mini_cart_open: function () { cs("trackPageview", location.pathname + location.search + (location.search ? "&" : "?") + "cs-popin-mini-cart"); },
    mini_cart_close: function (e) { cs("trackPageview", location.pathname + location.search); cs("trackPageEvent", "Mini cart close - " + e.close_method); },
    size_guide_tab: function (e) { cs("trackPageEvent", "Size guide tab - " + e.tab); },
    size_recommendation: function (e) { cs("trackDynamicVariable", { key: "size_recommended", value: e.result === "in_range" ? e.recommended_size : e.result }); },
    size_recommendation_apply: function () { cs("trackPageEvent", "Size guide - size applied"); },
    address_autofill: function (e) { cs("trackDynamicVariable", { key: "zip_autofill", value: e.result }); },
    gift_option_select: function (e) { if (e.option === "gift_wrap" && e.value) cs("trackDynamicVariable", { key: "gift_wrap", value: "yes" }); },
    info_tooltip_open: function (e) { cs("trackPageEvent", "Tooltip - " + e.tooltip_id); },
    form_field_change: function (e) {
      if (e.form_id === "co-form" && e.field === "heard" && e.value) cs("setCustomVariable", 6, "heard_about_us", clip(String(e.value), 50), "visit");
      if (e.form_id === "co-form" && e.field === "slot") cs("trackDynamicVariable", { key: "delivery_slot", value: e.value });
    },

    /* EX 5 · Page events (keep names low-cardinality!) */
    tab_change: function (e) { cs("trackPageEvent", "PDP tab - " + e.tab_name); },
    filter_apply: function (e) { cs("trackPageEvent", "PLP filter - " + e.filter_type); },
    sort_change: function (e) { cs("trackPageEvent", "PLP sort - " + e.sort_by); },
    plp_no_results: function () { cs("trackPageEvent", "PLP no results"); },
    form_start: function (e) { cs("trackPageEvent", "Form start - " + e.form_id); },
    generate_lead: function (e) { cs("trackPageEvent", "Lead - " + e.form_id); },
    newsletter_signup: function (e) { cs("trackPageEvent", "Newsletter signup - " + e.location); },
    sign_up: function () { cs("trackPageEvent", "Sign up"); },
    video_play: function () { cs("trackPageEvent", "Video play"); },
    video_complete: function () { cs("trackPageEvent", "Video complete"); },
    file_download: function (e) { cs("trackPageEvent", "Download - " + e.file_extension); },
    outbound_click: function () { cs("trackPageEvent", "Outbound click"); },
    share: function (e) { cs("trackPageEvent", "Share - " + e.method); },
    promo_code_apply: function (e) { cs("trackPageEvent", "Promo code - " + e.result); },
    select_promotion: function (e) { cs("trackPageEvent", "Promo click - " + (e.ecommerce && e.ecommerce.promotion_id)); },
    review_submit: function () { cs("trackPageEvent", "Review submitted"); },
    survey_submit: function (e) { cs("trackPageEvent", "Survey submit - " + e.survey_id); },
    survey_step_view: function (e) { cs("trackPageEvent", "Survey step " + e.step); }, // no URL change -> page events, not pageviews
    page_not_found: function () { cs("trackPageEvent", "404"); },
    begin_checkout: function () { cs("trackPageEvent", "Begin checkout"); },

    /* EX 4 · Dynamic variables from interactions */
    search: function (e) {
      cs("trackDynamicVariable", { key: "search_term", value: clip(e.search_term, 255) });
      cs("trackDynamicVariable", { key: "search_results", value: e.search_results });
      if (!e.search_results) cs("trackPageEvent", "Search - zero results");
    },
    experiment_impression: function (e) { cs("trackDynamicVariable", { key: "AB_" + e.experiment_id, value: e.variant }); },
    payment_method_select: function (e) { cs("trackDynamicVariable", { key: "payment_method", value: e.payment_type }); },

    /* EX 6 · Ecommerce */
    add_to_cart: function (e) {
      (e.ecommerce && e.ecommerce.items || []).forEach(function (it) { cs("ec:cart:add", { merchant: MERCHANT, sku: it.item_id }); });
      cs("trackPageEvent", "Add to cart");
    },
    purchase: function (e) {
      var ec = e.ecommerce || {};
      if (!ec.transaction_id) return;
      if (sentTx().indexOf(ec.transaction_id) > -1) { console.info("[cs-solutions] transaction " + ec.transaction_id + " already sent — skipped (reload protection)"); return; }
      // Revenue in Contentsquare = what the customer paid: value (items - discount) + tax + shipping
      var paid = Number(ec.value || 0) + Number(ec.tax || 0) + Number(ec.shipping || 0);
      cs("ec:transaction:create", { id: String(ec.transaction_id).slice(0, 40), revenue: paid.toFixed(2), currency: ec.currency || "USD" });
      (ec.items || []).forEach(function (it) {
        // price must be a float (command reference), not a string
        cs("ec:transaction:items:add", { id: String(ec.transaction_id), name: it.item_name, price: Math.round(Number(it.price) * 100) / 100, quantity: it.quantity, sku: it.item_id, category: it.item_category, merchant: MERCHANT });
      });
      cs("ec:transaction:send");
      markTx(ec.transaction_id);
    },

    /* EX 7 · Custom errors (browser errors & API errors are collected natively by Error Analysis) */
    form_error: function (e) {
      cs("trackError", "Form error: " + clip(e.error_message, 200), { type: "form_validation", form: clip(e.form_id), field: clip(e.field), page: clip(pageType) });
    },
    ui_error: function (e) {
      cs("trackError", clip(e.error_message, 300), { type: clip(e.error_type), component: clip(e.component), page: clip(pageType) });
    },
    payment_failed: function (e) { cs("trackPageEvent", "Payment failed - " + e.reason); },

    /* EX 3 & 8 · Identity and login state */
    login: function (e) {
      cs("setCustomVariable", 2, "login_status", "logged_in", "visit");
      cs("setCustomVariable", 3, "user_tier", e.user_tier, "visit");
      cs("trackPageEvent", "@user-identifier@" + e.user_id); // internal ID, never an email
      cs("trackPageEvent", "Login - " + e.method);
    },
    login_failed: function (e) { cs("trackPageEvent", "Login failed - " + e.method); },
    logout: function () { cs("setCustomVariable", 2, "login_status", "guest", "visit"); cs("setCustomVariable", 3, "user_tier", "", "visit"); },
    membership_upgrade: function (e) { cs("setCustomVariable", 3, "user_tier", e.new_tier, "visit"); cs("trackPageEvent", "Membership upgrade"); },

    /* EX 8 · Consent withdrawal */
    consent_update: function (e) { if (e.consent_analytics === "denied") cs("optout"); }
  };

  /* EX 12 · Product Analytics (paid module) — event-based tracking with properties */
  function productAnalytics(e) {
    if (!ENABLE_PRODUCT_ANALYTICS || !e.event || e.event === "page_view") return;
    if (e.event === "login") cs("identify", e.user_id);
    if (e.event === "logout") cs("resetIdentity");
    var props = {};
    Object.keys(e).forEach(function (k) { var v = e[k]; if (k !== "event" && (typeof v === "string" || typeof v === "number" || typeof v === "boolean")) props[k] = v; });
    cs("trackEvent", { name: e.event, properties: props });
  }

  function handle(obj) {
    if (!obj || !obj.event) return;
    try {
      if (handlers[obj.event]) handlers[obj.event](obj);
      productAnalytics(obj);
    } catch (err) { console.warn("[cs-solutions] handler failed for", obj.event, err); }
  }

  // Process anything already in the dataLayer, then listen for new pushes.
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.forEach(handle);
  var orig = window.dataLayer.push;
  window.dataLayer.push = function () {
    var r = orig.apply(window.dataLayer, arguments);
    for (var i = 0; i < arguments.length; i++) handle(arguments[i]);
    return r;
  };
})();
