/* Nordtrail catalog — fictional practice data */
(function(){
  var cats = {
    jackets:{label:"Jackets", color:"#2f7d65", image:"assets/img/lifestyle/cat-jackets.jpg", blurb:"Shells, insulation and fleece for every forecast."},
    backpacks:{label:"Backpacks", color:"#a4501a", image:"assets/img/lifestyle/cat-backpacks.jpg", blurb:"From 8 L running vests to 65 L expedition packs."},
    footwear:{label:"Footwear", color:"#3d5a80", image:"assets/img/lifestyle/cat-footwear.jpg", blurb:"Boots, trail runners and camp shoes."},
    tents:{label:"Tents", color:"#6b4c9a", image:"assets/img/lifestyle/cat-tents.jpg", blurb:"Shelters for solo fast-packers and whole families."},
    accessories:{label:"Accessories", color:"#8a6d1e", image:"assets/img/lifestyle/cat-accessories.jpg", blurb:"Headlamps, socks, cookware and poles."},
    giftcards:{label:"Gift cards", color:"#1f5c4a", hidden:true}
  };
  // sku, name, category, price, compareAt, colors, sizes, rating, reviews, isNew, blurb
  var raw = [
    ["NT-JK-001","Ridgeline Shell Jacket","jackets",189,229,["Forest","Black","Ember"],["S","M","L","XL"],4.6,128,false,"A 3-layer waterproof shell with pit zips and a helmet-compatible hood."],
    ["NT-JK-002","Fjord Down Parka","jackets",279,null,["Black","Navy"],["S","M","L"],4.8,96,true,"Knee-length 700-fill down parka for city winters and cold base camps."],
    ["NT-JK-003","Trailhead Fleece","jackets",79,99,["Forest","Sand"],["XS","S","M","L","XL"],4.3,212,false,"A warm, breathable mid-layer made from recycled polyester fleece."],
    ["NT-JK-004","Stormbreak Rain Jacket","jackets",139,null,["Ember","Navy"],["S","M","L","XL"],4.1,57,false,"Packs into its own pocket and weighs less than a smartphone and a half."],
    ["NT-JK-005","Summit Insulated Vest","jackets",109,null,["Black","Forest"],["M","L"],4.4,43,true,"Synthetic insulation that stays warm when wet. Layers under any shell."],
    ["NT-BP-001","Pathfinder 28L Daypack","backpacks",119,null,["Forest","Black"],["One size"],4.7,301,false,"Our best-selling daypack: ventilated back panel, hydration sleeve, hip-belt pockets."],
    ["NT-BP-002","Expedition 65L Pack","backpacks",289,329,["Ember","Navy"],["S/M","L/XL"],4.9,84,false,"Adjustable torso length and a load-lifting frame for week-long trips."],
    ["NT-BP-003","Commuter Roll-top 20L","backpacks",95,null,["Black","Sand"],["One size"],4.2,66,true,"Waterproof roll-top with a padded 16\" laptop sleeve."],
    ["NT-BP-004","Hydration Vest 8L","backpacks",129,null,["Ember"],["S","M","L"],4.5,39,false,"Bounce-free running vest with two 500 ml soft flasks included."],
    ["NT-BP-005","Kids Trail Pack 12L","backpacks",49,59,["Lime","Ember"],["One size"],4.0,22,false,"Sized for ages 6–12, with a whistle on the sternum strap."],
    ["NT-FW-001","Granite Hiking Boot","footwear",179,null,["Brown","Black"],["40","41","42","43","44","45"],4.6,410,false,"Full-grain leather, waterproof membrane and a grippy lugged sole."],
    ["NT-FW-002","Swift Trail Runner","footwear",139,159,["Navy","Ember"],["39","40","41","42","43","44"],4.4,190,true,"Light, cushioned and fast-draining for technical trails."],
    ["NT-FW-003","Camp Slip-on","footwear",59,null,["Sand","Black"],["40","42","44"],3.9,31,false,"Insulated, packable shoes for the walk from tent to campfire."],
    ["NT-FW-004","Alpine Mountaineering Boot","footwear",389,null,["Black"],["41","42","43","44"],4.8,18,false,"Crampon-compatible with an integrated gaiter for snow and ice."],
    ["NT-FW-005","River Sandal","footwear",69,85,["Forest","Navy"],["38","40","42","44"],4.1,77,false,"Three-point adjustable straps and a sticky sole for river crossings."],
    ["NT-TN-001","Basecamp 2P Tent","tents",249,299,["Forest"],["2 person"],4.7,152,false,"Freestanding two-door tent that pitches in under five minutes."],
    ["NT-TN-002","Ultralight 1P Tent","tents",329,null,["Sand"],["1 person"],4.5,64,true,"Pitches with trekking poles and weighs just 780 g."],
    ["NT-TN-003","Family Dome 4P","tents",399,null,["Navy"],["4 person"],4.3,49,false,"Room to stand, two vestibules and a dark-room inner for long sleeps."],
    ["NT-TN-004","Bivy Shelter","tents",149,null,["Black"],["1 person"],3.8,12,false,"Waterproof bivy with a hooped mesh head section for minimalist nights."],
    ["NT-AC-001","Lumen 400 Headlamp","accessories",39,49,["Black","Ember"],["One size"],4.6,522,false,"400 lumens, red night mode and USB-C charging."],
    ["NT-AC-002","Merino Trail Socks (3-pack)","accessories",29,null,["Mixed"],["S","M","L"],4.8,640,false,"Cushioned merino blend that stays fresh for days."],
    ["NT-AC-003","Titanium Cook Set","accessories",89,null,["Silver"],["One size"],4.4,88,false,"750 ml pot, lid and folding spork that nest together."],
    ["NT-AC-004","Insulated Bottle 750ml","accessories",34,null,["Forest","Navy","Ember"],["One size"],4.5,301,false,"Keeps drinks cold for 24 hours or hot for 12."],
    ["NT-AC-005","Trekking Poles (pair)","accessories",99,119,["Black"],["One size"],4.2,140,false,"Aluminium poles with cork grips and quick flick-locks."]
  ];
  var colorHex = {Forest:"#2f7d65",Black:"#222",Ember:"#e07a2e",Navy:"#24406b",Sand:"#cdb98f",Brown:"#6b4a2b",Silver:"#9aa3a8",Lime:"#8cc63f",Mixed:"linear-gradient(135deg,#3a3a3a 33%,#2f7d65 33% 66%,#cdb98f 66%)"};
  var oos = {"NT-JK-001":["XL"],"NT-FW-001":["45"],"NT-BP-002":["S/M"]};
  var features = {
    jackets:["Recycled face fabric","PFC-free water repellency","Adjustable hem and cuffs","2-year warranty"],
    backpacks:["Ventilated back panel","Water-resistant base","Hip-belt and stretch pockets","2-year warranty"],
    footwear:["Grippy rubber outsole","Cushioned midsole","Removable insole","2-year warranty"],
    tents:["Colour-coded poles","Taped seams","Includes stakes and guylines","2-year warranty"],
    accessories:["Trail-tested","Lightweight","Packable","2-year warranty"]
  };
  var materials = {jackets:"Recycled nylon / polyester", backpacks:"Recycled 210D ripstop nylon", footwear:"Leather / mesh, rubber outsole", tents:"Silicone-coated ripstop nylon", accessories:"Mixed"};

  function img(sku, n){ return "assets/img/products/" + sku + (n ? "-" + n : "") + ".jpg"; }

  var products = raw.map(function(r, i){
    var p = {sku:r[0], id:r[0], name:r[1], category:r[2], price:r[3], compareAt:r[4], colors:r[5], sizes:r[6], rating:r[7], reviews:r[8], isNew:r[9], blurb:r[10], brand:"Nordtrail", oos:oos[r[0]]||[]};
    p.images = [img(p.sku), img(p.sku,2), img(p.sku,3)];
    p.image = p.images[0];
    p.features = features[p.category];
    p.material = materials[p.category];
    p.weight = Math.round(150 + p.price * 2.3) + " g";
    p.featuredOrder = i;
    return p;
  });

  function giftCard(amount){
    return {sku:"NT-GC-" + amount, id:"NT-GC-" + amount, name:"Nordtrail Gift Card", category:"giftcards", price:amount, compareAt:null, colors:["Digital"], sizes:["$" + amount], rating:5, reviews:0, brand:"Nordtrail", oos:[], image:"assets/img/giftcard.svg", images:["assets/img/giftcard.svg"], blurb:"Delivered by email.", features:[], isGift:true};
  }

  window.CATALOG = {
    categories: cats,
    colorHex: colorHex,
    products: products,
    giftCard: giftCard,
    get: function(id){
      if (/^NT-GC-\d+$/.test(id || "")) return giftCard(+id.split("-").pop());
      return products.filter(function(p){return p.id===id;})[0];
    },
    byCategory: function(c){ return products.filter(function(p){return p.category===c;}); },
    visibleCategories: function(){ return Object.keys(cats).filter(function(c){ return !cats[c].hidden; }); },
    search: function(q){
      q = (q||"").toLowerCase().trim(); if(!q) return [];
      var words = q.split(/\s+/);
      return products.filter(function(p){
        var hay = (p.name+" "+cats[p.category].label+" "+p.sku+" "+p.colors.join(" ")+" "+p.blurb).toLowerCase();
        return words.every(function(w){ return hay.indexOf(w.replace(/s$/,"")) > -1; });
      });
    },
    toItem: function(p, extra){ // GA4-style item object for the dataLayer
      var it = {item_id:p.sku, item_name:p.name, item_brand:p.brand, item_category:cats[p.category].label, price:p.price, quantity:1};
      for (var k in (extra||{})) it[k]=extra[k];
      return it;
    }
  };
})();
