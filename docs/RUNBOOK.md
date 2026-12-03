# Operations Runbook

## Health

- API: `GET /health`
- Production startup requires MongoDB connectivity and validated environment variables.
- A disconnected database returns HTTP 503 with `status: DEGRADED`.

## Reservation Recovery

Expired checkout locks are reconciled every 60 seconds. Reconciliation restores stock for orders still in `PENDING_PAYMENT` and marks the lock released. Check Pino logs for `Reconciled expired inventory locks` and `Expired inventory lock reconciliation failed`.

## Webhooks

Razorpay requests must verify the `x-razorpay-signature` header over the raw request body. Composite event keys (`event:event-entity-id`) are recorded and ignored on replay. If a webhook is delayed or rejected, check API logs and the order status before any manual correction.

## Razorpay Test-Mode Run

Use Razorpay **test mode** credentials to exercise the full checkout, settlement, refund, and webhook flow without moving real money.

1. **Keys.** Generate a Test Key ID / Key Secret from the Razorpay dashboard (Settings → API Keys) and set them on the API service: `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`. When these hold real test values the gateway makes live Razorpay API calls; when left at the `rzp_test_placeholder_*` defaults, outbound order/refund calls are stubbed. Webhook verification is disabled until `RAZORPAY_WEBHOOK_SECRET` is configured.
2. **Checkout.** Sign in as a renter, add an item to the cart, and complete checkout. Razorpay's hosted Checkout opens with the server-issued `keyId`; pay with a test method (for example test UPI or card `4111 1111 1111 1111`). The signature is verified server-side and the order moves to `PENDING_KYC`.
3. **Webhook (optional).** In the Razorpay dashboard add a webhook for `payment.captured`, `payment.failed`, and `refund.processed` pointing at `https://<api-host>/api/v1/payments/webhook`, then copy its signing secret into `RAZORPAY_WEBHOOK_SECRET`. Events are verified over the raw body and de-duplicated by event ID. If this setting is unset, the endpoint responds with HTTP 503; it never accepts an unverified event.
4. **Refund.** As an Admin, call `POST /api/v1/orders/admin/:id/refund` (omit `amountPaise` for a full refund, or supply a partial amount) and confirm the refund record plus the appended ledger entry via `GET /api/v1/orders/admin/:id/payments`.
5. **Automated coverage.** `npm run test --workspace=@rentease/api` runs `tests/phase5.test.ts`, which exercises signature failure, duplicate webhooks, amount tampering, payment failure releasing stock, and late webhooks after cancellation using the stubbed gateway with real HMAC signatures.

## Database

- Catalog: `cityId + status + category`
- Vendor dashboard: `vendorId + status`
- Orders: `renterId + createdAt`, `status + createdAt`, `items.vendorId + status + createdAt`
- Locks: `expiresAt + released`
- Audit: `entityType + entityId + createdAt`

Use MongoDB Atlas continuous backups and run a restore test before launch.

## Local Demo Data

The API seed script can create four demo accounts, an approved Jaipur vendor, and seven active catalog items. It only runs when `DEMO_SEED=true` and the product collection is empty. If any product already exists, it makes no demo-data changes. Seed records use insert-only upserts, so existing users, cities, vendor profiles, and products are not overwritten. Demo seeding is refused when `NODE_ENV=production`.

Run only against a local or disposable development database. Newly created demo accounts use the password supplied through `DEMO_PASSWORD`; existing records are left unchanged. Never point this command at a production database.

```powershell
$env:DEMO_SEED = 'true'
$env:DEMO_PASSWORD = '<local-only demo password>'
npm run seed --workspace=@rentease/api
```

Demo account emails use the reserved `.test` domain (`demo.vendor@rentease.test`, `riya.mehta@rentease.test`, `kabir.joshi@rentease.test`, and `ananya.rao@rentease.test`).

## Admin Account Bootstrap

