-- Migration 007: Career Twin AI Production Hardening Schema
-- Adds missing relational tables, async job queue, external provider cache,
-- composite query indexes, strict RLS policies, and atomic generation RPC.
-- Run after 006_career_twin_ai.sql.

-- 1. career_skill_gaps (normalized gap records per student & pathway)
CREATE TABLE IF NOT EXISTS career_skill_gaps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pathway_title VARCHAR(180) NOT NULL,
    skill_name VARCHAR(140) NOT NULL,
    current_score INTEGER CHECK (current_score IS NULL OR (current_score >= 0 AND current_score <= 100)),
    evidence_status VARCHAR(24) NOT NULL DEFAULT 'missing'
        CHECK (evidence_status IN ('verified', 'assessed', 'self_reported', 'missing')),
    priority VARCHAR(16) NOT NULL DEFAULT 'high'
        CHECK (priority IN ('high', 'medium', 'low')),
    gap_reason TEXT NOT NULL,
    next_action TEXT NOT NULL,
    limitations TEXT NOT NULL DEFAULT 'Evaluated strictly against currently recorded student skills and pathway blueprints.',
    source VARCHAR(32) NOT NULL DEFAULT 'deterministic_fallback'
        CHECK (source IN ('ai_model', 'deterministic_fallback')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_skill_gaps_user_pathway_skill
        UNIQUE (user_id, pathway_title, skill_name)
);

CREATE INDEX IF NOT EXISTS idx_career_skill_gaps_user_priority
    ON career_skill_gaps(user_id, priority, evidence_status);

