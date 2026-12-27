-- Migration 001: Career Ecosystem Core Relational Schema (Supabase / PostgreSQL 15+)
-- Covers all 21 core entities + supporting governance tables with FK integrity,
-- CHECK validation, unique constraints, indexes, and updated_at triggers.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Automatic updated_at trigger helper
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. users (maps auth_uid -> supabase auth.users.id)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_uid UUID UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL DEFAULT '',
    full_name VARCHAR(160) NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'company', 'college', 'admin')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_adult_verified BOOLEAN NOT NULL DEFAULT FALSE,
    consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    consent_timestamp TIMESTAMPTZ,
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'under_review')),
    avatar_storage_path TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_auth_uid ON users(auth_uid);

CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. college_profiles
CREATE TABLE IF NOT EXISTS college_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    institution_name VARCHAR(200) NOT NULL CHECK (char_length(trim(institution_name)) >= 2),
    aishe_or_code VARCHAR(80) NOT NULL UNIQUE,
    city VARCHAR(120) NOT NULL DEFAULT '',
    state VARCHAR(120) NOT NULL DEFAULT '',
    country VARCHAR(80) NOT NULL DEFAULT 'India',
    website VARCHAR(255) DEFAULT '',
    accreditation VARCHAR(160) DEFAULT '',
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'under_review')),
    total_students INTEGER NOT NULL DEFAULT 0 CHECK (total_students >= 0),
    placement_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (placement_rate >= 0 AND placement_rate <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_college_profiles_status ON college_profiles(verification_status);

CREATE TRIGGER trg_college_profiles_updated_at
BEFORE UPDATE ON college_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. departments
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    college_id UUID NOT NULL REFERENCES college_profiles(id) ON DELETE CASCADE,
    name VARCHAR(160) NOT NULL,
    code VARCHAR(40) NOT NULL,
    head_name VARCHAR(160) DEFAULT '',
    programme_level VARCHAR(40) NOT NULL DEFAULT 'Undergraduate'
        CHECK (programme_level IN ('Undergraduate', 'Postgraduate', 'Diploma', 'Integrated')),
    student_count INTEGER NOT NULL DEFAULT 0 CHECK (student_count >= 0),
    placed_count INTEGER NOT NULL DEFAULT 0 CHECK (placed_count >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (college_id, code)
);
CREATE INDEX IF NOT EXISTS idx_departments_college ON departments(college_id);

CREATE TRIGGER trg_departments_updated_at
BEFORE UPDATE ON departments
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. student_profiles
CREATE TABLE IF NOT EXISTS student_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    college_id UUID REFERENCES college_profiles(id) ON DELETE SET NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    headline VARCHAR(240) NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    college_name VARCHAR(200) NOT NULL DEFAULT '',
    department_name VARCHAR(160) NOT NULL DEFAULT '',
    programme VARCHAR(160) NOT NULL DEFAULT '',
    graduation_year INTEGER NOT NULL DEFAULT 2027 CHECK (graduation_year BETWEEN 2000 AND 2045),
    cgpa NUMERIC(4,2) CHECK (cgpa IS NULL OR (cgpa >= 0 AND cgpa <= 10.0)),
    city VARCHAR(120) NOT NULL DEFAULT 'Bengaluru',
    country VARCHAR(80) NOT NULL DEFAULT 'India',
    passport_slug VARCHAR(120) NOT NULL UNIQUE,
    resume_url TEXT DEFAULT '',
    github_url TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    readiness_score INTEGER NOT NULL DEFAULT 0 CHECK (readiness_score BETWEEN 0 AND 100),
    passport_public BOOLEAN NOT NULL DEFAULT TRUE,
    show_email BOOLEAN NOT NULL DEFAULT FALSE,
    show_cgpa BOOLEAN NOT NULL DEFAULT TRUE,
    show_assessments BOOLEAN NOT NULL DEFAULT TRUE,
    show_reviews BOOLEAN NOT NULL DEFAULT TRUE,
    show_endorsements BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_student_profiles_slug ON student_profiles(passport_slug);
CREATE INDEX IF NOT EXISTS idx_student_profiles_college ON student_profiles(college_id);
CREATE INDEX IF NOT EXISTS idx_student_profiles_readiness ON student_profiles(readiness_score DESC);

CREATE TRIGGER trg_student_profiles_updated_at
BEFORE UPDATE ON student_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. company_profiles
CREATE TABLE IF NOT EXISTS company_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    company_name VARCHAR(200) NOT NULL CHECK (char_length(trim(company_name)) >= 2),
    industry VARCHAR(160) NOT NULL DEFAULT '',
    city VARCHAR(120) NOT NULL DEFAULT '',
    country VARCHAR(80) NOT NULL DEFAULT 'India',
    website VARCHAR(255) DEFAULT '',
    size_band VARCHAR(60) DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    verification_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'under_review')),
    verified_badge BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_company_profiles_status ON company_profiles(verification_status);

