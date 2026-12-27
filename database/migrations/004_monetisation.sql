-- Stage 5: Career Ecosystem Monetisation Schema, RLS & Configurable Seed Pricing
-- Preserves all Stage 1-4 tables cleanly. Run after 001_initial_schema.sql, 002_rls_and_storage.sql, 003_seed_data.sql.
-- Security: NEVER store raw card numbers, CVVs, expiry dates, or UPI PINs. Only provider reference IDs are persisted.

-- 1. Extend opportunities with transparent Featured / Sponsored listing fields
ALTER TABLE opportunities
    ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS is_sponsored BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS sponsorship_label VARCHAR(40),
    ADD COLUMN IF NOT EXISTS listing_fee_inr INTEGER NOT NULL DEFAULT 0 CHECK (listing_fee_inr >= 0),
    ADD COLUMN IF NOT EXISTS boost_expires_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_opportunities_featured ON opportunities(is_featured, is_sponsored) WHERE status = 'open';

-- 2. Configurable Pricing Plans catalog (single source of truth for prices, trials & limits)
CREATE TABLE IF NOT EXISTS pricing_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    audience VARCHAR(20) NOT NULL CHECK (audience IN ('student', 'company', 'college')),
    tier_name VARCHAR(80) NOT NULL,
    tagline VARCHAR(220) NOT NULL,
    monthly_price_inr INTEGER NOT NULL DEFAULT 0 CHECK (monthly_price_inr >= 0),
    annual_price_inr INTEGER NOT NULL DEFAULT 0 CHECK (annual_price_inr >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    trial_days INTEGER NOT NULL DEFAULT 0 CHECK (trial_days >= 0 AND trial_days <= 90),
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    limits_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pricing_plans_audience ON pricing_plans(audience, is_active, sort_order);

CREATE TRIGGER trg_pricing_plans_updated_at
BEFORE UPDATE ON pricing_plans
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Paid Add-on Packages (Company boosts, Sponsored Problem Exchange, College analytics packs)
CREATE TABLE IF NOT EXISTS billing_addons (
    key VARCHAR(64) PRIMARY KEY,
    audience VARCHAR(20) NOT NULL CHECK (audience IN ('company', 'college')),
    title VARCHAR(140) NOT NULL,
    description TEXT NOT NULL,
    price_inr INTEGER NOT NULL CHECK (price_inr >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    duration_days INTEGER NOT NULL DEFAULT 30 CHECK (duration_days > 0),
    sponsorship_label VARCHAR(40),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_billing_addons_updated_at
BEFORE UPDATE ON billing_addons
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. Multi-audience Billing Subscriptions (Student, Company, College)
CREATE TABLE IF NOT EXISTS billing_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    org_id UUID,
    org_name VARCHAR(200) NOT NULL,
    customer_type VARCHAR(20) NOT NULL CHECK (customer_type IN ('student', 'company', 'college')),
    plan_slug VARCHAR(64) NOT NULL REFERENCES pricing_plans(slug),
    plan_tier VARCHAR(80) NOT NULL,
    billing_cycle VARCHAR(20) NOT NULL CHECK (billing_cycle IN ('monthly', 'annual')),
    amount_inr INTEGER NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'trialing', 'past_due', 'cancelled', 'expired')),
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    trial_ends_at TIMESTAMPTZ,
    current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    current_period_end TIMESTAMPTZ NOT NULL,
    renewal_date DATE NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'razorpay_sandbox'
        CHECK (provider IN ('razorpay', 'razorpay_sandbox')),
    provider_subscription_id VARCHAR(120),
    is_demo_record BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_subs_user ON billing_subscriptions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_billing_subs_customer ON billing_subscriptions(customer_type, status);

CREATE TRIGGER trg_billing_subscriptions_updated_at
BEFORE UPDATE ON billing_subscriptions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Server-Created Payment Orders (no raw card/bank details stored)
CREATE TABLE IF NOT EXISTS payment_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id VARCHAR(120) NOT NULL UNIQUE,
    idempotency_key VARCHAR(160) NOT NULL UNIQUE,
    subscription_id UUID REFERENCES billing_subscriptions(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_type VARCHAR(20) NOT NULL CHECK (customer_type IN ('student', 'company', 'college')),
    purpose VARCHAR(40) NOT NULL
        CHECK (purpose IN ('subscription', 'featured_listing', 'sponsored_challenge', 'analytics_addon')),
    plan_slug VARCHAR(64) REFERENCES pricing_plans(slug),
    addon_key VARCHAR(64) REFERENCES billing_addons(key),
    opportunity_id UUID REFERENCES opportunities(id) ON DELETE SET NULL,
    billing_cycle VARCHAR(20) CHECK (billing_cycle IN ('monthly', 'annual')),
    description VARCHAR(240) NOT NULL,
    subtotal_inr INTEGER NOT NULL CHECK (subtotal_inr >= 0),
    gst_rate_pct INTEGER NOT NULL DEFAULT 18 CHECK (gst_rate_pct >= 0 AND gst_rate_pct <= 28),
    gst_inr INTEGER NOT NULL CHECK (gst_inr >= 0),
    total_inr INTEGER NOT NULL CHECK (total_inr >= 0),
    amount_paise INTEGER NOT NULL CHECK (amount_paise >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'created'
        CHECK (status IN ('created', 'paid', 'failed', 'refunded', 'cancelled')),
    provider VARCHAR(32) NOT NULL DEFAULT 'razorpay_sandbox'
        CHECK (provider IN ('razorpay', 'razorpay_sandbox')),
    provider_payment_id VARCHAR(120),
    provider_signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
    failure_reason TEXT,
    is_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_orders_user ON payment_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_orders_status ON payment_orders(status, is_sandbox);

CREATE TRIGGER trg_payment_orders_updated_at
BEFORE UPDATE ON payment_orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Webhook Deduplication Ledger (prevents replay / duplicate activation)
CREATE TABLE IF NOT EXISTS payment_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(160) NOT NULL UNIQUE,
    event_type VARCHAR(80) NOT NULL,
    provider VARCHAR(32) NOT NULL DEFAULT 'razorpay',
    signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
    payload_summary TEXT,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. GST-ready Invoice Records
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(64) NOT NULL UNIQUE,
    order_id VARCHAR(120) NOT NULL REFERENCES payment_orders(order_id) ON DELETE RESTRICT,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    customer_name VARCHAR(200) NOT NULL,
    customer_type VARCHAR(20) NOT NULL CHECK (customer_type IN ('student', 'company', 'college')),
    line_item VARCHAR(240) NOT NULL,
    subtotal_inr INTEGER NOT NULL CHECK (subtotal_inr >= 0),
    gst_rate_pct INTEGER NOT NULL DEFAULT 18,
    gst_inr INTEGER NOT NULL CHECK (gst_inr >= 0),
    total_inr INTEGER NOT NULL CHECK (total_inr >= 0),
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    status VARCHAR(20) NOT NULL DEFAULT 'paid' CHECK (status IN ('paid', 'refunded', 'void')),
    is_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id, issued_at DESC);

-- 8. Refund Tracking Records
CREATE TABLE IF NOT EXISTS refund_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    refund_id VARCHAR(120) NOT NULL UNIQUE,
    order_id VARCHAR(120) NOT NULL REFERENCES payment_orders(order_id) ON DELETE RESTRICT,
    payment_id VARCHAR(120),
    amount_inr INTEGER NOT NULL CHECK (amount_inr > 0),
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'processed'
        CHECK (status IN ('initiated', 'processed', 'failed')),
    requested_by VARCHAR(160) NOT NULL,
    is_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refund_records_order ON refund_records(order_id);

-- 9. Row Level Security Policies
ALTER TABLE pricing_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE billing_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE refund_records ENABLE ROW LEVEL SECURITY;

-- Public read access for active pricing plans and add-ons
CREATE POLICY pricing_plans_public_read ON pricing_plans
    FOR SELECT USING (is_active = TRUE OR current_app_role() = 'admin');
CREATE POLICY pricing_plans_admin_write ON pricing_plans
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY billing_addons_public_read ON billing_addons
    FOR SELECT USING (is_active = TRUE OR current_app_role() = 'admin');
CREATE POLICY billing_addons_admin_write ON billing_addons
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

-- Users view only their own billing records; admins view all; writes execute via server service role
CREATE POLICY billing_subs_read_own ON billing_subscriptions
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');
CREATE POLICY billing_subs_admin_manage ON billing_subscriptions
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY payment_orders_read_own ON payment_orders
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');
CREATE POLICY payment_orders_admin_manage ON payment_orders
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY invoices_read_own ON invoices
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');
CREATE POLICY invoices_admin_manage ON invoices
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY webhook_events_admin_only ON payment_webhook_events
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY refund_records_admin_only ON refund_records
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

-- 10. Seed Configurable Plans (India-first INR; updatable by Admin at runtime)
INSERT INTO pricing_plans (slug, audience, tier_name, tagline, monthly_price_inr, annual_price_inr, trial_days, is_featured, sort_order, limits_json, features_json)
VALUES
  ('student_free', 'student', 'Free', 'Essential career workspace and Work Proof Passport for learners aged 18+.', 0, 0, 0, FALSE, 1,
   '{"ai_mentor_hourly": 25, "custom_themes": false, "export_pdf": false}'::jsonb,
   '["Basic student profile", "Basic Work Proof Passport with privacy controls", "Real-World Problem Exchange discovery", "Basic career roadmap tracking"]'::jsonb),
  ('student_premium', 'student', 'Premium', 'Deeper skill-gap intelligence, analytics, and higher AI mentor quotas.', 299, 2499, 14, TRUE, 2,
   '{"ai_mentor_hourly": 60, "custom_themes": true, "export_pdf": true}'::jsonb,
   '["Advanced career path insights", "Detailed skill gap breakdown reports", "Enhanced portfolio customisation", "Advanced readiness progress analytics", "Expanded AI Career Mentor quota (60/hr)"]'::jsonb),
  ('company_starter', 'company', 'Starter', 'Launch hiring on verified skill evidence with essential pipelines.', 4999, 49990, 14, FALSE, 1,
   '{"max_listings": 3, "featured_slots": 0, "sponsored_challenges": 0, "team_seats": 3}'::jsonb,
   '["Basic verified company profile", "Up to 3 active opportunity listings", "Basic application tracking pipeline"]'::jsonb),
  ('company_growth', 'company', 'Growth', 'Scale campus hiring with talent discovery and real-world challenges.', 14999, 149990, 0, TRUE, 2,
   '{"max_listings": 15, "featured_slots": 2, "sponsored_challenges": 2, "team_seats": 10}'::jsonb,
   '["Up to 15 active opportunity listings", "Advanced verified candidate discovery", "Real-World Problem Challenge publishing", "Recruitment funnel analytics", "2 featured listing slots per cycle"]'::jsonb),
  ('company_enterprise', 'company', 'Enterprise', 'Custom hiring workflows, multi-team collaboration, and priority support.', 45000, 450000, 0, FALSE, 3,
   '{"max_listings": 100, "featured_slots": 10, "sponsored_challenges": 10, "team_seats": 50}'::jsonb,
   '["Custom organisation hiring workflows", "Advanced cross-cohort talent analytics", "Multi-team reviewer collaboration", "Priority onboarding and SLA support"]'::jsonb),
  ('college_campus', 'college', 'Campus', 'Streamline student tracking and placement outcomes for one campus.', 12000, 120000, 0, FALSE, 1,
   '{"max_students": 1500, "max_campuses": 1, "custom_integrations": false}'::jsonb,
   '["Student cohort management", "Basic internship and placement tracking", "Standard placement summary reports"]'::jsonb),
  ('college_institution_pro', 'college', 'Institution Pro', 'Department intelligence, analytics, and employer partnership tooling.', 28000, 280000, 14, TRUE, 2,
   '{"max_students": 5000, "max_campuses": 1, "custom_integrations": false}'::jsonb,
   '["Advanced student readiness analytics", "Department & faculty endorsement management", "Campus-to-Company collaboration bridge", "Placement intelligence dashboards & CSV exports"]'::jsonb),
  ('college_institution_enterprise', 'college', 'Institution Enterprise', 'Multi-campus governance, custom ERP integrations, and admin control.', 55000, 550000, 0, FALSE, 3,
   '{"max_students": 25000, "max_campuses": 10, "custom_integrations": true}'::jsonb,
   '["Multi-campus administration & governance", "Advanced SSO / ERP API integrations", "Custom accreditation & placement reports", "Organisation-level audit and access controls"]'::jsonb)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO billing_addons (key, audience, title, description, price_inr, duration_days, sponsorship_label)
VALUES
  ('featured_listing', 'company', 'Featured Opportunity Boost', 'Pins an active job or internship at the top of discovery results for 30 days with a clear Featured label.', 2499, 30, 'Featured'),
  ('sponsored_challenge', 'company', 'Sponsored Problem Exchange Challenge', 'Promotes an industry problem statement across campus cohorts with a clear Sponsored label for 30 days.', 7999, 30, 'Sponsored'),
  ('college_analytics_pack', 'college', 'Placement Analytics Package', 'Unlocks exportable department readiness benchmarking and employer trend reports for the academic cycle.', 9999, 180, NULL)
ON CONFLICT (key) DO NOTHING;
