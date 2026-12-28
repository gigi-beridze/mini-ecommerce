# New Year Shop: Mini E-commerce Checkout

[![CI/CD](https://github.com/gigi-beridze/mini-ecommerce/actions/workflows/ci.yml/badge.svg)](https://github.com/gigi-beridze/mini-ecommerce/actions/workflows/ci.yml)

A small full-stack e-commerce app with a Christmas & New Year catalog: browse products, manage a cart, and place orders.

> **Status:** the full flow works: catalog → cart → checkout → order confirmation, plus order statuses in the API.

## Assignment checklist

| Requirement | Where |
|---|---|
| Browse a product catalog | `GET /api/products`, shop page `/` |
| Add and remove items from a cart | `POST /api/cart/items`, `DELETE /api/cart/items/:productId`, cart panel |
| Update item quantities | `PUT /api/cart/items/:productId`, − / + buttons |
| Calculate the subtotal and total | `calculateTotals()` in `apps/api/src/services/pricing.ts` (server side) |
| Create an order | `POST /api/orders`, `/checkout` → `/orders/:orderId` |
| Persist orders and order items | `orders` and `order_items` tables, written in one transaction |
| *Bonus:* inventory, no overselling | Stock checked when adding to the cart and again at checkout; `CHECK (stock >= 0)` |
| *Bonus:* order statuses | `PENDING → PAID → SHIPPED` or `CANCELLED` (restocks), transitions enforced |
| *Bonus:* concurrent purchases | Atomic conditional stock update + row locks, tested with 10 simultaneous buyers |
| *Bonus:* transactions | Checkout, add to cart, status changes with restocking |
| *Bonus:* server-side prices | The client sends only ids, quantities and contact details |

## Tech stack

| Layer      | Technology                                   |
|------------|----------------------------------------------|
| Frontend   | React 19, Vite, TypeScript, TanStack Query, React Router |
| Backend    | Node.js, TypeScript, Express 5               |
| Database   | PostgreSQL 17 (Docker)                       |
| ORM        | Prisma 7 (migrations + seed)                 |
| Validation | Zod                                          |
| Tests      | Vitest, Supertest                            |
| CI/CD      | GitHub Actions                               |
| Tooling    | pnpm workspaces                              |

## Prerequisites

- **Node.js 22+** (the project uses 26; with nvm, run `nvm use`)
- **pnpm** (`corepack enable` sets up the version pinned in `package.json`)
- **Docker Desktop** (runs PostgreSQL)

## Running the backend

All commands run from the project root.

```bash
# 1. Install dependencies (this also generates the Prisma client)
pnpm install

# 2. Create the environment file
cp apps/api/.env.example apps/api/.env

# 3. Start PostgreSQL
pnpm db:up

# 4. Create the tables
pnpm db:deploy

# 5. Insert sample products
pnpm db:seed

# 6. Start the API (restarts automatically when files change)
pnpm dev:api
```

The API runs at **http://localhost:3000**. To check it:

```bash
curl http://localhost:3000/health
# {"status":"ok"}
```

To stop the database, run `pnpm db:down`. The data stays in a Docker volume.

## Running the frontend

With the API running, open a second terminal:

```bash
pnpm dev:web
```

Open **http://localhost:5173**. Vite forwards every `/api/*` and `/images/*` request to the backend on port 3000, so no CORS setup is needed.

To start the API and the frontend together in one terminal, run `pnpm dev`.

### Pages

| Path | Page |
|------|------|
| `/` | Product catalog. "Add to cart" opens a toast; the cart icon opens the cart panel. |
| `/checkout` | Name and email form next to the order summary. Validated in the browser and again on the server. |
| `/orders/:orderId` | Order confirmation: order number, status, items and totals. Safe to reload or bookmark. |

If an item sells out while the visitor is on the checkout page, placing the order shows which items are short and how many are left, with a button to update the cart. Nothing is charged or reserved in that case.

### Useful commands

| Command                                  | What it does                                   |
|------------------------------------------|------------------------------------------------|
| `pnpm dev`                               | Start the API and the frontend together        |
| `pnpm dev:api`                           | Start the API in watch mode                    |
| `pnpm dev:web`                           | Start the frontend (http://localhost:5173)     |
| `pnpm db:up` / `pnpm db:down`            | Start / stop PostgreSQL                        |
| `pnpm db:deploy`                         | Apply all migrations                           |
| `pnpm db:migrate`                        | Create a new migration after editing the schema |
| `pnpm db:seed`                           | Insert or update sample products (safe to run again) |
| `pnpm db:studio`                         | Open Prisma Studio to browse the data          |
| `pnpm test`                              | Run all tests (needs the database running)     |
| `pnpm typecheck`                         | Type-check the API and the frontend            |
| `pnpm build`                             | Build the API (`apps/api/dist`) and the frontend (`apps/web/dist`) |

## API

| Method | Endpoint             | Description          |
|--------|----------------------|----------------------|
| GET    | `/health`            | API and database check |
| GET    | `/api/products`      | List all products    |
| GET    | `/api/products/:id`  | Get one product (404 if it doesn't exist) |
| GET    | `/images/products/*` | Product image files  |
| GET    | `/api/cart`          | The visitor's cart with items, subtotal, shipping and total (empty if they have none) |
| POST   | `/api/cart/items`    | Add to cart `{ productId, quantity? }` (adds to the existing quantity; default 1) |
| PUT    | `/api/cart/items/:productId` | Set the exact quantity `{ quantity }` (`0` removes the item) |
| DELETE | `/api/cart/items/:productId` | Remove one product |
| DELETE | `/api/cart/items`    | Empty the cart |
| POST   | `/api/orders`        | Place an order from the visitor's cart `{ customerName, customerEmail }` → 201 |
| GET    | `/api/orders/:orderId` | Get an order with its items and totals |
| PATCH  | `/api/orders/:orderId/status` | Change the status `{ status }` (see order statuses below) |

The cart endpoints and `POST /api/orders` work on the **visitor's own cart**, identified by the `cart_id` cookie, so no cart id appears in the URL.

Successful responses look like `{ "data": ... }`. Errors look like
`{ "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": { ... } } }`.

| Status | When |
|--------|------|
| 400 | Invalid input (`VALIDATION_ERROR`), malformed JSON (`INVALID_JSON`) or checkout with an empty cart (`CART_EMPTY`) |
| 404 | Unknown product, order or route (`PRODUCT_NOT_FOUND`, `ORDER_NOT_FOUND`, `ROUTE_NOT_FOUND`) |
| 409 | Not enough stock (`INSUFFICIENT_STOCK`), more than 99 of one product (`QUANTITY_LIMIT_EXCEEDED`) or a status change that isn't allowed (`INVALID_STATUS_TRANSITION`) |

## How it works

### Cart rules

- **One cart per visitor, stored in a cookie.** The cart id lives in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in production) that lasts 30 days and is renewed on every change. Page scripts can't read it, and the browser sends it automatically.
- **Carts are created lazily**, on the first add. Just visiting the shop creates nothing, so there are no empty carts in the database. If the cookie points to a cart that no longer exists, a new one is created on the next add.
- The client sends only product ids and quantities. **Prices always come from the database**, and totals are calculated on the server every time the cart is read.
- **Total = subtotal + shipping.** Shipping is $4.99, and free for orders of $50 or more (and for an empty cart).
- A cart can't hold more of a product than is in stock. Adding to the cart checks the new total quantity in the same transaction, so a rejected add leaves the cart unchanged.
- Stock is **not reserved** by the cart. It is checked again, and decremented, when the order is placed.



### Checkout

`POST /api/orders` runs in **one database transaction**, so either the whole order is placed or nothing changes:

1. **Lock the cart row** (`SELECT … FOR UPDATE`). If the same cart is submitted twice at once, the second request waits, then finds the cart empty and gets `CART_EMPTY`, so no duplicate order is created.
2. **Decrement stock atomically** for each item: `UPDATE products SET stock = stock - qty WHERE id = … AND stock >= qty`. If no row is updated, there isn't enough stock. Because the check and the decrement are one statement, two buyers can never both get the last item. Items are processed in product-id order, so concurrent checkouts lock rows in the same order and can't deadlock.
3. If any item is short, the transaction is **rolled back** and the response is `409 INSUFFICIENT_STOCK`, listing every short item with the quantity still available.
4. **Price the order from database prices**, with the same `calculateTotals()` the cart uses. The client sends only a name and an email; any other fields (prices, totals, items) are ignored.
5. **Save the order and a snapshot of each item** (name, unit price, quantity, line total), so later product changes never affect past orders.
6. **Empty the cart.**

The database adds a last line of defense with CHECK constraints: stock can't go negative, and `line_total = unit_price × quantity` and `total = subtotal + shipping` must hold.

### Order statuses

```
PENDING ──▶ PAID ──▶ SHIPPED
   │          │
   └──────────┴──▶ CANCELLED   (puts the items back in stock)
```

New orders start as `PENDING`. `SHIPPED` and `CANCELLED` are final, and any other change returns `409 INVALID_STATUS_TRANSITION` with the allowed next statuses. The status change locks the order row, so cancelling twice at the same moment restocks only once.

`PATCH /api/orders/:orderId/status` stands in for what a payment provider and a warehouse system would do. It has no authentication, because user accounts are out of scope for this assignment.

## Tests

```bash
pnpm db:up    # tests need PostgreSQL running
pnpm test
```

The tests use a **separate database, `shop_test`**, which is created and migrated automatically on the first run. Your development data is never touched. Each test starts from an empty database.

- `tests/pricing.test.ts`: unit tests for subtotal, shipping and total
- `tests/products.test.ts`: product API
- `tests/cart.test.ts`: the cart cookie and the whole cart API (add, update, remove, clear, stock limits, validation, server-side prices)
- `tests/orders.test.ts`: checkout, rollback when stock runs out, server-side prices, price snapshots, order statuses and restocking
  - **concurrency:** 10 buyers check out the last 5 items at the same moment, and exactly 5 orders are placed with stock ending at 0
  - **double submit:** the same cart checked out twice at once creates only one order
- `tests/order-status.test.ts`: unit tests for the allowed status transitions

To use a different test database, set `TEST_DATABASE_URL`.

### CI/CD

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every pull request and every push to `main`:

1. **Typecheck, test and build.** Installs dependencies from the lockfile, starts PostgreSQL 17 as a service, type-checks both apps, runs all tests, builds both apps, and checks that the migrations and seed work on a fresh database.
2. **Package release build** (only on `main`, after step 1 passes). Builds the API and the frontend and uploads them as a downloadable artifact, ready to deploy.

The same checks can be run locally with `pnpm typecheck`, `pnpm test` and `pnpm build`.

### Environment variables (`apps/api/.env`)

| Variable       | Default                                                   |
|----------------|-----------------------------------------------------------|
| `NODE_ENV`     | `development`                                             |
| `PORT`         | `3000`                                                    |
| `DATABASE_URL` | `postgresql://shop:shop@localhost:5432/shop?schema=public` |

## Project structure

```
mini-ecommerce/
├── apps/
│   ├── web/                       # React frontend
│   │   ├── src/api/               # fetch client + API types
│   │   ├── src/pages/             # shop, checkout, order confirmation
│   │   ├── src/components/        # product card, cart panel, checkout form, ...
│   │   ├── src/hooks/             # data fetching and mutations (TanStack Query), debouncing
│   │   ├── src/toast/             # toast notifications
│   │   ├── src/lib/               # money formatting, form validation
│   │   ├── src/styles/            # CSS, one file per feature + design tokens
│   │   └── vite.config.ts         # dev server + /api proxy
│   └── api/
│       ├── prisma/
│       │   ├── schema.prisma      # data model
│       │   ├── migrations/        # SQL migrations (committed)
│       │   └── seed.ts            # sample products
│       ├── public/images/         # product photos (served at /images/*)
│       ├── src/
│       │   ├── config/env.ts      # environment validation
│       │   ├── routes/            # HTTP endpoints (validate input, call services)
│       │   ├── services/          # business logic: cart, orders, pricing, status rules
│       │   ├── middleware/        # error handler
│       │   ├── lib/               # Prisma client, errors, validation, cart cookie
│       │   ├── app.ts             # Express app
│       │   └── server.ts          # entry point
│       ├── tests/                 # unit + API tests
│       └── prisma.config.ts
├── docker-compose.yml
└── pnpm-workspace.yaml
```

## Data model

```
products ──< cart_items >── carts
    │
    └──────< order_items >── orders
```

| Table         | Purpose                                                        |
|---------------|----------------------------------------------------------------|
| `products`    | Catalog: name, price, stock                                    |
| `carts`       | Anonymous cart, identified by a UUID                           |
| `cart_items`  | Products in a cart and their quantity                          |
| `orders`      | Placed orders: customer, totals, status                        |
| `order_items` | Copy of each product's name and price at the time of purchase  |

## Design decisions

- **No user accounts.** The assignment doesn't require authentication. Carts are anonymous and identified by a cookie; orders store the customer's name and email. A `userId` could be added later.
- **Money is stored as integer cents** (`8999` = $89.99) to avoid floating-point rounding errors.
- **Order items store a copy of the product's name and price**, so later price changes don't affect past orders.
- **The database enforces the business rules** with CHECK constraints: stock can't go negative, quantities must be positive, and order totals must add up. These hold even if the application code has a bug.
- **Cart and order IDs are UUIDs**, because without login a sequential ID would be easy to guess. The cart id is never in a URL: it travels in an `httpOnly` cookie.
- **A product that has been ordered can't be deleted** (`ON DELETE RESTRICT`), which protects order history.
- **Product images are files on the backend, and the database stores only their URL** (`products.image_url`). The API serves them at `/images/products/*`. Storing image bytes in the database would bloat it and slow every request; in production the same column could point to S3 or a CDN without code changes.
- **Product photos are free-license (Unsplash License).** See [apps/api/IMAGE_CREDITS.md](apps/api/IMAGE_CREDITS.md).

## Trade-offs and next steps

- **Payments** are out of scope. A real shop would take payment through a provider such as Stripe and mark the order `PAID` from its webhook.
- **The status endpoint has no authentication**, because user accounts are out of scope. In production it would be limited to staff, with an admin page.
- **Stock is reserved only at checkout**, so an item can sell out while it sits in a cart. The checkout page explains this clearly when it happens.
- **Frontend and end-to-end tests** are the next step: component tests with React Testing Library and a Playwright test of the full flow.
- **Idempotency keys** for `POST /api/orders`, and a scheduled job to delete carts unused for 30 days.