CREATE TRIGGER trg_company_profiles_updated_at
BEFORE UPDATE ON company_profiles
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. skills
CREATE TABLE IF NOT EXISTS skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL UNIQUE,
    category VARCHAR(100) NOT NULL,
    description TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_skills_category ON skills(category);

-- 7. student_skills
CREATE TABLE IF NOT EXISTS student_skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
    proficiency_level VARCHAR(20) NOT NULL DEFAULT 'intermediate'
        CHECK (proficiency_level IN ('beginner', 'intermediate', 'advanced', 'verified')),
    verified_score INTEGER NOT NULL DEFAULT 0 CHECK (verified_score BETWEEN 0 AND 100),
    evidence_count INTEGER NOT NULL DEFAULT 0 CHECK (evidence_count >= 0),
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, skill_id)
);
CREATE INDEX IF NOT EXISTS idx_student_skills_student ON student_skills(student_id);
CREATE INDEX IF NOT EXISTS idx_student_skills_verified ON student_skills(is_verified, verified_score DESC);

CREATE TRIGGER trg_student_skills_updated_at
BEFORE UPDATE ON student_skills
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. opportunities
CREATE TABLE IF NOT EXISTS opportunities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    opportunity_type VARCHAR(20) NOT NULL CHECK (opportunity_type IN ('internship', 'job', 'project')),
    location VARCHAR(140) NOT NULL,
    work_mode VARCHAR(20) NOT NULL DEFAULT 'Hybrid' CHECK (work_mode IN ('Remote', 'Hybrid', 'On-site')),
    stipend_or_ctc VARCHAR(120) NOT NULL,
    duration VARCHAR(80) NOT NULL,
    required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    description TEXT NOT NULL,
    problem_statement TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paused', 'closed', 'flagged')),
    moderation_status VARCHAR(20) NOT NULL DEFAULT 'approved' CHECK (moderation_status IN ('approved', 'pending', 'flagged')),
    deadline DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_opportunities_company ON opportunities(company_id);
CREATE INDEX IF NOT EXISTS idx_opportunities_type_status ON opportunities(opportunity_type, status, moderation_status);

CREATE TRIGGER trg_opportunities_updated_at
BEFORE UPDATE ON opportunities
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 9. problem_statements (Real-World Problem Exchange structured briefs)
CREATE TABLE IF NOT EXISTS problem_statements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES company_profiles(id) ON DELETE CASCADE,
    opportunity_id UUID UNIQUE REFERENCES opportunities(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    domain VARCHAR(120) NOT NULL DEFAULT 'Backend & Systems',
    difficulty VARCHAR(40) NOT NULL DEFAULT 'Industry Live'
        CHECK (difficulty IN ('Starter', 'Intermediate', 'Industry Live')),
    problem_brief TEXT NOT NULL,
    evaluation_rubric JSONB NOT NULL DEFAULT '[]'::jsonb,
    required_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    grant_or_reward VARCHAR(120) DEFAULT '',
    duration_weeks INTEGER NOT NULL DEFAULT 4 CHECK (duration_weeks BETWEEN 1 AND 24),
    max_team_size INTEGER NOT NULL DEFAULT 4 CHECK (max_team_size BETWEEN 1 AND 8),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'paused', 'closed', 'flagged')),
    submission_deadline DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_problem_statements_company ON problem_statements(company_id);
CREATE INDEX IF NOT EXISTS idx_problem_statements_status ON problem_statements(status);