CREATE TRIGGER trg_career_skill_gaps_updated_at
BEFORE UPDATE ON career_skill_gaps
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. career_learning_activities (student-tracked activities; NEVER auto-verified)
CREATE TABLE IF NOT EXISTS career_learning_activities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    pathway_id UUID REFERENCES career_pathways(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL CHECK (char_length(trim(title)) >= 3),
    skill_focus VARCHAR(140) NOT NULL,
    activity_type VARCHAR(24) NOT NULL DEFAULT 'course'
        CHECK (activity_type IN ('course', 'reading', 'practice', 'project', 'assessment')),
    provider_name VARCHAR(140) NOT NULL DEFAULT 'Self-Directed',
    resource_url TEXT DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'planned'
        CHECK (status IN ('planned', 'in_progress', 'completed')),
    verification_state VARCHAR(24) NOT NULL DEFAULT 'self_reported'
        CHECK (verification_state IN ('self_reported', 'pending_review', 'verified')),
    evidence_note TEXT DEFAULT '',
    source_name VARCHAR(120) DEFAULT 'Career Ecosystem',
    retrieved_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_learning_activities_user_status
    ON career_learning_activities(user_id, status, updated_at DESC);

CREATE TRIGGER trg_career_learning_activities_updated_at
BEFORE UPDATE ON career_learning_activities
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. career_progress_events (immutable audit/progress stream for readiness timeline)
CREATE TABLE IF NOT EXISTS career_progress_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(40) NOT NULL
        CHECK (event_type IN (
            'profile_updated',
            'goals_updated',
            'twin_generated',
            'learning_completed',
            'evidence_submitted',
            'milestone_completed',
            'assessment_submitted',
            'github_synced',
            'simulation_saved'
        )),
    title VARCHAR(200) NOT NULL,
    detail TEXT NOT NULL,
    evidence_verified BOOLEAN NOT NULL DEFAULT FALSE,
    source_table VARCHAR(64) DEFAULT '',
    source_id TEXT DEFAULT '',
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_progress_events_user_time
    ON career_progress_events(user_id, occurred_at DESC);

-- 4. career_ai_conversations (persisted AI mentor threads with cost & source metadata)
CREATE TABLE IF NOT EXISTS career_ai_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id VARCHAR(80) NOT NULL DEFAULT 'default',
    role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    reasoning TEXT DEFAULT '',
    limitations TEXT DEFAULT '',
    citations JSONB NOT NULL DEFAULT '[]'::jsonb,
    provider VARCHAR(32) DEFAULT 'deterministic_fallback',
    model VARCHAR(80) DEFAULT '',
    prompt_tokens INTEGER NOT NULL DEFAULT 0 CHECK (prompt_tokens >= 0),
    completion_tokens INTEGER NOT NULL DEFAULT 0 CHECK (completion_tokens >= 0),
    estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
    idempotency_key VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_ai_conversations_user_idem
        UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_career_ai_conversations_user_time
    ON career_ai_conversations(user_id, session_id, created_at DESC);

-- 5. career_ai_usage (token, latency, cost & failure ledger)
CREATE TABLE IF NOT EXISTS career_ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    operation VARCHAR(40) NOT NULL
        CHECK (operation IN ('generate', 'chat', 'simulate', 'pathway', 'skill_gap')),
    provider VARCHAR(32) NOT NULL,
    model VARCHAR(80) NOT NULL DEFAULT '',
    prompt_tokens INTEGER NOT NULL DEFAULT 0 CHECK (prompt_tokens >= 0),
    completion_tokens INTEGER NOT NULL DEFAULT 0 CHECK (completion_tokens >= 0),
    total_tokens INTEGER NOT NULL DEFAULT 0 CHECK (total_tokens >= 0),
    estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
    latency_ms INTEGER NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
    status VARCHAR(24) NOT NULL
        CHECK (status IN ('success', 'provider_error', 'timeout', 'rate_limited', 'validation_error')),
    error_code VARCHAR(80) DEFAULT '',
    idempotency_key VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_ai_usage_user_time
    ON career_ai_usage(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_career_ai_usage_status_time
    ON career_ai_usage(status, created_at DESC);

-- 6. career_ai_jobs (asynchronous job queue with retries & dead-letter tracking)
CREATE TABLE IF NOT EXISTS career_ai_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_type VARCHAR(32) NOT NULL
        CHECK (job_type IN ('generate_twin', 'refresh_pathways', 'github_sync')),
    idempotency_key VARCHAR(160) NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'processing', 'completed', 'failed_retryable', 'dead_letter')),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    result_summary JSONB,
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 10),
    last_error TEXT DEFAULT '',
    next_retry_at TIMESTAMPTZ,
    locked_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_ai_jobs_user_idem
        UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_career_ai_jobs_poll
    ON career_ai_jobs(status, next_retry_at, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_career_ai_jobs_user_time
    ON career_ai_jobs(user_id, created_at DESC);

CREATE TRIGGER trg_career_ai_jobs_updated_at
BEFORE UPDATE ON career_ai_jobs
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. external_data_cache (documented external API cache with provenance & TTL)
CREATE TABLE IF NOT EXISTS external_data_cache (
    cache_key VARCHAR(200) PRIMARY KEY,
    provider VARCHAR(40) NOT NULL,
    source_name VARCHAR(120) NOT NULL,
    source_url TEXT NOT NULL DEFAULT '',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    http_status INTEGER NOT NULL DEFAULT 200,
    retrieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_external_data_cache_expiry
    ON external_data_cache(provider, expires_at);

-- 8. Row Level Security (strict student isolation; service role / server writes cache)
ALTER TABLE career_skill_gaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_learning_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_progress_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_ai_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_data_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY career_skill_gaps_owner_all ON career_skill_gaps
    FOR ALL USING (user_id = current_app_user_id()) WITH CHECK (user_id = current_app_user_id());
CREATE POLICY career_skill_gaps_admin_read ON career_skill_gaps
    FOR SELECT USING (current_app_role() = 'admin');

CREATE POLICY career_learning_activities_owner_all ON career_learning_activities
    FOR ALL USING (user_id = current_app_user_id()) WITH CHECK (user_id = current_app_user_id());
CREATE POLICY career_learning_activities_admin_read ON career_learning_activities
    FOR SELECT USING (current_app_role() = 'admin');

CREATE POLICY career_progress_events_owner_all ON career_progress_events
    FOR ALL USING (user_id = current_app_user_id()) WITH CHECK (user_id = current_app_user_id());
CREATE POLICY career_progress_events_admin_read ON career_progress_events
    FOR SELECT USING (current_app_role() = 'admin');

CREATE POLICY career_ai_conversations_owner_all ON career_ai_conversations
    FOR ALL USING (user_id = current_app_user_id()) WITH CHECK (user_id = current_app_user_id());
CREATE POLICY career_ai_conversations_admin_read ON career_ai_conversations
    FOR SELECT USING (current_app_role() = 'admin');

CREATE POLICY career_ai_usage_owner_read ON career_ai_usage
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');

CREATE POLICY career_ai_jobs_owner_read ON career_ai_jobs
    FOR SELECT USING (user_id = current_app_user_id() OR current_app_role() = 'admin');

-- external_data_cache is readable by authenticated service layer & admins only
CREATE POLICY external_data_cache_admin_read ON external_data_cache
    FOR SELECT USING (current_app_role() = 'admin');

-- 9. Transactional RPC: atomic persistence for Career Twin generation
-- Ensures profile + recommendations + skill gaps + progress event succeed or roll back together.
CREATE OR REPLACE FUNCTION commit_career_twin_generation(
    p_user_id UUID,
    p_interests TEXT[],
    p_goals TEXT[],
    p_summary TEXT,
    p_recommendations JSONB,
    p_skill_gaps JSONB,
    p_event_title TEXT,
    p_event_detail TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_rec JSONB;
    v_gap JSONB;
    v_rec_count INTEGER := 0;
    v_gap_count INTEGER := 0;
BEGIN
    INSERT INTO career_twin_profiles (user_id, career_interests, career_goals, current_profile_summary, last_generated_at, updated_at)
    VALUES (p_user_id, p_interests, p_goals, p_summary, v_now, v_now)
    ON CONFLICT (user_id) DO UPDATE SET
        career_interests = EXCLUDED.career_interests,
        career_goals = EXCLUDED.career_goals,
        current_profile_summary = EXCLUDED.current_profile_summary,
        last_generated_at = v_now,
        updated_at = v_now;

    -- Replace only non-saved, non-completed active recommendations atomically
    DELETE FROM career_recommendations
    WHERE user_id = p_user_id AND status = 'active';

    FOR v_rec IN SELECT * FROM jsonb_array_elements(COALESCE(p_recommendations, '[]'::jsonb)) LOOP
        INSERT INTO career_recommendations (
            user_id, recommendation_type, title, description, reasoning,
            supporting_evidence, confidence_label, status
        ) VALUES (
            p_user_id,
            v_rec->>'recommendation_type',
            v_rec->>'title',
            v_rec->>'description',
            v_rec->>'reasoning',
            COALESCE(v_rec->'supporting_evidence', '[]'::jsonb),
            COALESCE(v_rec->>'confidence_label', 'moderate_alignment'),
            'active'
        )
        ON CONFLICT (user_id, recommendation_type, title) DO UPDATE SET
            description = EXCLUDED.description,
            reasoning = EXCLUDED.reasoning,
            supporting_evidence = EXCLUDED.supporting_evidence,
            confidence_label = EXCLUDED.confidence_label;
        v_rec_count := v_rec_count + 1;
    END LOOP;

    DELETE FROM career_skill_gaps WHERE user_id = p_user_id;
    FOR v_gap IN SELECT * FROM jsonb_array_elements(COALESCE(p_skill_gaps, '[]'::jsonb)) LOOP
        INSERT INTO career_skill_gaps (
            user_id, pathway_title, skill_name, current_score, evidence_status,
            priority, gap_reason, next_action, limitations, source
        ) VALUES (
            p_user_id,
            v_gap->>'pathway_title',
            v_gap->>'skill_name',
            CASE WHEN v_gap->>'current_score' IS NULL THEN NULL ELSE (v_gap->>'current_score')::int END,
            COALESCE(v_gap->>'evidence_status', 'missing'),
            COALESCE(v_gap->>'priority', 'high'),
            v_gap->>'gap_reason',
            v_gap->>'next_action',
            COALESCE(v_gap->>'limitations', 'Evaluated strictly against currently recorded student skills.'),
            COALESCE(v_gap->>'source', 'deterministic_fallback')
        );
        v_gap_count := v_gap_count + 1;
    END LOOP;

    INSERT INTO career_progress_events (user_id, event_type, title, detail, evidence_verified, source_table, occurred_at)
    VALUES (p_user_id, 'twin_generated', p_event_title, p_event_detail, FALSE, 'career_twin_profiles', v_now);

    RETURN jsonb_build_object(
        'committed_at', v_now,
        'recommendations_written', v_rec_count,
        'skill_gaps_written', v_gap_count
    );
END;
$$;
