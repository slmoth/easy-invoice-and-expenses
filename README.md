# Easy Invoice & Expenses

A lightweight, mobile-first invoicing and expense-tracking app for a small
business with on-the-road salesmen — built to replace QuickBooks
Online/Zoho Books for invoicing and expense tracking specifically, without
the inventory, bank-feed, or general-ledger bookkeeping overhead those tools
carry.

## Why this stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js 14 (App Router, TypeScript) | One deployable for both the UI and the API (route handlers) — no separate backend service to host, patch, or pay for. Server components keep the mobile UI lightweight. |
| Database | PostgreSQL | Relational integrity matters here (invoice line items, commission attribution, pricing rules referencing each other) — this is not a document-shaped problem. |
| ORM | Prisma | Type-safe queries and migrations; schema in `prisma/schema.prisma` doubles as the data-model documentation. |
| Auth | NextAuth (Auth.js) v4, Credentials provider, bcrypt, JWT sessions | 5-10 total users at this scale — a managed identity service (Azure AD B2C / Entra External ID) would add cost and setup complexity for no real benefit. Self-hosted credential auth with hashed passwords is standard and sufficient here. Sessions are 12-hour JWTs (no DB session table needed), which also keeps hosting cheap (see below). |
| PDF generation | `@react-pdf/renderer` | Renders PDFs in-process from React components — no headless Chrome/Puppeteer to run, which would need much more memory than this app otherwise requires. |
| Hosting | Azure Container Apps (or App Service — see below) | Container Apps can scale to zero between uses, which matters a lot at "a few hundred invoices/month" scale. |

Everything runs as a single Docker image (`Dockerfile`, Next.js
`output: "standalone"`), so it deploys the same way to Container Apps, App
Service, or any other container host.

## Role-based access control — enforced server-side, not just hidden in the UI

Every API route under `src/app/api/**` calls `requireUser()` or
`requireAdmin()` (`src/lib/rbac.ts`) before touching the database. The UI
(`src/middleware.ts`, `src/components/NavBar.tsx`) also hides admin-only
navigation from salesmen, but that's cosmetic — the actual boundary is in
the API layer, so a salesman hitting `/api/invoices/<someone-else's-id>`
directly gets a 404, not data. Specifically:

- **Invoice visibility**: `GET /api/invoices` and `GET /api/invoices/[id]`
  force `createdByUserId = <session user>` for salesmen, ignoring any
  `salesmanId` query param a client sends. Admins can filter by any
  salesman.
- **Invoice attribution**: `createdByUserId` is set once, server-side, from
  the session at creation (`src/lib/invoiceService.ts`) and is never
  accepted from the request body — a salesman cannot claim someone else's
  invoice or hide their own. `salesmanId` (the commission-attribution field)
  starts equal to `createdByUserId` and can only be changed via the
  admin-only `PATCH /api/invoices/[id]` route, which also writes an
  `AuditLog` row so reassignments are traceable.
- **Editing**: `PATCH /api/invoices/[id]` is admin-only outright — salesmen
  can create and view, never edit or delete, which is what keeps the
  commission record trustworthy.
- **Pricing data**: salesmen never receive item cost or markup percentage
  over the API. `GET /api/items` returns only `{id, sku, name, unit}` for a
  salesman session (cost is stripped server-side, not just hidden by the
  UI); computed prices come from a separate endpoint,
  `GET /api/customers/[id]/pricing`, that returns only the final per-item
  price for that customer's PAN.
- **Expenses, reports, settings (items, categories, pricing, tax
  jurisdictions, customers, users)**: every route is `requireAdmin()`-gated;
  there is no salesman-reachable code path to any of it.

## The pricing engine and price overrides

Every customer is assigned one **PAN** (`Pan` model — whatever PAN numbering
scheme the business already uses, e.g. "01"–"12"; managed on the `/pricing`
page). Every `Item` belongs to one `Category` (e.g. "Beverages", "Snacks";
managed on `/categories`). The markup percentage lives on the
**(PAN, Category)** pair — `PanCategoryMarkup.markupPercent` — not on the
item itself, so a $10-cost item in a category with a 60% markup for PAN 04
bills at $16 for any customer on PAN 04, and a brand-new item prices
correctly the moment it's given a category, with no per-item pricing setup
required. Selecting a customer on the invoice form fetches
`{itemId: computedPrice}` for their PAN (`src/lib/pricing.ts`,
`computeAllPricesForCustomer`) and pre-fills every line. The `/pricing` page
renders this as a PAN × Category grid — the thing you actually fill in as an
admin.