CREATE TRIGGER trg_problem_statements_updated_at
BEFORE UPDATE ON problem_statements
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10. projects
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    opportunity_id UUID REFERENCES opportunities(id) ON DELETE SET NULL,
    problem_statement_id UUID REFERENCES problem_statements(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(120) NOT NULL,
    difficulty VARCHAR(40) NOT NULL DEFAULT 'Intermediate'
        CHECK (difficulty IN ('Starter', 'Intermediate', 'Industry Live')),
    status VARCHAR(20) NOT NULL DEFAULT 'in_progress'
        CHECK (status IN ('open', 'in_progress', 'submitted', 'verified')),
    tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
    description TEXT NOT NULL,
    deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
    repo_url TEXT DEFAULT '',
    demo_url TEXT DEFAULT '',
    document_storage_path TEXT DEFAULT '',
    review_score NUMERIC(3,2) CHECK (review_score IS NULL OR (review_score >= 0 AND review_score <= 5.0)),
    review_feedback TEXT DEFAULT '',
    reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_projects_owner ON projects(owner_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);

CREATE TRIGGER trg_projects_updated_at
BEFORE UPDATE ON projects
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 11. applications
CREATE TABLE IF NOT EXISTS applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    opportunity_id UUID NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL DEFAULT 'submitted'
        CHECK (status IN ('submitted', 'under_review', 'shortlisted', 'assessment_assigned', 'interview_scheduled', 'offered', 'rejected', 'withdrawn')),
    skill_match_pct INTEGER NOT NULL DEFAULT 0 CHECK (skill_match_pct BETWEEN 0 AND 100),
    cover_note TEXT NOT NULL DEFAULT '',
    interview_at TIMESTAMPTZ,
    interview_link TEXT DEFAULT '',
    reviewer_notes TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (opportunity_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_applications_opportunity ON applications(opportunity_id);
CREATE INDEX IF NOT EXISTS idx_applications_student ON applications(student_id);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications(status);

CREATE TRIGGER trg_applications_updated_at
BEFORE UPDATE ON applications
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 12. assessments
CREATE TABLE IF NOT EXISTS assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES company_profiles(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    skill_category VARCHAR(120) NOT NULL,
    difficulty VARCHAR(30) NOT NULL DEFAULT 'Intermediate'
        CHECK (difficulty IN ('Foundation', 'Intermediate', 'Advanced')),
    duration_minutes INTEGER NOT NULL DEFAULT 20 CHECK (duration_minutes BETWEEN 5 AND 180),
    pass_score INTEGER NOT NULL DEFAULT 70 CHECK (pass_score BETWEEN 1 AND 100),
    questions JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assessments_category ON assessments(skill_category);

-- 13. assessment_results
CREATE TABLE IF NOT EXISTS assessment_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 100),
    passed BOOLEAN NOT NULL DEFAULT FALSE,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assessment_results_student ON assessment_results(student_id);

-- 14. teams
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    problem_statement_id UUID REFERENCES problem_statements(id) ON DELETE SET NULL,
    name VARCHAR(160) NOT NULL,
    focus_area VARCHAR(160) NOT NULL DEFAULT '',
    max_members INTEGER NOT NULL DEFAULT 4 CHECK (max_members BETWEEN 2 AND 12),
    tasks JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_teams_updated_at
BEFORE UPDATE ON teams
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 15. team_members
CREATE TABLE IF NOT EXISTS team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_in_team VARCHAR(80) NOT NULL DEFAULT 'Contributor',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (team_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_team_members_team ON team_members(team_id);

-- 16. work_evidence (Work Proof Passport artifacts)
CREATE TABLE IF NOT EXISTS work_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    evidence_type VARCHAR(30) NOT NULL
        CHECK (evidence_type IN ('project', 'assessment', 'achievement', 'review', 'endorsement', 'file')),
    summary TEXT NOT NULL,
    artifact_url TEXT DEFAULT '',
    repo_url TEXT DEFAULT '',
    storage_bucket VARCHAR(80) DEFAULT '',
    storage_path TEXT DEFAULT '',
    skills_demonstrated JSONB NOT NULL DEFAULT '[]'::jsonb,
    reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewer_name VARCHAR(160) DEFAULT '',
    reviewer_role VARCHAR(160) DEFAULT '',
    reviewer_org VARCHAR(200) DEFAULT '',
    rating NUMERIC(3,2) CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5.0)),
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    visibility VARCHAR(30) NOT NULL DEFAULT 'public'
        CHECK (visibility IN ('public', 'employers_and_colleges', 'private')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_work_evidence_student ON work_evidence(student_id);
CREATE INDEX IF NOT EXISTS idx_work_evidence_visibility ON work_evidence(visibility, verified);

CREATE TRIGGER trg_work_evidence_updated_at
BEFORE UPDATE ON work_evidence
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 17. endorsements
CREATE TABLE IF NOT EXISTS endorsements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    endorser_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    endorser_name VARCHAR(160) NOT NULL,
    endorser_role VARCHAR(160) NOT NULL,
    endorser_org VARCHAR(200) NOT NULL,
    endorser_type VARCHAR(20) NOT NULL CHECK (endorser_type IN ('company', 'college', 'faculty')),
    skill_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    comment TEXT NOT NULL,
    rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
    visibility VARCHAR(20) NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_endorsements_student ON endorsements(student_id);

-- 18. notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    category VARCHAR(30) NOT NULL DEFAULT 'system'
        CHECK (category IN ('application', 'verification', 'assessment', 'review', 'system')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read, created_at DESC);

-- 19. subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL,
    org_name VARCHAR(200) NOT NULL,
    org_type VARCHAR(20) NOT NULL CHECK (org_type IN ('company', 'college')),
    plan_tier VARCHAR(40) NOT NULL CHECK (plan_tier IN ('Starter', 'Growth', 'Enterprise', 'Campus')),
    billing_cycle VARCHAR(20) NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
    amount_inr INTEGER NOT NULL DEFAULT 0 CHECK (amount_inr >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'cancelled')),
    renewal_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_org ON subscriptions(org_id, status);

CREATE TRIGGER trg_subscriptions_updated_at
BEFORE UPDATE ON subscriptions
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 20. organisation_verifications
CREATE TABLE IF NOT EXISTS organisation_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL,
    org_name VARCHAR(200) NOT NULL,
    org_type VARCHAR(20) NOT NULL CHECK (org_type IN ('company', 'college', 'student')),
    registration_number VARCHAR(120) NOT NULL,
    domain VARCHAR(160) NOT NULL,
    document_url TEXT NOT NULL DEFAULT '',
    storage_path TEXT DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'verified', 'rejected', 'under_review')),
    notes TEXT DEFAULT '',
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_org_verifications_status ON organisation_verifications(status);

