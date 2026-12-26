-- Career Ecosystem — Pilot Demo Seed Script (PostgreSQL)
-- Clearly identified sample pilot records for initial testing and verification

INSERT INTO skills (name, category, description) VALUES
  ('Python & FastAPI', 'Backend Engineering', 'REST services, Pydantic validation, async endpoints, and API security'),
  ('PostgreSQL & SQL', 'Data & Databases', 'Schema modeling, indexing, row-level policies, and query tuning'),
  ('TypeScript & React', 'Frontend Engineering', 'Component architecture, strict typing, and state management'),
  ('Next.js App Router', 'Frontend Engineering', 'App Router pages, responsive layouts, and API integration'),
  ('REST API Security', 'Cloud & Security', 'JWT verification, RBAC permissions, rate limiting, and audit logging'),
  ('Docker & CI/CD', 'DevOps', 'Containerization, automated test pipelines, and reproducible builds'),
  ('System Architecture', 'Backend Engineering', 'Modular service boundaries and failure resilience'),
  ('Data Analytics & BI', 'Data & Databases', 'Operational reporting, cohort metrics, and export queries')
ON CONFLICT (name) DO NOTHING;
