-- Migration 003: Initial Catalog Seed Data (Supabase / PostgreSQL)
-- Clearly identified sample skills catalog for onboarding and assessments.

INSERT INTO skills (name, category, description) VALUES
  ('Python & FastAPI', 'Backend Engineering', 'REST services, schema validation, async endpoints, and API security'),
  ('PostgreSQL & SQL', 'Data & Databases', 'Schema modeling, indexing, row-level policies, and query tuning'),
  ('TypeScript & React', 'Frontend Engineering', 'Component architecture, strict typing, and state management'),
  ('Next.js App Router', 'Frontend Engineering', 'App Router pages, server API routes, responsive layouts, and SSR'),
  ('REST API Security', 'Cloud & Security', 'Session auth, RBAC permissions, rate limiting, and audit logging'),
  ('Docker & CI/CD', 'DevOps', 'Containerization, automated test pipelines, and reproducible builds'),
  ('System Architecture', 'Backend Engineering', 'Modular service boundaries and failure resilience'),
  ('Data Analytics & BI', 'Data & Databases', 'Operational reporting, cohort metrics, and export queries')
ON CONFLICT (name) DO NOTHING;
