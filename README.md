# Nordtrail — Contentsquare practice store

A fictional outdoor-gear store built to practise every part of a Contentsquare implementation:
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
| `assets/js/core.js` | The "website": layout, cart, user, dataLayer, consent banner, Inspector. Don't edit for exercises. |
| `assets/js/cs-solutions.js` | Answer key: dataLayer → `_uxa` mapping. Off by default; toggle on `lab.html`. |
| `assets/js/products.js` | 24 fictional products. |
| `index.html` | Home: A/B hero, carousel, promos, tiles, best sellers, FAQ, chat modal |
| `shop.html` | PLP: filters (URL params), sort, grid/list, load more, quick view, wishlist, no-results |
| `product.html?id=SKU` | PDP: gallery/zoom, variants, out-of-stock, size validation, tabs, video, reviews form, delivery checker, sticky ATC |
| `search.html?q=` | Search results, zero results, "did you mean" |
| `cart.html` | Qty, remove, save for later, promo codes (valid/expired/invalid), shipping |
| `checkout.html` | 5-step checkout on one URL (hash steps), validation, PII fields, declined card |
| `confirmation.html` | Purchase (fires on every load — dedupe exercise), NPS modal |
| `account.html` | Login (demo@nordtrail.test / trail123), failed login + lockout, signup, fake SSO, upgrade |
| `app.html` | SPA with pushState: dashboard, orders (sort/filter/infinite scroll), order detail, settings, support |
| `blog.html` | Long article, sticky TOC, lazy blocks, video, downloads, outbound/share, pop-in, cross-origin + same-origin iframes, shadow DOM |
| `forms.html` | Every input type, inline validation, simulated 500, no-URL-change survey |
| `bug-lab.html` | Rage/dead clicks, JS + API errors, custom errors, long task, CLS, broken assets, stuck spinner, wiping form |
| `404.html` | Served by Netlify/GitHub Pages/Vercel for missing URLs |
| `lab.html` | Exercise guide, progress tracker, answer-key toggle, resets, dataLayer dictionary |

## Test data
- Login: `demo@nordtrail.test` / `trail123` (wrong 3× = 30 s lockout)
- Cards: `4242 4242 4242 4242` approved · `4000 0000 0000 0002` declined
- Promo: `TRAIL10` valid · `SUMMER25` expired
- ZIP on PDP: `10001` ok · `99999` service error

Never type real personal data or card numbers into this site.