**Price override policy (per your decision):** salesmen *can* override an
auto-computed price when creating an invoice — full flexibility in the
field — but any line where the billed price differs from the computed
PAN/category price sets `overridden` on that line and `needsReview` on the
invoice (`src/lib/invoiceService.ts`). The **Price Review** admin page
(`/review`) lists every flagged invoice with exactly which lines deviated
and by how much, so nothing overridden goes unnoticed even though nothing
blocks it. If you later want to tighten this (e.g. cap salesman discounts to
a max %, or lock the field entirely), that logic lives in one place:
`buildLineItemsData()` in `src/lib/invoiceService.ts`.

## Sales tax

Tax is jurisdiction-based, not a flat rate: a `TaxJurisdiction` is a
(state, county) pair with its own `stateRate` and `countyRate` (county is
nullable for a flat state-wide rate — e.g. Pennsylvania is seeded flat while
Ohio counties each get their own add-on rate). Every `Customer` is assigned
one jurisdiction (`/customers`), managed on the admin `/tax-jurisdictions`
page. Every `Item` has a `taxable` flag (`/items`) for sales-tax-exempt
items — most items are taxable by default.

At invoice time (`buildLineItemsData()`, same "always recompute" policy as
pricing), the taxable line subtotal is taxed at the customer's jurisdiction
rate, with state and county tax computed and stored as separate amounts
(`stateTaxAmount`, `countyTaxAmount`) — shown as separate lines on the
invoice, the PDF, and the **Sales Tax by County** report
(`/reports/sales-tax`), since state and county tax are typically remitted to
different authorities. A customer with no jurisdiction assigned can't be
invoiced for taxable items — same "don't guess" policy as an unset PAN
markup — surfaced as a clear error rather than silently charging 0% tax.

## What's scaffolded vs. what's a stub

Fully implemented: auth, all RBAC boundaries described above, the pricing
engine, jurisdiction-based sales tax (state + county, see above), invoice
creation (mobile-optimized picker UI), invoice list/detail with filtering,
PDF generation, expense tracking + reports, the commission report, the
sales-tax-by-county report, the price-review queue, and admin
user/customer/item management.

One deliberate gap: the invoice **detail** page lets an admin change status,
notes, and reassign the salesman, but does not yet expose a UI for editing
line items/prices on an *existing* invoice (the API supports it —
`PATCH /api/invoices/[id]` accepts a full `lineItems` replacement — there's
just no form wired to it yet). Reuse the line-item builder from
`src/app/(app)/invoices/new/page.tsx` if you want to add that.

## Local development

```bash
cp .env.example .env        # fill in DATABASE_URL, NEXTAUTH_SECRET (openssl rand -base64 32)
docker compose up -d        # local Postgres on :5432
npm install
npm run prisma:migrate      # creates tables
npm run prisma:seed         # 2 admins, 3 salesmen, sample customers/items/pricing
npm run dev
```

Seeded logins (see `prisma/seed.ts`), all with password `ChangeMe123!`:
`admin1@example.com`, `admin2@example.com` (admins), `sam@example.com`,
`sara@example.com`, `sal@example.com` (salesmen). Change these before any
real use.

## Deploying to Azure

### Option A — Azure Container Apps (recommended)

Container Apps can scale to zero, which is the main lever for keeping cost
down at low invoice volume — see cost estimate below. Cold start after idle
is a few seconds, which is a fine trade-off for a few-hundred-invoices/month
tool that isn't hit continuously.

```bash
az login
az group create -n rg-easy-invoice -l eastus

# Container registry
az acr create -n <uniqueacrname> -g rg-easy-invoice --sku Basic --admin-enabled true
az acr build --registry <uniqueacrname> --image easy-invoice:latest .

# Managed Postgres (Burstable B1ms — cheapest tier that works well with Prisma)
az postgres flexible-server create \
  --name <unique-pg-name> --resource-group rg-easy-invoice \
  --location eastus --sku-name Standard_B1ms --tier Burstable \
  --storage-size 32 --version 16 \
  --admin-user invoiceadmin --admin-password '<strong-password>' \
  --public-access 0.0.0.0
az postgres flexible-server db create --resource-group rg-easy-invoice \
  --server-name <unique-pg-name> --database-name invoicing

# Container Apps environment + app
az containerapp env create -n easy-invoice-env -g rg-easy-invoice -l eastus
az containerapp create \
  --name easy-invoice-app --resource-group rg-easy-invoice \
  --environment easy-invoice-env \
  --image <uniqueacrname>.azurecr.io/easy-invoice:latest \
  --registry-server <uniqueacrname>.azurecr.io \
  --target-port 3000 --ingress external \
  --min-replicas 0 --max-replicas 2 --cpu 0.5 --memory 1.0Gi \
  --env-vars \
    "DATABASE_URL=postgresql://invoiceadmin:<strong-password>@<unique-pg-name>.postgres.database.azure.com:5432/invoicing?sslmode=require" \
    "NEXTAUTH_SECRET=<openssl rand -base64 32>" \
    "NEXTAUTH_URL=https://<app-fqdn-from-previous-output>"

# Run migrations against the Azure DB once (from your machine, pointing DATABASE_URL at it)
DATABASE_URL="postgresql://...same as above..." npm run prisma:deploy
DATABASE_URL="postgresql://...same as above..." npm run prisma:seed   # optional
```

