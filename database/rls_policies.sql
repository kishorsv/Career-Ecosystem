-- Career Ecosystem — PostgreSQL Row-Level Security (RLS) & Access Policies
-- Designed for Supabase Auth (auth.uid()) and PostgreSQL multi-role isolation

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE college_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE endorsements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper: resolve current user's role from auth_uid
CREATE OR REPLACE FUNCTION current_app_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

-- Users: self read/update or admin full read
CREATE POLICY users_self_select ON users
  FOR SELECT USING (auth_uid = auth.uid() OR current_app_role() = 'admin');

CREATE POLICY users_self_update ON users
  FOR UPDATE USING (auth_uid = auth.uid() OR current_app_role() = 'admin');

-- Student Profiles: public passport viewable when passport_public = TRUE, self full control
CREATE POLICY student_profiles_select ON student_profiles
  FOR SELECT USING (
    passport_public = TRUE
    OR user_id IN (SELECT id FROM users WHERE auth_uid = auth.uid())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY student_profiles_owner_write ON student_profiles
  FOR ALL USING (
    user_id IN (SELECT id FROM users WHERE auth_uid = auth.uid())
    OR current_app_role() = 'admin'
  );

-- Work Evidence: privacy enforced at database tier
CREATE POLICY work_evidence_select ON work_evidence
  FOR SELECT USING (
    visibility = 'public'
    OR (visibility = 'employers_and_colleges' AND current_app_role() IN ('company', 'college', 'admin'))
    OR student_id IN (
      SELECT sp.id FROM student_profiles sp
      JOIN users u ON u.id = sp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR current_app_role() = 'admin'
  );

CREATE POLICY work_evidence_student_write ON work_evidence
  FOR ALL USING (
    student_id IN (
      SELECT sp.id FROM student_profiles sp
      JOIN users u ON u.id = sp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR current_app_role() IN ('company', 'college', 'admin')
  );

-- Opportunities: approved & open visible to all authenticated users, companies edit own
CREATE POLICY opportunities_select ON opportunities
  FOR SELECT USING (
    (moderation_status = 'approved' AND status = 'open')
    OR company_id IN (
      SELECT cp.id FROM company_profiles cp
      JOIN users u ON u.id = cp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR current_app_role() = 'admin'
  );

CREATE POLICY opportunities_company_write ON opportunities
  FOR ALL USING (
    company_id IN (
      SELECT cp.id FROM company_profiles cp
      JOIN users u ON u.id = cp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR current_app_role() = 'admin'
  );

-- Applications: visible only to owning student, owning company, college coordinator, or admin
CREATE POLICY applications_scoped_select ON applications
  FOR SELECT USING (
    student_id IN (
      SELECT sp.id FROM student_profiles sp
      JOIN users u ON u.id = sp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR opportunity_id IN (
      SELECT o.id FROM opportunities o
      JOIN company_profiles cp ON cp.id = o.company_id
      JOIN users u ON u.id = cp.user_id
      WHERE u.auth_uid = auth.uid()
    )
    OR current_app_role() IN ('college', 'admin')
  );

-- Notifications: private to recipient user
CREATE POLICY notifications_owner_all ON notifications
  FOR ALL USING (
    user_id IN (SELECT id FROM users WHERE auth_uid = auth.uid())
    OR current_app_role() = 'admin'
  );

-- Audit Logs: strictly admin-readable, append-only at service tier
CREATE POLICY audit_logs_admin_select ON audit_logs
  FOR SELECT USING (current_app_role() = 'admin');
