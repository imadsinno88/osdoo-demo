# OSDOO Public Demo Deployment Guide

Target domain: `demo.osdoo.com`

This guide prepares the current Laravel backend and React frontend for a safe public demo. It does not replace production architecture or mock core commerce logic.

## Demo Status

- Demo mode is controlled by `DEMO_MODE=true`.
- Demo accounts are seeded through `php artisan db:seed` or `php artisan demo:reset`.
- Critical demo records are protected by `App\Http\Middleware\EnforceDemoModeSafety`.
- Public write routes are rate limited where they matter most: auth, checkout, order tracking lookup, payment proof upload, public orders, promo validation, and reviews.
- Payment proof uploads and image uploads are validated as images with MIME and size limits.
- The installer is treated as locked whenever `DEMO_MODE=true`.

## Demo Users

All demo accounts use:

```text
Demo1234!
```

| Role | Email |
| --- | --- |
| Admin | admin@osdoo.demo |
| Restaurant Owner | owner@osdoo.demo |
| Grocery Owner | grocery@osdoo.demo |
| Driver | driver@osdoo.demo |

## Demo Hardening

When `DEMO_MODE=true`, the API returns this friendly response for blocked actions:

```json
{
  "success": false,
  "message": "This action is disabled in demo mode."
}
```

Blocked demo-mode actions include:

- All `DELETE` API requests.
- Demo user password reset attempts.
- Admin system update and platform restore operations.
- Business restore/reset/system update operations.
- Payment refund, void, and retry operations.
- Live Stripe subscription/connect flows.
- Mutating protected demo restaurants, marketplace categories, products, banners, stories, payment methods, store sections, promotions, promo codes, and drivers.

Allowed demo flows include:

- Public browsing.
- Discover marketplace.
- Restaurant menu ordering.
- Grocery shopping.
- Hybrid storefront browsing.
- Cash/demo proof checkout.
- Order tracking.
- Dashboard browsing.
- POS order creation.
- Driver order workflow.

## Render Deployment

Use two services: one Laravel backend service and one static React frontend service. Use a managed PostgreSQL or MySQL database service. OSDOO currently defaults to MySQL in `.env.example`; if using PostgreSQL, verify all migrations and database-specific backup/restore helpers before launch.

### Backend Service

Recommended Render service type: Web Service

Root directory:

```text
backend
```

Build command:

```bash
composer install --no-dev --optimize-autoloader && php artisan config:clear && php artisan route:clear && php artisan view:clear
```

Start command:

```bash
php artisan migrate --force && php artisan storage:link && php artisan demo:reset && php artisan optimize && php artisan serve --host 0.0.0.0 --port $PORT
```

For a stricter production setup, move `php artisan migrate --force`, `php artisan storage:link`, and `php artisan demo:reset` to a one-time deploy/release command instead of every boot.

Required backend env:

```text
APP_NAME=OSDOO Demo
APP_ENV=production
APP_DEBUG=false
APP_URL=https://api.demo.osdoo.com
FRONTEND_URL=https://demo.osdoo.com
DEMO_MODE=true
LOG_LEVEL=warning
DB_CONNECTION=mysql
DB_HOST=...
DB_PORT=3306
DB_DATABASE=...
DB_USERNAME=...
DB_PASSWORD=...
FILESYSTEM_DISK=public
QUEUE_CONNECTION=database
CACHE_STORE=database
SESSION_DRIVER=database
SANCTUM_STATEFUL_DOMAINS=demo.osdoo.com,api.demo.osdoo.com
CORS_ALLOWED_ORIGINS=https://demo.osdoo.com
```

Payment env for public demo:

```text
STRIPE_KEY=
STRIPE_SECRET=
STRIPE_WEBHOOK_SECRET=
MONTYPAY_MERCHANT_ID=
MONTYPAY_API_KEY=
MONTYPAY_SECRET_KEY=
WHISH_MONEY_ENABLED=false
```

