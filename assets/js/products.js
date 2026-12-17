/* Nordtrail catalog — fictional practice data */
(function(){
  var cats = {
    jackets:{label:"Jackets", color:"#2f7d65"},
    backpacks:{label:"Backpacks", color:"#a4501a"},
    footwear:{label:"Footwear", color:"#3d5a80"},
    tents:{label:"Tents", color:"#6b4c9a"},
    accessories:{label:"Accessories", color:"#8a6d1e"}
  };
  var raw = [
    ["NT-JK-001","Ridgeline Shell Jacket","jackets",189,229,["Forest","Black","Ember"],["S","M","L","XL"],4.6,128],
    ["NT-JK-002","Fjord Down Parka","jackets",279,null,["Black","Navy"],["S","M","L"],4.8,96],
    ["NT-JK-003","Trailhead Fleece","jackets",79,99,["Forest","Sand"],["XS","S","M","L","XL"],4.3,212],
    ["NT-JK-004","Stormbreak Rain Jacket","jackets",139,null,["Ember","Navy"],["S","M","L","XL"],4.1,57],
    ["NT-JK-005","Summit Insulated Vest","jackets",109,null,["Black","Forest"],["M","L"],4.4,43],
    ["NT-BP-001","Pathfinder 28L Daypack","backpacks",119,null,["Forest","Black"],["One size"],4.7,301],
    ["NT-BP-002","Expedition 65L Pack","backpacks",289,329,["Ember","Navy"],["S/M","L/XL"],4.9,84],
    ["NT-BP-003","Commuter Roll-top 20L","backpacks",95,null,["Black","Sand"],["One size"],4.2,66],
    ["NT-BP-004","Hydration Vest 8L","backpacks",129,null,["Ember"],["S","M","L"],4.5,39],
    ["NT-BP-005","Kids Trail Pack 12L","backpacks",49,59,["Forest","Ember"],["One size"],4.0,22],
    ["NT-FW-001","Granite Hiking Boot","footwear",179,null,["Brown","Black"],["40","41","42","43","44","45"],4.6,410],
    ["NT-FW-002","Swift Trail Runner","footwear",139,159,["Navy","Ember"],["39","40","41","42","43","44"],4.4,190],
    ["NT-FW-003","Camp Slip-on","footwear",59,null,["Sand","Black"],["40","42","44"],3.9,31],
    ["NT-FW-004","Alpine Mountaineering Boot","footwear",389,null,["Black"],["41","42","43","44"],4.8,18],
    ["NT-FW-005","River Sandal","footwear",69,85,["Forest","Navy"],["38","40","42","44"],4.1,77],
    ["NT-TN-001","Basecamp 2P Tent","tents",249,299,["Forest"],["2 person"],4.7,152],
    ["NT-TN-002","Ultralight 1P Tent","tents",329,null,["Sand"],["1 person"],4.5,64],
    ["NT-TN-003","Family Dome 4P","tents",399,null,["Navy"],["4 person"],4.3,49],
    ["NT-TN-004","Bivy Shelter","tents",149,null,["Black"],["1 person"],3.8,12],
    ["NT-AC-001","Lumen 400 Headlamp","accessories",39,49,["Black","Ember"],["One size"],4.6,522],
    ["NT-AC-002","Merino Trail Socks (3-pack)","accessories",29,null,["Sand","Forest"],["S","M","L"],4.8,640],
    ["NT-AC-003","Titanium Cook Set","accessories",89,null,["Silver"],["One size"],4.4,88],
    ["NT-AC-004","Insulated Bottle 750ml","accessories",34,null,["Forest","Navy","Ember"],["One size"],4.5,301],
    ["NT-AC-005","Trekking Poles (pair)","accessories",99,119,["Black"],["One size"],4.2,140]
  ];
  var colorHex = {Forest:"#2f7d65",Black:"#222",Ember:"#e07a2e",Navy:"#24406b",Sand:"#cdb98f",Brown:"#6b4a2b",Silver:"#9aa3a8"};
  var oos = {"NT-JK-001":["XL"],"NT-FW-001":["45"],"NT-BP-002":["S/M"]};

  function svgFor(p, shade){
    var c = cats[p.category].color, col = colorHex[p.colors[0]] || "#555";
    var shapes = {
      jackets:'<path d="M70 60 L100 45 L130 60 L150 90 L138 98 L130 88 L130 155 L70 155 L70 88 L62 98 L50 90 Z" fill="'+col+'"/>',
      backpacks:'<rect x="68" y="55" width="64" height="100" rx="18" fill="'+col+'"/><rect x="80" y="95" width="40" height="34" rx="6" fill="rgba(255,255,255,.25)"/>',
      footwear:'<path d="M50 130 L60 90 L95 92 L105 112 L150 120 Q158 135 145 142 L55 142 Z" fill="'+col+'"/>',
      tents:'<path d="M40 150 L100 55 L160 150 Z" fill="'+col+'"/><path d="M88 150 L100 110 L112 150 Z" fill="rgba(0,0,0,.35)"/>',
      accessories:'<circle cx="100" cy="100" r="42" fill="'+col+'"/><circle cx="100" cy="100" r="18" fill="rgba(255,255,255,.35)"/>'
    };
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+(shade||"#f3efe6")+'"/><stop offset="1" stop-color="#e4dfd2"/></linearGradient></defs><rect width="200" height="200" fill="url(#g)"/>'+shapes[p.category]+'<text x="12" y="190" font-family="sans-serif" font-size="10" fill="'+c+'">'+p.sku+'</text></svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  var products = raw.map(function(r){
    var p = {sku:r[0], id:r[0], name:r[1], category:r[2], price:r[3], compareAt:r[4], colors:r[5], sizes:r[6], rating:r[7], reviews:r[8], brand:"Nordtrail", oos:oos[r[0]]||[]};
    p.images = [svgFor(p), svgFor(p,"#e8efe9"), svgFor(p,"#fde8d9")];
    p.image = p.images[0];
    return p;
  });

  window.CATALOG = {
    categories: cats,
    colorHex: colorHex,
    products: products,
    get: function(id){ return products.filter(function(p){return p.id===id;})[0]; },
    byCategory: function(c){ return products.filter(function(p){return p.category===c;}); },
    search: function(q){
      q = (q||"").toLowerCase().trim(); if(!q) return [];
      return products.filter(function(p){ return (p.name+" "+p.category+" "+p.sku+" "+p.colors.join(" ")).toLowerCase().indexOf(q) > -1; });
    },
    toItem: function(p, extra){ // GA4-style item object for the dataLayer
      var it = {item_id:p.sku, item_name:p.name, item_brand:p.brand, item_category:cats[p.category].label, price:p.price, quantity:1};
      for (var k in (extra||{})) it[k]=extra[k];
      return it;
    }
  };
})();