A starting-point Bicep template equivalent to the above is in
`infra/main.bicep` (with `azure.yaml` for `azd up` if you use the Azure
Developer CLI) — review it and run
`az deployment group what-if` before applying, since it hasn't been
deployed/tested against a live subscription.

### Option B — Azure App Service (simpler, no scale-to-zero)

If you'd rather not deal with Container Apps' cold starts at all, or want a
more traditional always-on setup:

```bash
az appservice plan create -n easy-invoice-plan -g rg-easy-invoice --is-linux --sku B1
az webapp create -n <unique-app-name> -g rg-easy-invoice \
  --plan easy-invoice-plan --deployment-container-image-name <uniqueacrname>.azurecr.io/easy-invoice:latest
az webapp config appsettings set -n <unique-app-name> -g rg-easy-invoice --settings \
  DATABASE_URL="..." NEXTAUTH_SECRET="..." NEXTAUTH_URL="https://<unique-app-name>.azurewebsites.net" WEBSITES_PORT=3000
```

Same Postgres setup as Option A.

## Azure cost estimate (2 admins, 3 salesmen, a few hundred invoices/month)

Prices are US East, list price, July 2026 — actual billing varies by region
and any credits/reservations you have; treat this as a planning estimate,
not a quote.

| Resource | Configuration | Approx. monthly cost |
|---|---|---|
| Compute — Container Apps | 0.5 vCPU / 1 GiB, scale-to-zero, min replicas 0 | **$0–10** (you only pay for active seconds; at this usage level, likely single-digit dollars) |
| *or* Compute — App Service | B1 (1 core / 1.75 GB), always on | **~$13** |
| Database | Azure Database for PostgreSQL Flexible Server, Burstable B1ms (1 vCore/2GB) + 32GB storage | **~$14–18** |
| Container Registry | Basic tier | **~$5** |
| Log Analytics | Pay-as-you-go, low volume | **~$1–3** |
| **Total (Container Apps path)** | | **≈ $20–35/month** |
| **Total (App Service path)** | | **≈ $30–40/month** |

**Cheapest viable configuration:** Container Apps with `min-replicas 0` +
Postgres Flexible Server Burstable B1ms is the floor here — likely
**$20–25/month** — with the only real trade-off being a few seconds of cold
start after periods of no invoice activity, which is a non-issue for a
"salesman opens the app to write an invoice" usage pattern. If you outgrow
the Burstable DB tier (unlikely at hundreds of invoices/month) the next step
up is General Purpose D2ds_v4, roughly 3-4x the DB cost.

Not included/needed at this scale: bank feed integrations, a CDN, a separate
Redis/cache layer, or a paid identity provider — this app deliberately has
none of those dependencies.

## Project structure

```
prisma/schema.prisma       Data model (Users, Customers, Pans, Categories,
                            Items, PanCategoryMarkup, TaxJurisdiction,
                            Invoices, InvoiceLineItems, Expenses, AuditLog)
prisma/seed.ts              Sample data for local/dev use
src/lib/                    auth.ts, rbac.ts, pricing.ts, invoiceService.ts,
                            invoicePdf.tsx, invoiceNumber.ts, audit.ts,
                            validation.ts (zod schemas), prisma.ts, apiClient.ts
src/app/api/**              REST-ish route handlers, all RBAC-checked server-side
src/app/(app)/**            Authenticated pages (invoices, customers, items,
                            categories, pricing, tax-jurisdictions, expenses,
                            reports, review, users)
src/app/login               Sign-in page
src/middleware.ts           Session gate + admin-route redirect (defense in depth)
Dockerfile, docker-compose.yml, infra/, azure.yaml   Deployment
```