-- 21. audit_logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_email VARCHAR(255) NOT NULL,
    actor_role VARCHAR(20) NOT NULL,
    action VARCHAR(100) NOT NULL,
    target_type VARCHAR(80) NOT NULL,
    target_id VARCHAR(120) NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    ip_address VARCHAR(64) NOT NULL DEFAULT '0.0.0.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs(actor_email);

-- Supporting Governance & Campus tables for full Stage 2/3 parity
CREATE TABLE IF NOT EXISTS faculty_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    college_id UUID NOT NULL REFERENCES college_profiles(id) ON DELETE CASCADE,
    full_name VARCHAR(160) NOT NULL,
    email VARCHAR(255) NOT NULL,
    department VARCHAR(160) NOT NULL,
    designation VARCHAR(120) NOT NULL DEFAULT 'Coordinator',
    endorsements_issued INTEGER NOT NULL DEFAULT 0 CHECK (endorsements_issued >= 0),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (college_id, email)
);

CREATE TABLE IF NOT EXISTS college_partnerships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    college_id UUID NOT NULL REFERENCES college_profiles(id) ON DELETE CASCADE,
    company_id UUID REFERENCES company_profiles(id) ON DELETE SET NULL,
    company_name VARCHAR(200) NOT NULL,
    industry VARCHAR(160) NOT NULL DEFAULT '',
    mou_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (mou_status IN ('active', 'in_discussion', 'pending')),
    open_roles_count INTEGER NOT NULL DEFAULT 0 CHECK (open_roles_count >= 0),
    students_hired INTEGER NOT NULL DEFAULT 0 CHECK (students_hired >= 0),
    coordinator VARCHAR(160) NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    issuer VARCHAR(180) NOT NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN ('technical', 'capstone', 'hackathon', 'certification')),
    credential_url TEXT DEFAULT '',
    storage_path TEXT DEFAULT '',
    issued_date DATE NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS moderation_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reporter_email VARCHAR(255) NOT NULL,
    target_type VARCHAR(30) NOT NULL CHECK (target_type IN ('opportunity', 'project', 'user', 'review')),
    target_id VARCHAR(120) NOT NULL,
    target_label VARCHAR(200) NOT NULL,
    reason TEXT NOT NULL,
    severity VARCHAR(20) NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    resolution_note TEXT DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
