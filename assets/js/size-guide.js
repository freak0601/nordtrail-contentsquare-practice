/* Nordtrail size guide + size comparison + "find my size" — used on product.html
   Events: size_guide_open, size_guide_tab, size_unit_toggle, size_compare, size_recommendation,
           size_recommendation_apply, size_guide_download (+ modal_open / modal_close from core) */
(function () {
  var APPAREL = {
    type: "apparel", measure: "Chest", how: "Measure around the fullest part of your chest, under the arms, tape level.",
    cols: ["Chest", "Waist"], intl: ["EU", "UK", "US"],
    rows: {
      XS: { Chest: [82, 88], Waist: [68, 74], EU: "44", UK: "34", US: "XS" },
      S: { Chest: [88, 96], Waist: [74, 82], EU: "46", UK: "36", US: "S" },
      M: { Chest: [96, 104], Waist: [82, 90], EU: "48–50", UK: "38–40", US: "M" },
      L: { Chest: [104, 112], Waist: [90, 98], EU: "52", UK: "42", US: "L" },
      XL: { Chest: [112, 120], Waist: [98, 106], EU: "54–56", UK: "44", US: "XL" }
    }
  };
  var GUIDES = {
    jackets: APPAREL,
    "NT-BP-004": { type: "vest", measure: "Chest", how: "Measure around your chest just under the arms.", cols: ["Chest"], intl: ["Fits apparel"], rows: {
      S: { Chest: [80, 92], "Fits apparel": "XS–S" }, M: { Chest: [92, 104], "Fits apparel": "S–M" }, L: { Chest: [104, 116], "Fits apparel": "L–XL" } } },
    "NT-BP-002": { type: "backpack", measure: "Torso", how: "Measure from the bony bump at the base of your neck (C7) down to the top of your hip bones.", cols: ["Torso", "Hip belt"], intl: ["Volume"], rows: {
      "S/M": { Torso: [40, 46], "Hip belt": [66, 102], Volume: "62 L" }, "L/XL": { Torso: [46, 53], "Hip belt": [76, 117], Volume: "65 L" } } },
    "NT-AC-002": { type: "socks", measure: "Foot length", how: "Stand on paper, mark heel and longest toe, measure the distance.", cols: ["Foot length"], intl: ["EU shoe", "UK shoe", "US men"], rows: {
      S: { "Foot length": [22.5, 25], "EU shoe": "36–39", "UK shoe": "3.5–6", "US men": "4.5–7" },
      M: { "Foot length": [25, 27.5], "EU shoe": "40–43", "UK shoe": "6.5–9", "US men": "7.5–10" },
      L: { "Foot length": [27.5, 30], "EU shoe": "44–47", "UK shoe": "9.5–12", "US men": "10.5–13" } } },
    footwear: { type: "footwear", measure: "Foot length", how: "Measure in the evening, standing, wearing your hiking socks. Add 0.5 cm if you are between sizes.", cols: ["Foot length"], intl: ["UK", "US men", "US women"], rows: {} }
  };
  var FW = [["38", 24.0, "5", "6", "7.5"], ["39", 24.7, "6", "7", "8.5"], ["40", 25.3, "6.5", "7.5", "9"], ["41", 26.0, "7.5", "8.5", "10"],
            ["42", 26.7, "8", "9", "10.5"], ["43", 27.3, "9", "10", "11.5"], ["44", 28.0, "9.5", "10.5", "12"], ["45", 28.7, "10.5", "11.5", "13"]];
  FW.forEach(function (r) { GUIDES.footwear.rows[r[0]] = { "Foot length": [r[1] - 0.35, r[1] + 0.3], UK: r[2], "US men": r[3], "US women": r[4] }; });

  function guideFor(p) {
    var g = GUIDES[p.sku] || GUIDES[p.category];
    if (!g || p.sizes.length < 2) return null;
    return g;
  }

  NT.sizeGuide = function (p, onApply) {
    var g = guideFor(p), btn = NT.$("#size-guide-btn"), box = NT.$("#size-guide .box");
    if (!g) { if (btn) btn.classList.add("hidden"); return; }
    var unit = "cm", tab = "chart";
    var sizes = p.sizes.filter(function (s) { return g.rows[s]; });
    var conv = function (v) { return unit === "cm" ? (Math.round(v * 10) / 10) : (Math.round(v / 2.54 * 10) / 10); };
    var rng = function (a) { return conv(a[0]) + "–" + conv(a[1]); };

    box.innerHTML = '<button class="close" data-close-modal="size-guide" aria-label="Close">✕</button>' +
      '<h3>Size guide · ' + NT.esc(p.name) + '</h3>' +
      '<div class="size-tabs" role="tablist">' +
      ['chart:Size chart', 'compare:Compare sizes', 'fit:Find my size'].map(function (t) { var k = t.split(":"); return '<button class="chip" role="tab" data-sg-tab="' + k[0] + '" data-action="size-guide-tab">' + k[1] + '</button>'; }).join("") +
      '<span style="flex:1"></span><span class="chips" id="sg-units"><button class="chip" data-unit="cm" data-action="size-unit-toggle">cm</button><button class="chip" data-unit="in" data-action="size-unit-toggle">in</button></span></div>' +
      '<div id="sg-body"></div>' +
      '<p class="small muted" style="margin-top:12px">How to measure: ' + g.how + '</p>' +
      '<p class="small"><a href="downloads/size-guide.pdf" download id="sg-download">Download full guide (PDF)</a></p>';
    box.style.maxWidth = "620px";

    function render() {
      NT.$$("[data-sg-tab]", box).forEach(function (b) { b.classList.toggle("on", b.dataset.sgTab === tab); b.setAttribute("aria-selected", b.dataset.sgTab === tab); });
      NT.$$("[data-unit]", box).forEach(function (b) { b.classList.toggle("on", b.dataset.unit === unit); });
      var body = NT.$("#sg-body"), h = "";
      if (tab === "chart") {
        h = '<table class="t" id="sg-chart"><tr><th>Size</th>' + g.cols.map(function (c) { return "<th>" + c + " (" + unit + ")</th>"; }).join("") + g.intl.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr>" +
          sizes.map(function (s) { var r = g.rows[s]; return '<tr' + (p.oos.indexOf(s) > -1 ? ' class="muted"' : "") + '><td><b>' + s + '</b>' + (p.oos.indexOf(s) > -1 ? " <span class='small'>(sold out)</span>" : "") + '</td>' + g.cols.map(function (c) { return "<td>" + rng(r[c]) + "</td>"; }).join("") + g.intl.map(function (c) { return "<td>" + r[c] + "</td>"; }).join("") + "</tr>"; }).join("") + "</table>";
      } else if (tab === "compare") {
        var opts = function (selv) { return sizes.map(function (s) { return '<option' + (s === selv ? " selected" : "") + '>' + s + '</option>'; }).join(""); };
        var a = body.dataset.a || sizes[0], b = body.dataset.b || sizes[Math.min(1, sizes.length - 1)];
        var ra = g.rows[a], rb = g.rows[b];
        h = '<div class="grid grid-2"><div class="field"><label for="sg-a">Size you usually wear</label><select id="sg-a">' + opts(a) + '</select></div>' +
          '<div class="field"><label for="sg-b">Compare with</label><select id="sg-b">' + opts(b) + '</select></div></div>' +
          '<table class="t" id="sg-compare"><tr><th></th><th>' + a + '</th><th>' + b + '</th><th>Difference</th></tr>' +
          g.cols.map(function (c) { var d = ((rb[c][0] + rb[c][1]) - (ra[c][0] + ra[c][1])) / 2; return "<tr><td>" + c + "</td><td>" + rng(ra[c]) + " " + unit + "</td><td>" + rng(rb[c]) + " " + unit + "</td><td><b>" + (d > 0 ? "+" : "") + conv(d) + " " + unit + "</b></td></tr>"; }).join("") +
          g.intl.map(function (c) { return "<tr><td>" + c + "</td><td>" + ra[c] + "</td><td>" + rb[c] + "</td><td></td></tr>"; }).join("") + "</table>" +
          '<p class="small muted">' + (a === b ? "Pick two different sizes to see how they differ." : b + " is " + (sizes.indexOf(b) > sizes.indexOf(a) ? "roomier" : "snugger") + " than " + a + ".") + '</p>';
      } else {
        var fitSel = g.type === "apparel" ? '<div class="field"><label for="sg-pref">Fit you like</label><select id="sg-pref"><option value="regular">Regular</option><option value="slim">Slim / close to body</option><option value="relaxed">Relaxed / room for layers</option></select></div>' : "";
        h = '<form id="size-finder" novalidate><div class="grid grid-2"><div class="field"><label for="sg-measure">Your ' + g.measure.toLowerCase() + ' (' + unit + ')</label><input id="sg-measure" name="measure" type="number" step="0.1" inputmode="decimal" placeholder="' + (unit === "cm" ? conv(g.rows[sizes[1] || sizes[0]][g.cols[0]][0] + 1) : conv(g.rows[sizes[1] || sizes[0]][g.cols[0]][0] + 1)) + '"><div class="err field-error" role="alert"></div></div>' + fitSel + '</div>' +
          '<button class="btn" type="submit" data-action="size-recommendation">Recommend my size</button></form><div id="sg-result"></div>';
      }
      body.innerHTML = h;
    }

    function recommend(v, pref) {
      var cm = unit === "cm" ? v : v * 2.54, key = g.cols[0], idx = -1;
      sizes.forEach(function (s, i) { var r = g.rows[s][key]; if (cm >= r[0] && cm < r[1]) idx = i; });
      if (idx === -1) { var first = g.rows[sizes[0]][key], last = g.rows[sizes[sizes.length - 1]][key]; if (cm >= last[1] - 0.001 && cm <= last[1] + 1) idx = sizes.length - 1; else if (cm < first[0] && cm >= first[0] - 1) idx = 0; }
      if (idx > -1 && pref) {
        var r = g.rows[sizes[idx]][key], pos = (cm - r[0]) / (r[1] - r[0]);
        if (pref === "relaxed" && pos > 0.5 && idx < sizes.length - 1) idx++;
        if (pref === "slim" && pos < 0.5 && idx > 0) idx--;
      }
      return idx > -1 ? sizes[idx] : null;
    }

    box.addEventListener("click", function (e) {
      var t = e.target.closest("[data-sg-tab]"); if (t) { tab = t.dataset.sgTab; render(); NT.dl("size_guide_tab", { tab: tab, product_id: p.sku, guide_type: g.type }); return; }
      var u = e.target.closest("[data-unit]"); if (u && u.dataset.unit !== unit) { unit = u.dataset.unit; render(); NT.dl("size_unit_toggle", { unit: unit, product_id: p.sku }); return; }
      var ap = e.target.closest("[data-apply-size]");
      if (ap) { var s = ap.dataset.applySize; onApply(s); NT.closeModal("size-guide", "apply_size"); NT.toast("Size " + s + " selected", "success"); NT.dl("size_recommendation_apply", { product_id: p.sku, size: s, guide_type: g.type }); return; }
      if (e.target.id === "sg-download") NT.dl("size_guide_download", { product_id: p.sku, file_name: "size-guide.pdf" });
    });
    box.addEventListener("change", function (e) {
      if (e.target.id === "sg-a" || e.target.id === "sg-b") {
        var body = NT.$("#sg-body"); body.dataset.a = NT.$("#sg-a").value; body.dataset.b = NT.$("#sg-b").value; render();
        NT.dl("size_compare", { product_id: p.sku, size_a: body.dataset.a, size_b: body.dataset.b, guide_type: g.type });
      }
    });
    box.addEventListener("submit", function (e) {
      if (e.target.id !== "size-finder") return;
      e.preventDefault();
      var inp = NT.$("#sg-measure"), v = parseFloat(inp.value), fld = inp.closest(".field"), pref = NT.$("#sg-pref") ? NT.$("#sg-pref").value : undefined;
      if (!(v > 0)) { fld.classList.add("invalid"); fld.querySelector(".err").textContent = "Enter your " + g.measure.toLowerCase(); NT.dl("form_error", { form_id: "size-finder", field: "measure", error_message: "missing_measurement" }); return; }
      fld.classList.remove("invalid"); fld.querySelector(".err").textContent = "";
      var s = recommend(v, pref), res = NT.$("#sg-result");
      if (s) {
        var oos = p.oos.indexOf(s) > -1;
        res.innerHTML = '<div class="fit-result" data-recommended-size="' + s + '"><b>We recommend ' + s + '</b>' + (pref ? " for a " + pref + " fit" : "") + '.' + (oos ? ' <span class="small">It is sold out right now: try the wishlist to get notified.</span>' : ' <button class="btn small" type="button" data-apply-size="' + s + '" data-action="size-recommendation-apply" style="margin-left:8px">Select ' + s + '</button>') + '</div>';
      } else {
        res.innerHTML = '<div class="fit-result" data-recommended-size="none">That measurement is outside our size range for this product. Our team can help: <a href="help.html#contact">contact us</a>.</div>';
      }
      NT.dl("size_recommendation", { product_id: p.sku, guide_type: g.type, unit: unit, fit_preference: pref || "n/a", recommended_size: s || "none", result: s ? (p.oos.indexOf(s) > -1 ? "out_of_stock" : "in_range") : "out_of_range" });
    });

    btn.classList.remove("hidden");
    btn.textContent = "Size guide & compare";
    btn.onclick = function () { tab = "chart"; render(); NT.openModal("size-guide", "Size guide"); NT.dl("size_guide_open", { product_id: p.sku, product_name: p.name, guide_type: g.type, trigger: "pdp_link" }); };
    render();
  };
})();
