-- Migration 002: Comprehensive Row-Level Security (RLS) Policies & Supabase Storage Buckets
-- Enforces tenant isolation, passport privacy, zero self-escalation to admin, and safe storage rules.

-- Enable RLS across all application tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE college_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE problem_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE endorsements ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE faculty_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE college_partnerships ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE moderation_reports ENABLE ROW LEVEL SECURITY;

-- Security helper functions
CREATE OR REPLACE FUNCTION current_app_user_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT id FROM users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION current_app_role()
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM users WHERE auth_uid = auth.uid() LIMIT 1;
$$;

-- Prevent non-admin users from escalating their own role via direct updates
CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND current_app_role() IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only platform administrators can modify user roles';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_role_escalation ON users;
CREATE TRIGGER trg_prevent_role_escalation
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION prevent_role_escalation();

-- 1. users
CREATE POLICY users_select_self_or_admin ON users
  FOR SELECT USING (auth_uid = auth.uid() OR current_app_role() = 'admin');

CREATE POLICY users_update_self_or_admin ON users
  FOR UPDATE USING (auth_uid = auth.uid() OR current_app_role() = 'admin')
  WITH CHECK (
    (auth_uid = auth.uid() AND role <> 'admin')
    OR current_app_role() = 'admin'
  );

CREATE POLICY users_insert_non_admin ON users
  FOR INSERT WITH CHECK (
    auth_uid = auth.uid()
    AND role IN ('student', 'company', 'college')
  );