The admin bootstrap script has no default credentials. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` only in a trusted environment or secret manager before running `npm run seed:admin --workspace=@rentease/api`. The password must be a strong, unique passphrase of 16 to 72 UTF-8 bytes; the script hashes it with bcrypt and never logs it. Do not place credentials in source control or shared example files.

The script creates an account only when the email is unused. If it already belongs to an admin, the script makes no changes; if it belongs to a non-admin, the script exits with an error. It does not reset existing passwords, so use the established account-recovery or credential-rotation process for existing accounts.

## Render Deployment

The `render.yaml` Blueprint uses the repository root so npm can access the root lockfile and workspaces.

- Build command: `npm ci --include=dev && npm run build --workspace=@rentease/api`
- Start command: `npm run start --workspace=@rentease/api`

The API build script builds `@rentease/shared` before compiling the API. Keep the TypeScript and `@types/*` development dependencies installed during the build; `--include=dev` ensures this even if `NODE_ENV=production` is configured for the service.

Set these keys in the Render Dashboard for the API service. The Blueprint declares secrets with `sync: false`, so add their values in Render; never commit production values:

| Key                     | Production requirement                                                                                    |
| :---------------------- | :-------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`           | A valid, reachable MongoDB URI; do not use a placeholder hostname or credentials.                         |
| `CORS_ORIGIN`           | The exact frontend origin, such as `https://rent-ease.example.com`, with no path or trailing slash.       |
| `JWT_ACCESS_SECRET`     | A unique secret of at least 32 characters; must not start with `dev_` or contain `placeholder`.           |
| `JWT_REFRESH_SECRET`    | A different unique secret of at least 32 characters; must not start with `dev_` or contain `placeholder`. |
| `COOKIE_SECRET`         | A unique secret of at least 32 characters; must not start with `dev_` or contain `placeholder`.           |
| `CLOUDINARY_CLOUD_NAME` | Your non-example Cloudinary cloud name.                                                                   |
| `CLOUDINARY_API_KEY`    | Your non-placeholder Cloudinary API key.                                                                  |
| `CLOUDINARY_API_SECRET` | Your non-placeholder Cloudinary API secret.                                                               |
| `RAZORPAY_KEY_ID`       | A non-placeholder key ID for the configured payment account.                                              |
| `RAZORPAY_KEY_SECRET`   | The matching non-placeholder Razorpay key secret.                                                         |

`RAZORPAY_WEBHOOK_SECRET` and `GOOGLE_CLIENT_ID` are optional and are intentionally not declared in the Blueprint; add either in the Render Dashboard only when enabling that integration. Non-empty values containing `placeholder` are rejected. Without the webhook secret, the webhook endpoint responds with HTTP 503; without the Google client ID, Google sign-in responds with HTTP 503.

`NODE_ENV=production` is set by the Blueprint. Missing values and empty strings are rejected for the required production keys, while those two integration settings may be omitted. The startup error lists variable names and validation reasons only; it never prints configured values. `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, rate limits, commission, KYC window, and reservation TTL have safe schema defaults and can be overridden separately if needed.

## Vercel Frontend Deployment

Create a separate Vercel project for the web app with these settings:

- Framework preset: **Next.js**
- Root Directory: `apps/web`
- Enable **Include source files outside of the Root Directory in the Build Step** so the workspace package is available.
- Install Command: `cd ../.. && npm ci --include=dev`
- Build Command: `cd ../.. && npm run build --workspace=@rentease/web`

The web workspace's `prebuild` script compiles `@rentease/shared` before `next build`. The Next.js config also lists the workspace package in `transpilePackages` for Turbopack.

Set the Vercel environment variable `NEXT_PUBLIC_API_URL` to the deployed API origin with the API prefix, for example `https://<api-host>/api/v1` (no trailing slash). The web client also normalizes an origin-only value and removes duplicate `/api/v1` suffixes, but the versioned URL is the recommended setting. Because this variable is embedded in the frontend build, redeploy the Vercel project after changing it.