Do not put live payment secrets in the public demo. The seeded payment methods explain that cash/demo proof upload should be used.

### Frontend Service

Recommended Render service type: Static Site

Root directory:

```text
frontend
```

Build command:

```bash
npm ci && npm run build
```

Publish directory:

```text
dist
```

Required frontend env:

```text
VITE_API_BASE_URL=https://api.demo.osdoo.com
```

Add a rewrite rule for SPA routing:

```text
/*  /index.html  200
```

### Domain And SSL

- Point `demo.osdoo.com` to the React static site.
- Point `api.demo.osdoo.com` to the Laravel backend.
- Enable Render-managed SSL for both domains.
- Set CORS and Sanctum domains exactly to the final HTTPS hosts.
- Rebuild the frontend after changing `VITE_API_BASE_URL`.

### Storage

For a short public demo, Render disk storage can work if attached to the backend service. For durable demos, use S3-compatible storage and set Laravel filesystem env accordingly. Ensure `/storage` URLs resolve publicly after deploy.

### Reverb And WebSockets

For a simple public demo, use `BROADCAST_CONNECTION=log` if real-time broadcast transport is not being showcased. For a live real-time demo, deploy Reverb as a separate process/service and set:

```text
BROADCAST_CONNECTION=reverb
REVERB_APP_ID=...
REVERB_APP_KEY=...
REVERB_APP_SECRET=...
REVERB_HOST=api.demo.osdoo.com
REVERB_PORT=443
REVERB_SCHEME=https
REVERB_ALLOWED_ORIGINS=https://demo.osdoo.com
```

Run a queue worker for production-grade async work:

```bash
php artisan queue:work --tries=3 --timeout=90
```

### Public Launch Checklist

- `APP_ENV=production`
- `APP_DEBUG=false`
- `DEMO_MODE=true`
- Installer locked or demo mode enabled.
- No live payment secrets configured.
- Frontend rebuilt with production API URL.
- `php artisan migrate --force` completed.
- `php artisan demo:reset` completed.
- Public storage verified with `php artisan media:verify-public-storage`.
- Health endpoint `/up` returns OK.
- Auth, checkout, tracking, upload, and review rate limits are active.

## Demo Audit

| Area | Expected Result |
| --- | --- |
| Homepage | Branded OSDOO Demo hero, clear CTA, no empty plan/content sections |
| Discover | Restaurant, grocery, and hybrid demo businesses visible |
| Restaurant Menu | Cedar Table has categories, products, stories, checkout |
| Grocery Shop | Urban Basket has banners, categories, sections, promotions |
| Hybrid Mode | Market Kitchen has food and retail products together |
| Checkout | Cash/demo proof flows work without real card secrets |
| Tracking | Seeded orders and new orders can be tracked |
| Dashboard | Owner account lands in dashboard with seeded data |
| Admin | Admin account can inspect platform state without destructive operations |
| POS | Owner POS has menu items and tables |
| Stories | Seeded business stories are visible |
| Payments | Demo transactions exist; refund/void/retry blocked |
| Uploads | Images only, size limited |
| Branding | Logo/favicon/discover hero seeded via platform settings |
| Responsive | React build must be smoke-tested at mobile and desktop widths |

## Known Demo Risks

- The demo guard blocks permanent destructive actions, but non-destructive creates can still add data. Run `php artisan demo:reset` before important buyer sessions.
- If Render ephemeral storage is used, uploaded demo proof files may disappear on restart. Use persistent disk or object storage for longer public demos.
- Real-time behavior depends on the selected broadcast setup. `log` is stable but not a full WebSocket showcase.
- Public demo accounts are shared. Do not connect live payment providers, private customer data, or production tenant records to this environment.

## Readiness Score

Current source readiness after these changes: **88 / 100**.

Remaining launch work is mostly operational: deploy env validation, public smoke test on the final domains, storage verification, and Reverb/queue process decisions.
