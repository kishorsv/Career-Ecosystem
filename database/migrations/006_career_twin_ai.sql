-- Career Twin AI: Dedicated persistence tables with strict student-scoped RLS.
-- Preserves all Stage 1-9 tables. Run after 005_partnerships_and_growth.sql.

-- 1. Career Twin Profiles (one personal twin configuration per user)
CREATE TABLE IF NOT EXISTS career_twin_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    career_interests TEXT[] NOT NULL DEFAULT '{}',
    career_goals TEXT[] NOT NULL DEFAULT '{}',
    current_profile_summary TEXT NOT NULL DEFAULT '',
    last_generated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_twin_profiles_user
    ON career_twin_profiles(user_id);

CREATE TRIGGER trg_career_twin_profiles_updated_at
BEFORE UPDATE ON career_twin_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Career Recommendations (explainable, AI-labelled suggestions linked to evidence)
CREATE TABLE IF NOT EXISTS career_recommendations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recommendation_type VARCHAR(32) NOT NULL
        CHECK (recommendation_type IN ('pathway', 'skill_gap', 'learning', 'project', 'development')),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    reasoning TEXT NOT NULL,
    supporting_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
    confidence_label VARCHAR(32) NOT NULL DEFAULT 'moderate_alignment'
        CHECK (confidence_label IN ('evidence_backed', 'high_alignment', 'moderate_alignment', 'exploratory')),
    status VARCHAR(24) NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'saved', 'completed', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_recommendations_user_type_title
        UNIQUE (user_id, recommendation_type, title)
);

CREATE INDEX IF NOT EXISTS idx_career_recommendations_user_status
    ON career_recommendations(user_id, status, created_at DESC);

-- 3. Career Pathways (persisted pathway graph skills, projects, and milestones)
CREATE TABLE IF NOT EXISTS career_pathways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    career_title VARCHAR(180) NOT NULL,
    required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    recommended_projects JSONB NOT NULL DEFAULT '[]'::jsonb,
    milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
    pathway_status VARCHAR(24) NOT NULL DEFAULT 'explored'
        CHECK (pathway_status IN ('explored', 'active', 'paused', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_pathways_user_title
        UNIQUE (user_id, career_title)
);

CREATE INDEX IF NOT EXISTS idx_career_pathways_user_status
    ON career_pathways(user_id, pathway_status, updated_at DESC);

CREATE TRIGGER trg_career_pathways_updated_at
BEFORE UPDATE ON career_pathways
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. Career Simulation History (immutable pathway comparison snapshots)
CREATE TABLE IF NOT EXISTS career_simulation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    simulation_name VARCHAR(200) NOT NULL,
    selected_pathway VARCHAR(160) NOT NULL,
    input_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    generated_result JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_career_simulation_history_user
    ON career_simulation_history(user_id, created_at DESC);

-- 5. Row Level Security — students can strictly access only their own private Career Twin data
ALTER TABLE career_twin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_pathways ENABLE ROW LEVEL SECURITY;
ALTER TABLE career_simulation_history ENABLE ROW LEVEL SECURITY;

-- career_twin_profiles policies
CREATE POLICY career_twin_profiles_owner_all ON career_twin_profiles
    FOR ALL
    USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

CREATE POLICY career_twin_profiles_admin_read ON career_twin_profiles
    FOR SELECT
    USING (current_app_role() = 'admin');

-- career_recommendations policies
CREATE POLICY career_recommendations_owner_all ON career_recommendations
    FOR ALL
    USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

CREATE POLICY career_recommendations_admin_read ON career_recommendations
    FOR SELECT
    USING (current_app_role() = 'admin');

-- career_pathways policies
CREATE POLICY career_pathways_owner_all ON career_pathways
    FOR ALL
    USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

CREATE POLICY career_pathways_admin_read ON career_pathways
    FOR SELECT
    USING (current_app_role() = 'admin');

-- career_simulation_history policies
CREATE POLICY career_simulation_history_owner_all ON career_simulation_history
    FOR ALL
    USING (user_id = current_app_user_id())
    WITH CHECK (user_id = current_app_user_id());

CREATE POLICY career_simulation_history_admin_read ON career_simulation_history
    FOR SELECT
    USING (current_app_role() = 'admin');
