# EaseCart

A full-stack e-commerce storefront for electronics & gadgets: React + Vite + TypeScript on the front, Express + SQLite on the back, real authentication, cart, wishlist, Stripe Checkout (test mode) with a no-keys mock fallback, and a small admin panel.

This is a college project running in payment test/mock mode, so no real money is ever charged.

---

## Quick start

**Requirements:** Node.js **22.5+** (uses the built-in `node:sqlite` module; developed on Node 26) and npm.

```bash
# 1. Install all packages (root, server, client) and seed the database
npm run setup

# 2. Run the API and the Vite dev server together
npm run dev
```

Open **http://localhost:5173**. The API runs on **http://localhost:4000**.

**No `.env` or API keys are needed to run locally** — with no Stripe key configured, checkout automatically runs in simulated (mock) payment mode.

### Production-style single port

```bash
npm run build     # type-check + build the client into client/dist
npm start         # Express serves the API and the built storefront on http://localhost:4000
```

### Scripts

| Command             | What it does                                                                                                                                                         |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup`     | Installs root/server/client packages, then creates and seeds the SQLite database                                                                                     |
| `npm run dev`       | Runs the API (`tsx watch`) and Vite dev server concurrently (`/api` is proxied to port 4000)                                                                         |
| `npm run build`     | Type-checks the client and builds `client/dist`                                                                                                                      |
| `npm start`         | Starts the API; if `client/dist` exists it also serves the storefront on port 4000                                                                                   |
| `npm run db:reset`  | Deletes and re-seeds the database and clears uploaded product images (6 categories, 25 products with bundled stock photos, 3 users, 27 reviews, 5 orders, 3 coupons) |
| `npm run typecheck` | Runs `tsc --noEmit` for server and client                                                                                                                            |

The server also seeds automatically if the database is empty when it starts.

---

## Seeded accounts

These credentials are documented here (and in `PLAN.md`) only — nothing is pre-filled or shown on the storefront.

| Role     | Username (email)          | Password              | Notes                                                                                                     |
| -------- | ------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------- |
| Admin    | `admin@easecart.in`       | `Admin#EaseCart2026!` | Aarav Mehta's admin login: shops like a normal customer; also manages products and orders at **`/admin`** |
| Customer | `aarav.mehta@easecart.in` | `Aarav#Shopper2026!`  | Aarav Mehta: seeded order history and reviews                                                             |
| Customer | `maya.iyer@easecart.in`   | `Maya#Shopping2026!`  | Maya Iyer: seeded order history and reviews                                                               |

The seeded admin password can be overridden with `ADMIN_PASSWORD` before the first seed.

### Admin access

The admin account works like a normal customer everywhere on the storefront — browse, search, cart, wishlist, promo codes, checkout (mock or Stripe), reviews and order history all work exactly the same for an admin.

On top of that, the admin can manage every shopping item and order in the admin panel. An admin signs in like any other user (and lands on the storefront home). While signed in as an admin, **My account** shows an **Admin panel** button linking to `/admin`; that button is hidden for customers and there are no admin links in the header, footer or mobile menu — the panel URL can still be typed directly.

Everything under `/api/admin/*` is protected server-side: signed-out visitors get `401`, signed-in non-admins get `403`.

What the admin panel includes:

- **Dashboard** — net revenue, paid order count, customers, active products, low-stock list, recent orders, best-selling products
- **Products** — searchable table of **all** products (including hidden/inactive ones), create/edit form (pricing, stock, category, description, specs, product image upload from your computer, featured/active toggles), delete
- **Orders** — search by customer email/name/order number, status filter, pagination, and an order detail page with status transitions:
  - `pending → cancelled`
  - `paid → shipped | delivered | cancelled`
  - `shipped → delivered`
  - `delivered` and `cancelled` are terminal

Product edits/deletes never change past orders: order items store snapshots of name, slug, image and unit price. Cancelling an order does not restock items automatically.

### Product images

- Every seeded product ships with a **bundled stock photo** in `client/public/images/products/<slug>.webp`, so the catalogue looks complete out of the box. Seeded products store `image = ""` and `ProductImage` resolves the stock file from the product slug (or, for new products without an upload, a representative photo for its category).
- Admins can upload a real photo from the product create/edit form (`Upload image` / `Replace image`); an uploaded image always takes priority over the stock photo. Supported formats: **PNG, JPG, WebP or GIF**, up to **5 MB** each (square images look best).
- The server sniffs the file's magic bytes (not just the browser-provided type), saves it as `server/data/uploads/products/<uuid>.<ext>` (gitignored), and serves it publicly at `/api/uploads/products/...`. The product form stores that URL.
- Product create/update only accepts no image (`""`) or a path returned by the upload endpoint — external URLs and bundled paths are rejected. Replacing or removing an image deletes the old file once no product or past order snapshot references it. Removing an upload falls back to the stock photo.
- `npm run db:reset` also clears the uploads folder so the catalogue returns to the clean seed with stock photos only.

