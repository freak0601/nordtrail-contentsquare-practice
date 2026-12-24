/* =====================================================================
   CONTENTSQUARE LOADER — the ONLY file you must edit to go live.
   Loaded in <head> of every page, before anything else.
   ===================================================================== */
window.CS_PRACTICE = {
  // 1) Paste your tag ID from Contentsquare (Console > Tracking setup).
  //    The tag URL looks like //t.contentsquare.net/uxa/XXXXXXXXXXXXX.js — paste only the XXXX part.
  TAG_ID: "",

  // 2) OPTIONAL: deploy through GTM instead (practise the Contentsquare GTM templates).
  //    If you set this, leave TAG_ID empty so the tag isn't loaded twice.
  GTM_ID: "",                        // empty on purpose: nothing loads until a visitor adds THEIR OWN IDs (Lab > Start here)

  // 3) Consent gating. true = nothing loads until the visitor clicks "Accept" on the banner.
  REQUIRE_CONSENT: true,

  // 4) Reference implementation (assets/js/cs-solutions.js). Leave OFF while you practise,
  //    switch it on from the Lab page to compare your work with a known-good version.
  //    Lab page toggle writes localStorage "cs_solutions" = "on" | "off".
  SOLUTIONS_DEFAULT: false
};

/* ---------------------------------------------------------------------
   BRING YOUR OWN IDs — anyone can test THEIR OWN container / tag without
   editing this file:
     • Lab page > "Your setup" card (saved in this browser), or
     • URL:  any-page.html?gtm_id=GTM-XXXXXXX   ?cs_tag_id=abc123def456
             use  ?gtm_id=none  to switch the default container off,
             use  ?gtm_id=reset  /  ?cs_tag_id=reset  to go back to the defaults.
   An override REPLACES the default ID, so two containers never fire together.
   --------------------------------------------------------------------- */
(function () {
  var cfg = window.CS_PRACTICE, q = {};
  cfg.DEFAULT_GTM_ID = cfg.GTM_ID; cfg.DEFAULT_TAG_ID = cfg.TAG_ID;
  cfg.GTM_SOURCE = cfg.GTM_ID ? "site default" : "none"; cfg.TAG_SOURCE = cfg.TAG_ID ? "site default" : "none";
  try { location.search.replace(/^\?/, "").split("&").forEach(function (kv) { var i = kv.indexOf("="); if (i > 0) q[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); }); } catch (e) {}
  var VALID = { gtm: /^GTM-[A-Z0-9]{4,12}$/, cs: /^[a-z0-9]{8,20}$/ };
  function apply(param, key, kind, field, srcField) {
    var v = q[param];
    try {
      if (v !== undefined) {
        v = String(v).trim(); if (kind === "gtm") v = v.toUpperCase(); else v = v.toLowerCase();
        if (v === "reset" || v === "RESET") localStorage.removeItem(key);
        else if (v === "none" || v === "NONE" || VALID[kind].test(v)) localStorage.setItem(key, v.toLowerCase() === "none" ? "none" : v);
        else console.warn("[loader] ignored invalid " + param + ":", v);
      }
      var saved = localStorage.getItem(key);
      if (saved) { cfg[field] = saved === "none" ? "" : saved; cfg[srcField] = saved === "none" ? "switched off" : (v !== undefined ? "URL parameter" : "your saved setting"); }
    } catch (e) {}
  }
  apply("gtm_id", "nt_override_gtm", "gtm", "GTM_ID", "GTM_SOURCE");
  apply("cs_tag_id", "nt_override_cs", "cs", "TAG_ID", "TAG_SOURCE");
  cfg.IS_OWN_SETUP = /URL|saved/.test(cfg.GTM_SOURCE + cfg.TAG_SOURCE);
  cfg.VALID = VALID;
})();

(function () {
  var cfg = window.CS_PRACTICE;
  window._uxa = window._uxa || [];
  window.dataLayer = window.dataLayer || [];

  function consentState() {
    try { return localStorage.getItem("nt_consent"); } catch (e) { return null; } // "granted" | "denied" | null
  }
  function solutionsOn() {
    try {
      var v = localStorage.getItem("cs_solutions");
      return v ? v === "on" : cfg.SOLUTIONS_DEFAULT;
    } catch (e) { return cfg.SOLUTIONS_DEFAULT; }
  }
  function addScript(src, cb, errCb) {
    var s = document.createElement("script");
    s.async = false; s.src = src;
    if (cb) s.onload = cb;
    s.onerror = function(){ console.warn("[loader] failed to load", src); if (errCb) errCb(); };
    document.head.appendChild(s);
  }
  function basePath() { // works from any page depth
    var me = document.currentScript && document.currentScript.src;
    return me ? me.replace(/cs-loader\.js.*$/, "") : "assets/js/";
  }
  var BASE = basePath();
  var loaded = false;

  function loadAll() {
    if (loaded) return; loaded = true;
    window.__csLoaderStatus = "loading";

    // --- Reference implementation runs BEFORE the tag so pre-load commands
    //     (setPIISelectors, custom vars, excludeURLforReplay...) are queued in time.
    // (The answer key listens to the site's dataLayer, so it is skipped in HARD mode.)
    var hard = false; try { hard = localStorage.getItem("nt_dl_mode") === "off"; } catch (e) {}
    if (solutionsOn() && !hard) addScript(BASE + "cs-solutions.js");

    // --- EXERCISE 1: this is the standard "main tag" pattern. Read it, then
    //     compare with the Custom HTML snippet in the Contentsquare docs.
    if (cfg.TAG_ID) {
      if (typeof window.CS_CONF === "undefined") {
        addScript("https://t.contentsquare.net/uxa/" + cfg.TAG_ID + ".js", function(){ window.__csLoaderStatus = "tag-loaded"; }, function () { window.__csLoaderStatus = "tag-failed"; });
      }
    }

    // --- Optional GTM container
    if (cfg.GTM_ID) {
      window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
      // __gtmStatus: loading → loaded | not-found (script came back but no such published container) | failed (404, typo, ad blocker, offline)
      window.__gtmStatus = "loading";
      addScript("https://www.googletagmanager.com/gtm.js?id=" + cfg.GTM_ID, function () {
        window.__gtmStatus = (window.google_tag_manager && window.google_tag_manager[cfg.GTM_ID]) ? "loaded" : "not-found";
      }, function () { window.__gtmStatus = "failed"; });
    }
    if (!cfg.TAG_ID && !cfg.GTM_ID) window.__csLoaderStatus = "no-tag-id";
  }

  window.__csLoadAll = loadAll; // core.js calls this when consent is granted

  if (!cfg.REQUIRE_CONSENT || consentState() === "granted") loadAll();
  else window.__csLoaderStatus = consentState() === "denied" ? "blocked-by-consent" : "waiting-for-consent";
})();
