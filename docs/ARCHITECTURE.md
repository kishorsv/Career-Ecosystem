# Career Ecosystem — Platform Architecture

## Overview

**Career Ecosystem** connects students, employers, college placement offices, and platform administrators around verified work proof rather than unverified claims.

## Stack

- **Frontend (`frontend/`)**: Next.js App Router (TypeScript, React 19, Tailwind CSS v4, Lucide React, Recharts) with static export support (`out/`) and full API integration.
- **Backend (`backend/`)**: Python FastAPI REST APIs, Pydantic v2 server validation, SQLAlchemy 2.0 ORM, JWT / Supabase Authentication verification, Supabase Storage + safe local upload adapter, rate limiting (`slowapi`), and audit logging.
- **Database (`database/`)**: PostgreSQL 15+ schema covering 20 relational entities, indexes, check constraints, and Supabase Row-Level Security (`rls_policies.sql`). Local development defaults to SQLite (`sqlite:///./career_ecosystem.db`) when `DATABASE_URL` is not pointed at PostgreSQL.

## Core Modules

1. **Work Proof Passport**: Evidence-backed career portfolio combining projects, benchmark scores, employer rubric reviews, and faculty endorsements with granular student visibility controls.
2. **Skill Gap Intelligence**: Deterministic matching between verified student skills and open role requirements.
3. **Real-World Problem Exchange**: Employer-published 2–6 week industry engineering and business challenges.
4. **Project Collaboration Hub**: Student project squads with shared task checklists and deliverables.
5. **Industry Readiness Tracker**: Computed readiness score combining verified skill benchmarks, project evidence, and endorsements.
6. **Verified Project Reviews**: Structured evaluation workflow from employers and college faculty.
7. **Career Path Intelligence**: Ordered skill and project milestones generated from role gaps.
8. **Campus-to-Company Bridge**: Institutional cohort tracking, partner approvals, and placement CSV exports.
