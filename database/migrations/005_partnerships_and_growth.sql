-- Stage 7: Partnership CRM, Demo Requests, Contact Enquiries & Growth Analytics
-- Preserves all Stage 1-6 tables. Run after 004_monetisation.sql.

-- 1. Partnership, Demo & Contact Enquiries CRM table
CREATE TABLE IF NOT EXISTS partnership_enquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_id VARCHAR(40) NOT NULL UNIQUE,
    enquiry_type VARCHAR(24) NOT NULL
        CHECK (enquiry_type IN ('college', 'startup', 'company', 'mentor', 'sponsor', 'demo', 'contact')),
    stage VARCHAR(24) NOT NULL DEFAULT 'new'
        CHECK (stage IN ('new', 'contacted', 'discovery_call', 'pilot_proposed', 'active_partner', 'declined')),
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(200) NOT NULL,
    organisation_name VARCHAR(200) DEFAULT '',
    city VARCHAR(120) DEFAULT 'Bengaluru',
    role_title VARCHAR(140) DEFAULT '',
    cohort_or_team_size VARCHAR(80) DEFAULT '',
    target_timeline VARCHAR(80) DEFAULT '',
    source_channel VARCHAR(80) DEFAULT 'website',
    message TEXT NOT NULL,
    owner_email VARCHAR(200) DEFAULT '',
    crm_notes TEXT DEFAULT '',
    consent_accepted BOOLEAN NOT NULL DEFAULT TRUE CHECK (consent_accepted = TRUE),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_partnership_enquiries_stage ON partnership_enquiries(stage, enquiry_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_partnership_enquiries_city ON partnership_enquiries(city);

CREATE TRIGGER trg_partnership_enquiries_updated_at
BEFORE UPDATE ON partnership_enquiries
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Lightweight non-PII user activity events for returning-user & retention analytics
CREATE TABLE IF NOT EXISTS user_activity_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(60) NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_activity_user_time ON user_activity_events(user_id, occurred_at DESC);

-- 3. Row Level Security (strictly server-inserted / admin-managed)
ALTER TABLE partnership_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_activity_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY partnership_enquiries_admin_only ON partnership_enquiries
    FOR ALL USING (current_app_role() = 'admin') WITH CHECK (current_app_role() = 'admin');

CREATE POLICY user_activity_events_read_own_or_admin ON user_activity_events
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');