-- 2. college_profiles & departments
CREATE POLICY college_profiles_read ON college_profiles
  FOR SELECT USING (
    verification_status = 'verified'
    OR user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY college_profiles_write ON college_profiles
  FOR ALL USING (
    user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY departments_read ON departments FOR SELECT USING (TRUE);
CREATE POLICY departments_college_write ON departments
  FOR ALL USING (
    college_id IN (SELECT id FROM college_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

-- 3. student_profiles & student_skills
CREATE POLICY student_profiles_read ON student_profiles
  FOR SELECT USING (
    passport_public = TRUE
    OR user_id = current_app_user_id()
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY student_profiles_write ON student_profiles
  FOR ALL USING (
    user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY skills_read_all ON skills FOR SELECT USING (TRUE);
CREATE POLICY skills_admin_write ON skills
  FOR ALL USING (current_app_role() = 'admin');

CREATE POLICY student_skills_read ON student_skills
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM student_profiles
      WHERE passport_public = TRUE OR user_id = current_app_user_id()
    )
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY student_skills_owner_write ON student_skills
  FOR ALL USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

-- 4. company_profiles, opportunities & problem_statements
CREATE POLICY company_profiles_read ON company_profiles
  FOR SELECT USING (
    verified_badge = TRUE
    OR user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY company_profiles_write ON company_profiles
  FOR ALL USING (
    user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY opportunities_read ON opportunities
  FOR SELECT USING (
    (moderation_status = 'approved' AND status = 'open')
    OR company_id IN (SELECT id FROM company_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY opportunities_write ON opportunities
  FOR ALL USING (
    company_id IN (SELECT id FROM company_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY problem_statements_read ON problem_statements
  FOR SELECT USING (
    status = 'open'
    OR company_id IN (SELECT id FROM company_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY problem_statements_write ON problem_statements
  FOR ALL USING (
    company_id IN (SELECT id FROM company_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

-- 5. projects, teams & team_members
CREATE POLICY projects_read ON projects
  FOR SELECT USING (
    status = 'verified'
    OR owner_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY projects_write ON projects
  FOR ALL USING (
    owner_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY teams_read ON teams FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY teams_write ON teams FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY team_members_all ON team_members
  FOR ALL USING (user_id = current_app_user_id() OR current_app_role() = 'admin');

-- 6. applications, assessments & assessment_results
CREATE POLICY applications_read ON applications
  FOR SELECT USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR opportunity_id IN (
      SELECT o.id FROM opportunities o
      JOIN company_profiles cp ON cp.id = o.company_id
      WHERE cp.user_id = current_app_user_id()
    )
    OR current_app_role() IN ('college', 'admin')
  );

CREATE POLICY applications_student_insert ON applications
  FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
  );

CREATE POLICY applications_update ON applications
  FOR UPDATE USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR opportunity_id IN (
      SELECT o.id FROM opportunities o
      JOIN company_profiles cp ON cp.id = o.company_id
      WHERE cp.user_id = current_app_user_id()
    )
    OR current_app_role() = 'admin'
  );

CREATE POLICY assessments_read ON assessments FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY assessments_write ON assessments
  FOR ALL USING (current_app_role() IN ('company', 'admin'));

CREATE POLICY assessment_results_read ON assessment_results
  FOR SELECT USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY assessment_results_insert ON assessment_results
  FOR INSERT WITH CHECK (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
  );

-- 7. work_evidence, endorsements, certificates
CREATE POLICY work_evidence_read ON work_evidence
  FOR SELECT USING (
    visibility = 'public'
    OR (visibility = 'employers_and_colleges' AND current_app_role() IN ('company', 'college', 'admin'))
    OR student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY work_evidence_write ON work_evidence
  FOR ALL USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY endorsements_read ON endorsements
  FOR SELECT USING (
    visibility = 'public'
    OR student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY endorsements_issuer_insert ON endorsements
  FOR INSERT WITH CHECK (current_app_role() IN ('company', 'college', 'admin'));

CREATE POLICY certificates_read ON certificates
  FOR SELECT USING (
    student_id IN (
      SELECT id FROM student_profiles
      WHERE passport_public = TRUE OR user_id = current_app_user_id()
    )
    OR current_app_role() IN ('company', 'college', 'admin')
  );

CREATE POLICY certificates_write ON certificates
  FOR ALL USING (
    student_id IN (SELECT id FROM student_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

-- 8. notifications, subscriptions, verifications, moderation, audit_logs
CREATE POLICY notifications_owner ON notifications
  FOR ALL USING (user_id = current_app_user_id() OR current_app_role() = 'admin');

CREATE POLICY subscriptions_read ON subscriptions
  FOR SELECT USING (
    org_id IN (
      SELECT id FROM company_profiles WHERE user_id = current_app_user_id()
      UNION
      SELECT id FROM college_profiles WHERE user_id = current_app_user_id()
    )
    OR current_app_role() = 'admin'
  );

CREATE POLICY org_verifications_owner_or_admin ON organisation_verifications
  FOR SELECT USING (
    org_id IN (
      SELECT id FROM company_profiles WHERE user_id = current_app_user_id()
      UNION
      SELECT id FROM college_profiles WHERE user_id = current_app_user_id()
    )
    OR current_app_role() = 'admin'
  );

CREATE POLICY org_verifications_submit ON organisation_verifications
  FOR INSERT WITH CHECK (current_app_role() IN ('company', 'college', 'student', 'admin'));

CREATE POLICY org_verifications_admin_update ON organisation_verifications
  FOR UPDATE USING (current_app_role() = 'admin');

CREATE POLICY faculty_members_manage ON faculty_members
  FOR ALL USING (
    college_id IN (SELECT id FROM college_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY college_partnerships_manage ON college_partnerships
  FOR ALL USING (
    college_id IN (SELECT id FROM college_profiles WHERE user_id = current_app_user_id())
    OR company_id IN (SELECT id FROM company_profiles WHERE user_id = current_app_user_id())
    OR current_app_role() = 'admin'
  );

CREATE POLICY moderation_reports_read ON moderation_reports
  FOR SELECT USING (
    reporter_user_id = current_app_user_id()
    OR current_app_role() = 'admin'
  );

CREATE POLICY moderation_reports_create ON moderation_reports
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

CREATE POLICY moderation_reports_admin_update ON moderation_reports
  FOR UPDATE USING (current_app_role() = 'admin');

CREATE POLICY audit_logs_admin_read ON audit_logs
  FOR SELECT USING (current_app_role() = 'admin');

-- =============================================================================
-- 9. SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- Buckets:
--   1. profile-images (public read avatars, 5MB limit)
--   2. project-documents (private/signed deliverables, 10MB limit)
--   3. certificates (private/signed credentials, 10MB limit)
--   4. portfolio-attachments (private/signed artifacts, 10MB limit)
--   5. verification-documents (strictly uploader & admin only, 10MB limit)
-- Path layout inside every bucket: <auth.uid()>/<filename>
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('profile-images', 'profile-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('project-documents', 'project-documents', FALSE, 10485760, ARRAY['application/pdf', 'text/plain', 'text/markdown', 'application/zip', 'image/png', 'image/jpeg']),
  ('certificates', 'certificates', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg']),
  ('portfolio-attachments', 'portfolio-attachments', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/zip']),
  ('verification-documents', 'verification-documents', FALSE, 10485760, ARRAY['application/pdf', 'image/png', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY storage_profile_images_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'profile-images');

CREATE POLICY storage_user_prefix_insert ON storage.objects
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND bucket_id IN ('profile-images', 'project-documents', 'certificates', 'portfolio-attachments', 'verification-documents')
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY storage_owner_or_admin_read ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('project-documents', 'certificates', 'portfolio-attachments', 'verification-documents')
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR current_app_role() = 'admin'
      OR (
        bucket_id IN ('project-documents', 'certificates', 'portfolio-attachments')
        AND current_app_role() IN ('company', 'college')
      )
    )
  );

CREATE POLICY storage_owner_or_admin_delete ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('profile-images', 'project-documents', 'certificates', 'portfolio-attachments', 'verification-documents')
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR current_app_role() = 'admin'
    )
  );