---

## Store rules

| Rule          | Value                                                                     |
| ------------- | ------------------------------------------------------------------------- |
| Currency      | INR (₹), amounts stored as integer **paise**                              |
| Flat shipping | **₹99**                                                                   |
| Free shipping | when `subtotal − discount ≥ ₹10,000` (₹0 for an empty cart)               |
| Taxes         | **8%** of the discounted subtotal (`round((subtotal − discount) × 0.08)`) |
| Total         | `subtotal − discount + shipping + tax`                                    |

### Promo codes

| Code        | Discount | Minimum subtotal |
| ----------- | -------- | ---------------- |
| `SAVE10`    | 10%      | none             |
| `WELCOME15` | 15%      | ₹7,500           |
| `EASE20`    | 20%      | ₹15,000          |

Coupons without the minimum return a clear "requires a minimum subtotal" message. Discounts apply to the merchandise subtotal (before shipping and tax); shipping is free only if the discounted subtotal still reaches ₹10,000. Prices are always recalculated on the server — the client never sends prices.

### Seed data

- **6 categories:** Audio, Phones, Computing, Wearables, Accessories, Smart Home
- **25 products** seeded with bundled stock photos (upload your own as admin to override), e.g. Aurora Pro ANC Headphones ₹24,900, Pulse Buds ₹8,900, Nova X5 Smartphone ₹69,900, Slate Book 14 Laptop ₹1,09,900, K87 Mechanical Keyboard ₹11,900, Vista 27" 4K Monitor ₹42,900, Pulse Watch S2 ₹19,900, Braided USB-C Cable ₹1,500, Smart Plug Mini ₹1,900 — 8 are featured, and a few are low stock (≤ 5) so the admin dashboard has something to show
- **Reviews** — seeded reviews across products; the "Verified buyer" badge is derived from a paid/shipped/delivered order containing that product. Each user can have one review per product (submitting again updates it)
- **Orders** — seeded paid, shipped, delivered and cancelled orders for Aarav Mehta and Maya Iyer, with Mumbai and Bengaluru addresses, and totals computed by the same totals helper as live checkout

---

## Payments

### Modes

| Configuration                    | Behaviour                                                                                            |
| -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| No `STRIPE_SECRET_KEY` (default) | **Mock mode** — "Pay ₹…" finalises a simulated payment and lands on the success page. No card needed |
| `STRIPE_SECRET_KEY=sk_test_…`    | **Stripe test mode** — creates a hosted Stripe Checkout Session and redirects the browser to Stripe  |
| `MOCK_PAYMENT=true`              | Forces mock mode even when a Stripe key is present                                                   |
| `MOCK_PAYMENT=false` with no key | Simulates "payments not configured": checkout returns `503` and no order is created                  |

`GET /api/health` reports the active mode (`{"ok":true,"payments":"mock"|"stripe"|"none"}`).

### Trying real Stripe test mode

