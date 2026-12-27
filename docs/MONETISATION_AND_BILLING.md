# Stage 5 — Monetisation, Pricing & Razorpay Billing Setup Guide

Career Ecosystem implements a database-backed monetisation system covering **Student**, **Company**, and **College** plans with India-first INR pricing, GST calculation, Razorpay payment verification, webhook deduplication, refunds, and Admin revenue analytics.

## 1. Database Migration
Apply the Stage 5 migration after `001_initial_schema.sql`, `002_rls_and_storage.sql`, and `003_seed_data.sql`:

- `database/migrations/004_monetisation.sql`
  - Extends `opportunities` with `is_featured`, `is_sponsored`, `sponsorship_label`, `listing_fee_inr`, `boost_expires_at`.
  - Creates `pricing_plans`, `billing_addons`, `billing_subscriptions`, `payment_orders`, `payment_webhook_events`, `invoices`, and `refund_records` with indexes, `updated_at` triggers, RLS policies, and default INR plan seeds.

When running locally without Supabase keys, `frontend/src/lib/server/store.ts` automatically loads the matching configurable seed defaults into `frontend/.ce-data/server-db.json`.

## 2. Subscription Tiers (Configurable in Database)
Prices are never hardcoded in UI components; Platform Admins can update prices, free trial durations, and active status via `/dashboard/admin` → **Revenue & Pricing** (`PATCH /api/admin/pricing`):

| Audience | Tier | Default Monthly | Default Annual | Default Trial |
|---|---|---:|---:|---:|
| Student | Free | ₹0 | ₹0 | — |
| Student | Premium | ₹299 | ₹2,499 | 14 days |
| Company | Starter | ₹4,999 | ₹49,990 | 14 days |
| Company | Growth | ₹14,999 | ₹149,990 | — |
| Company | Enterprise | ₹45,000 | ₹450,000 | — |
| College | Campus | ₹12,000 | ₹120,000 | — |
| College | Institution Pro | ₹28,000 | ₹280,000 | 14 days |
| College | Institution Enterprise | ₹55,000 | ₹550,000 | — |

Paid add-ons (`billing_addons`):
- **Featured Opportunity Boost** (Company, ₹2,499 / 30 days + GST, labeled `Featured`)
- **Sponsored Problem Exchange Challenge** (Company, ₹7,999 / 30 days + GST, labeled `Sponsored`)
- **Placement Analytics Package** (College, ₹9,999 / 180 days + GST)

## 3. Environment Variables (Razorpay Sandbox & Live Cutover)
Configure inside `frontend/.env.local` (never prefix secret keys with `NEXT_PUBLIC_`):

```env
RAZORPAY_MODE=sandbox_local       # sandbox_local | test | live
LIVE_PAYMENTS_ENABLED=false       # Keep false until full legal & sandbox sign-off
RAZORPAY_KEY_ID=                  # rzp_test_... or rzp_live_...
RAZORPAY_KEY_SECRET=              # Server-only HMAC signing secret
RAZORPAY_WEBHOOK_SECRET=          # Server-only webhook signature secret
GST_RATE_PCT=18
```

## 4. Billing & Revenue API Endpoints
| Endpoint | Auth | Purpose |
|---|---|---|
| `GET /api/billing/plans` | Public | Returns active configurable plans, add-ons, GST rate, and provider mode. |
| `GET /api/billing/me` | Authenticated | Returns caller's subscription, plan limits, orders, GST invoices, and refunds. |
| `POST /api/billing/orders` | `student`/`company`/`college` | Creates a server-priced order (ignores client price tampering, enforces audience role & idempotency key). |
| `POST /api/billing/verify` | Authenticated owner/admin | Verifies HMAC-SHA256 `razorpay_signature`, activates subscription/boost idempotently, and issues GST invoice. |
| `POST /api/billing/fail` | Authenticated owner/admin | Records failed payment attempts. |
| `POST /api/billing/cancel` | Authenticated owner/admin | Schedules period-end or immediate cancellation. |
| `POST /api/billing/renew` | Authenticated owner/admin | Processes sandbox recurring renewal success or `past_due` failure simulation. |
| `POST /api/billing/refund` | `admin` only (`403` others) | Records refund, marks order/invoice `refunded`, and logs audit trail. |
| `POST /api/billing/webhooks/razorpay` | HMAC-signed raw body | Validates `x-razorpay-signature`, deduplicates `x-razorpay-event-id`, handles capture/failure/refund/cancel events. |
| `GET /api/billing/invoices/[id]` | Owner/admin (`403` others) | Returns invoice JSON or printable HTML receipt (`?format=html`). |
| `GET /api/admin/revenue` | `admin` only (`403` others) | Real DB-computed live vs sandbox revenue, MRR, failures, refunds, plan distribution, growth, and webhook log. |
| `PATCH /api/admin/pricing` | `admin` only (`403` others) | Updates configurable `pricing_plans` entries and writes `ADMIN_PRICING_UPDATED` audit log. |

## 5. Security Controls
- Server-side price & GST calculation (`amount_paise = total_inr * 100`).
- Timing-safe HMAC-SHA256 verification on both checkout callbacks and raw webhook bodies.
- Idempotency enforced on order creation (`idempotency_key`), checkout activation (`order.status === "paid"`), and webhook delivery (`event_id`).
- Raw card numbers, CVVs, expiry dates, and UPI PINs are never collected or persisted.
- Role-restricted billing access (`student`, `company`, `college` cannot purchase cross-audience plans, issue refunds, edit pricing, or read admin revenue analytics).
- Live payment activation is blocked unless `LIVE_PAYMENTS_ENABLED=true`, `RAZORPAY_MODE=live`, and `rzp_live_` credentials are set.

## 6. Incomplete Items Before Live Payments
1. **Razorpay Merchant Account & Live Keys:** No live `rzp_test_` / `rzp_live_` keys are configured in `.env.local`; testing ran on the built-in `razorpay_sandbox_local` HMAC adapter.
2. **Webhook Endpoint Exposure:** Register `https://<your-domain>/api/billing/webhooks/razorpay` in the Razorpay Dashboard for `payment.captured`, `payment.failed`, `refund.processed`, `subscription.charged`, and `subscription.cancelled`.
3. **Legal / Tax Sign-Off:** Complete GST registration (SAC code, GSTIN display on invoices), terms of refund, RBI e-mandate compliance for recurring INR subscriptions, and privacy review before enabling `LIVE_PAYMENTS_ENABLED=true`.
4. **Live Supabase Migration:** Execute `database/migrations/004_monetisation.sql` against your remote Supabase PostgreSQL project once credentials are attached.
