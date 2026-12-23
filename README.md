# Nordtrail — Contentsquare practice store

A realistic, fully working fictional outdoor-gear store (product photos, 26 pages) built to practise every part of a Contentsquare implementation:
pageviews (natural, artificial, SPA, hash steps, modals), custom vars, dynamic vars, page events,
ecommerce (cart adds, transactions, reload dedupe), errors (JS, API, custom), consent, masking,
iframes, shadow DOM, frustration signals and Web Vitals.

No backend, no build step. Plain HTML/CSS/JS.

## Go live in 10 minutes

1. **Host it** (pick one, all free):
   - **Netlify Drop** — go to app.netlify.com/drop and drag this whole folder in. Easiest.
   - **GitHub Pages** — push the folder to a repo → Settings → Pages → deploy from branch.
   - **Vercel** — `npx vercel` inside the folder.
2. **Create your Contentsquare project** (Free plan) and add the hosting domain (e.g. `your-site.netlify.app`).
   ⚠️ The 15-day Growth trial starts when the tag is installed — finish steps 1–2 first.
3. **Paste your tag ID** into `assets/js/cs-loader.js` → `TAG_ID: "…"`, then redeploy.
4. Open the site, click **Accept all** on the cookie banner, open **⚡ Inspector** (bottom-left) → **Status**.
5. Open **Lab Guide** (`lab.html`) and work through the modules.

## Files

| File | What it is |
|---|---|
| `assets/js/cs-loader.js` | **The only file you must edit.** Tag ID, optional GTM ID, consent gating, answer-key switch. |
| `assets/js/core.js` | The "website": header/mega-menu/mobile menu, cart, wishlist, user, dataLayer, cookie banner + preferences, Inspector. |
| `assets/js/cs-solutions.js` | Answer key: dataLayer → `_uxa` mapping. Off by default; toggle on `lab.html`. dataLayer mode only. |
| `assets/js/products.js` / `articles.js` | 24 fictional products (with photos) and 6 journal articles. |
| `assets/img/` | Product photos (3 per product), lifestyle/category images, gift card art. |

**Shop:** `index.html` (A/B hero, categories, carousel, best sellers, new arrivals, journal, recently viewed) · `shop.html` (filters in URL, sort, grid/list, load more) · `product.html?id=SKU` (gallery, variants, JSON-LD, tabs, video, reviews, delivery checker, recs) · `search.html?q=` · `cart.html` (promo codes, shipping bar, cross-sell) · `checkout.html` (5 hash steps, declined card) · `confirmation.html` (purchase on every load, NPS) · `wishlist.html` (share link) · `gift-cards.html` (custom amount, balance check)

**Customer:** `account.html` (login/lockout/signup) · `app.html` (SPA hub) · `track-order.html` · `shipping-returns.html` (return form) · `help.html` (searchable FAQ) · `stores.html` (store finder, map iframe, boot-fitting booking) · `forms.html` (every input type)

**Content & legal:** `journal.html` · `article.html?slug=` · `blog.html` (feature-rich lab article: iframes, shadow DOM, pop-in) · `about.html` · `privacy.html` (cookie table) · `terms.html` · `404.html`

**Practice:** `lab.html` (exercises, modes, answer key, resets) · `bug-lab.html` (errors, frustration, Web Vitals) · `iframe-widget.html`

## Two tracking modes (switch on `lab.html`)
- **dataLayer mode** (default): the site pushes GA4-style events — practise mapping them to Contentsquare in GTM.
- **Hard mode**: the site pushes *nothing*. Use GTM click / form / element visibility / history change triggers and DOM variables. Hooks provided:
  `data-action` on every interactive element · `data-sku/-name/-price/-category` on product cards, `#pdp` and quick view · `#product-jsonld` (schema.org) on PDPs · `.form-success` and `.field-error`/`[role=alert]` messages · `#order-confirmation` data-* on the thank-you page · first-party cookies `nt_login`, `nt_user_id`, `nt_user_tier`, `nt_ab_hero`.

## Test data
- Login: `demo@nordtrail.test` / `trail123` (wrong 3× = 30 s lockout)
- Cards: `4242 4242 4242 4242` approved · `4000 0000 0000 0002` declined
- Promo: `TRAIL10` valid · `SUMMER25` expired
- ZIP on PDP: `10001` ok · `99999` service error

Never type real personal data or card numbers into this site.

- Track order: `NT88000137` (any email) · Returns: `NT` + 8 digits (`NT00000000` = outside window) · Gift card balance: `1111 2222 3333 4444`

Product and lifestyle photos were AI-generated for this practice site.