1. Copy `server/.env.example` to `server/.env` (if you don't already have one).
2. Add your **test** secret key from the [Stripe dashboard](https://dashboard.stripe.com/test/apikeys):
   ```
   STRIPE_SECRET_KEY=sk_test_...
   ```
3. Restart the server (leave `MOCK_PAYMENT` blank or remove the `true` line).
4. Add items to the cart and check out. On Stripe's hosted page use the test card **`4242 4242 4242 4242`**, any future expiry date, any CVC, and any name/postal code. Use any [Stripe test card](https://docs.stripe.com/testing) for declines.

How it works:

- `POST /api/checkout/session` reloads the cart from the database, checks stock, validates the promo code, computes totals, and creates a `pending` order. In Stripe mode it creates a Checkout Session with one line item per product, tax as a line item, a fixed-amount shipping option, a one-off coupon for the discount, `metadata.orderId`, a 30-minute expiry, and success/cancel URLs.
- The success page (`/checkout/success?session_id=…`) calls `POST /api/checkout/confirm`. The server retrieves the session from Stripe, verifies ownership, `payment_status === 'paid'` and `amount_total === order.total_cents`, then finalises the order once (idempotent): `pending → paid`, stock decremented (clamped at 0), cart cleared.
- Cancelling on Stripe returns to `/checkout?cancelled=1` with the cart intact — the cart is only cleared after a successful payment.
- In mock mode the session URL is internal (`/checkout/success?mock_order=…&token=…`) and confirm verifies the one-time token instead.

**Webhook (optional).** If you have the [Stripe CLI](https://docs.stripe.com/stripe-cli):

```bash
stripe listen --forward-to localhost:4000/api/webhooks/stripe
```

Copy the `whsec_…` secret it prints into `STRIPE_WEBHOOK_SECRET` in `server/.env` and restart. The endpoint verifies the signature against the raw request body and finalises paid `checkout.session.completed` orders via the same `finalizeOrder` helper. Without `STRIPE_WEBHOOK_SECRET` the endpoint returns `400`. The success-page confirm is enough for the local flow.

For hosted Stripe Checkout, success/cancel URLs are built from `CLIENT_ORIGIN` if set, otherwise from the request's `Origin` header, otherwise from the request host — so dev on `http://localhost:5173` and single-port on `http://localhost:4000` both work without extra configuration. Set `CLIENT_ORIGIN` if you put the app behind a proxy or custom domain.

---

## Environment variables (`server/.env`)

Everything is optional — the app runs with no `.env` at all. See `server/.env.example`.

| Variable                         | Default                                     | Purpose                                                                                                                              |
| -------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `PORT`                           | `4000`                                      | API server port                                                                                                                      |
| `CLIENT_ORIGIN`                  | _(auto-detect)_                             | Public origin of the client for Stripe redirect URLs and CORS/origin checks                                                          |
| `STRIPE_SECRET_KEY`              | _(blank)_                                   | Stripe **test** secret key (`sk_test_…`); enables Stripe Checkout                                                                    |
| `STRIPE_WEBHOOK_SECRET`          | _(blank)_                                   | Signing secret (`whsec_…`) for `/api/webhooks/stripe`                                                                                |
| `MOCK_PAYMENT`                   | _(blank)_                                   | `true` forces mock payments; blank = mock when no Stripe key, Stripe when a key exists; `false` with no key = "not configured" (503) |
| `COOKIE_SECURE`                  | `false`                                     | Set `true` only when serving over HTTPS                                                                                              |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@easecart.in` / `Admin#EaseCart2026!` | Seeded admin account (applied on seed)                                                                                               |
| `NODE_ENV`                       | `development`                               | `production` hides the dev password-reset link from the forgot-password response                                                     |
| `DB_PATH`                        | `server/data/easecart.db`                   | Optional alternative SQLite file location (relative to `server/`)                                                                    |

`server/.env`, `server/data/` and build output are gitignored. Stripe secret keys are only ever read on the server and never sent to the browser.

---

## Authentication & security

- **Passwords:** 12–128 characters with lowercase, uppercase, digit and symbol, and a `zxcvbn` strength score of at least 3 (checked on the client for live feedback and enforced on the server with the same policy). Hashed with `scrypt` and a per-user salt; verified with constant-time comparison.
- **Sessions:** random 32-byte token in an `httpOnly`, `sameSite=lax` cookie (`ec_session`); the database stores only its SHA-256 hash. Lifetime is 1 day, or 30 days with "Remember me". Changing or resetting a password invalidates other sessions.
- **Login throttling:** 5 failed attempts per IP + email triggers a 15-minute lockout (in-memory, resets on server restart).
- **Forgot / reset password:** always responds with the same "if an account exists" message. In non-production environments the response also includes a one-time reset link (`devResetUrl`) which the UI displays instead of sending email; reset tokens expire after 30 minutes and are single-use. With `NODE_ENV=production` the link is not returned.
- **Origin check:** mutating `/api` requests with an `Origin` header must come from the same host, localhost/127.0.0.1, or `CLIENT_ORIGIN`.
- **Authorization:** cart, wishlist, checkout, orders and account routes require a session; order details are restricted to their owner (or an admin); `/api/admin/*` requires the `admin` role.
- **Development-only shortcut:** the inline password-reset link is shown instead of sending email in non-production (for local use and project review); wire up real email before any real deployment.

---

## Project structure

```
ease_cart/
├─ package.json              root scripts (setup, dev, build, start, db:reset, typecheck)
├─ PLAN.md                   build plan, architecture, full API reference
├─ README.md
├─ client/                   Vite 8 + React 19 + TypeScript + Tailwind v4 + React Router 7
│  ├─ public/favicon.svg
│  ├─ public/images/products/ bundled stock product photos (<slug>.webp)
│  └─ src/
│     ├─ main.tsx, App.tsx, index.css
│     ├─ lib/                api, types, format, password, guestCart, stockImages, categoryVisuals
│     ├─ context/            Toast, Auth, Shop (cart + wishlist)
│     ├─ layout/             Header, Footer, Layout, AccountLayout, AdminLayout, AuthShell
│     ├─ components/         ProductCard, ProductImage, RatingStars, Pagination, ProtectedRoute, Password*…
│     └─ pages/              Home, Shop, Product, Cart, Wishlist, Checkout, CheckoutSuccess,
│                            Login, Register, ForgotPassword, ResetPassword, Profile,
│                            Orders, OrderDetail, NotFound,
│                            AdminDashboard, AdminProducts, AdminProductForm,
│                            AdminOrders, AdminOrderDetail
└─ server/                   Express 5 + TypeScript + node:sqlite + zod + stripe
   ├─ .env.example
   ├─ data/easecart.db       generated by db:reset (gitignored)
   ├─ data/uploads/products/ admin-uploaded product images (gitignored)
   └─ src/
      ├─ index.ts, config.ts, db.ts, auth.ts, seed-data.ts, seed.ts
      ├─ lib/                password, rateLimit, totals, stripe, http, products, cart, orders
      └─ routes/             auth, products, cart, wishlist, orders, checkout, admin
```

### Routes

| Path                                                                                                                 | Page                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`                                                                                                                  | Home — hero, categories, featured picks, new arrivals, value props, promo banner                             |
| `/shop`                                                                                                              | Catalog with search, category/price filters, sort and pagination (URL-synced)                                |
| `/product/:slug`                                                                                                     | Product detail, add to cart, wishlist, specs, related items, reviews                                         |
| `/cart`                                                                                                              | Cart (guest cart saved in the browser, merged into the account on login)                                     |
| `/checkout`, `/checkout/success`                                                                                     | Shipping address, promo code, totals, payment → confirmation (sign-in required)                              |
| `/wishlist`                                                                                                          | Favourites (sign-in required)                                                                                |
| `/login`, `/register`, `/forgot-password`, `/reset-password`                                                         | Authentication                                                                                               |
| `/account`, `/account/orders`, `/account/orders/:id`                                                                 | Profile & password, order history, order detail (sign-in required)                                           |
| `/admin`, `/admin/products`, `/admin/products/new`, `/admin/products/:id/edit`, `/admin/orders`, `/admin/orders/:id` | Admin panel (admin only; **Admin panel** button appears in My account for admins, or open by typing the URL) |
| `*`                                                                                                                  | 404 page                                                                                                     |

### API overview

The complete API reference lives in [`PLAN.md`](./PLAN.md#7-api-reference). Summary:

- **Auth** `/api/auth/register`, `/login`, `/logout`, `/me`, `/forgot-password`, `/reset-password`, `PATCH /account`, `POST /account/password`
- **Catalog** `GET /api/categories`, `GET /api/products`, `GET /api/products/by-ids`, `GET /api/products/:slug`, `POST /api/products/:id/reviews`
- **Cart & wishlist** `/api/cart` (+ `/items`, `/items/:productId`, `/merge`, `/preview`), `/api/wishlist` (+ `/:productId`)
- **Checkout & orders** `POST /api/checkout/session`, `POST /api/checkout/confirm`, `POST /api/webhooks/stripe`, `GET /api/orders`, `GET /api/orders/:id`
- **Admin** `/api/admin/stats`, `/api/admin/products` (+ `/:id`), `POST /api/admin/uploads`, `/api/admin/orders` (+ `/:id`, `/:id/status`)

Prices in query filters (`min`, `max`) and admin product payloads are handled in whole rupees / paise respectively: `priceCents` on the API is always integer paise.

---

## Notes & limitations

- This is a college project: payments run in Stripe test mode or mock mode (no real charges), and emails, shipping and returns are not wired up. Mock mode is the out-of-the-box experience.
- Product images: every seeded product has a bundled stock photo under `client/public/images/products/` (Pexels stock photography, free to use). Admin-uploaded photos (PNG/JPG/WebP/GIF up to 5 MB) are stored under `server/data/uploads/products/` and override the stock photo; `db:reset` clears uploads and restores the stock-photography seed.
- No product variants (colour/storage), saved address book, or multi-currency — checkout always uses INR.
- Order status changes are manual in the admin panel; there is no carrier integration, and cancelling an order does not restore stock.
- The login rate limiter is in-memory and resets on restart.
