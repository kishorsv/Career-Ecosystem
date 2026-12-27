"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { loadWorkspaceStore } from "@/lib/local-store";
import type { StudentProfile } from "@/lib/types";

function PassportViewerInner() {
  const searchParams = useSearchParams();
  const slug = searchParams.get("slug") || "aarav-mehta";
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const remote = await apiRequest<{ passport: StudentProfile }>(
        `/api/passport/${encodeURIComponent(slug)}`
      );
      if (!active) return;
      if (remote.data?.passport) {
        setProfile(remote.data.passport);
        setLoading(false);
        return;
      }
      if (remote.status === 403) {
        setProfile(null);
        setLoading(false);
        return;
      }
      const store = loadWorkspaceStore();
      const found =
        store.students.find((s) => s.passport_slug === slug) ||
        store.students[0];
      setProfile(found);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 text-sm opacity-70">
        Loading verified Work Proof Passport...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="ce-card p-8">
          <h1 className="text-2xl font-medium">Passport not found</h1>
          <p className="mt-2 text-sm opacity-75">
            This Work Proof Passport is private or does not exist.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center rounded-full bg-[#0d7480] px-5 py-2.5 text-sm font-medium text-white"
          >
            Return home
          </Link>
        </div>
      </div>
    );
  }

  const visibleEvidence = profile.evidence.filter(
    (item) => item.visibility !== "private"
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#0d7480] hover:underline"
        >
          &larr; Career Ecosystem
        </Link>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0d7480]/30 bg-[#0d7480]/10 px-3 py-1 text-xs font-medium text-[#0d7480]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Verified Work Proof Passport (Sample Pilot Record)
          </span>
          <Link
            href="/dashboard/student"
            className="rounded-full border border-current/20 px-4 py-1.5 text-xs font-medium hover:bg-black/5"
          >
            Open Student Dashboard
          </Link>
        </div>
      </div>

      {/* Header card */}
      <div className="ce-card p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-medium tracking-tight">
                {profile.full_name}
              </h1>
              <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                Readiness {profile.readiness_score}%
              </span>
            </div>
            <p className="mt-2 text-base opacity-85">{profile.headline}</p>
            <p className="mt-2 text-sm opacity-70">
              {profile.programme} &middot; {profile.department_name} &middot;{" "}
              {profile.college_name} &middot; Class of {profile.graduation_year}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed opacity-80">
              {profile.bio}
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              {profile.privacy_settings.show_email && (
                <span className="rounded-md border border-current/15 px-2.5 py-1">
                  Email: {profile.email}
                </span>
              )}
              {!profile.privacy_settings.show_email && (
                <span className="inline-flex items-center gap-1 rounded-md border border-current/15 px-2.5 py-1 opacity-70">
                  <Lock className="h-3 w-3" /> Email hidden by student privacy
                </span>
              )}
              {profile.privacy_settings.show_cgpa && profile.cgpa && (
                <span className="rounded-md border border-current/15 px-2.5 py-1">
                  CGPA: {profile.cgpa}
                </span>
              )}
              <span className="rounded-md border border-current/15 px-2.5 py-1">
                {profile.city}, {profile.country}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-2 rounded-xl border border-current/10 bg-[#f7f9fa] p-4 dark:bg-[#11181c] md:min-w-56">
            <span className="text-xs font-medium uppercase tracking-wide opacity-60">
              Verified Summary
            </span>
            <div className="text-2xl font-medium">
              {visibleEvidence.length} Artifacts
            </div>
            <div className="text-xs opacity-75">
              {profile.skills.filter((s) => s.is_verified).length} verified
              skills &middot; {profile.endorsements.length} endorsements
            </div>
          </div>
        </div>
      </div>

      {/* Verified Skills */}
      <div className="ce-card mt-6 p-6">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <Sparkles className="h-4 w-4 text-[#0d7480]" />
          Verified &amp; Practical Skills
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {profile.skills.map((skill) => (
            <div
              key={skill.id}
              className="rounded-xl border border-current/10 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{skill.skill_name}</span>
                {skill.is_verified && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0d7480]" />
                )}
              </div>
              <div className="mt-1 text-xs opacity-65">{skill.category}</div>
              <div className="mt-2.5 flex items-center justify-between text-xs">
                <span className="capitalize">{skill.proficiency_level}</span>
                <span className="font-mono font-medium">
                  {skill.verified_score}/100
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Work Evidence */}
      <div className="ce-card mt-6 p-6">
        <h2 className="flex items-center gap-2 text-lg font-medium">
          <FileText className="h-4 w-4 text-[#0d7480]" />
          Projects, Assessments &amp; Company Reviews
        </h2>
        <div className="mt-4 space-y-4">
          {visibleEvidence.length === 0 ? (
            <p className="text-sm opacity-70">
              No public evidence artifacts shared for this profile yet.
            </p>
          ) : (
            visibleEvidence.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-current/10 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#0d7480]/10 px-2 py-0.5 text-xs font-medium capitalize text-[#0d7480]">
                        {item.evidence_type}
                      </span>
                      <h3 className="text-base font-medium">{item.title}</h3>
                    </div>
                    <p className="mt-2 text-sm opacity-80">{item.summary}</p>
                  </div>
                  {item.rating && (
                    <span className="rounded-full border border-emerald-600/30 bg-emerald-600/10 px-3 py-1 text-xs font-medium text-emerald-700">
                      Review {item.rating}/5
                    </span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs opacity-75">
                  <div className="flex flex-wrap gap-1.5">
                    {item.skills_demonstrated.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full border border-current/15 px-2.5 py-0.5"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    {item.reviewer_name && (
                      <span>
                        Reviewed by {item.reviewer_name} ({item.reviewer_org})
                      </span>
                    )}
                    {item.repo_url && (
                      <a
                        href={item.repo_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#0d7480] hover:underline"
                      >
                        Artifact <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Endorsements */}
      {profile.privacy_settings.show_endorsements && (
        <div className="ce-card mt-6 p-6">
          <h2 className="flex items-center gap-2 text-lg font-medium">
            <Award className="h-4 w-4 text-[#0d7480]" />
            Employer &amp; College Endorsements
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {profile.endorsements.length === 0 ? (
              <p className="text-sm opacity-70">No endorsements shared.</p>
            ) : (
              profile.endorsements.map((end) => (
                <div
                  key={end.id}
                  className="rounded-xl border border-current/10 p-4"
                >
                  <p className="text-sm leading-relaxed">
                    &ldquo;{end.comment}&rdquo;
                  </p>
                  <div className="mt-3 text-xs opacity-75">
                    <strong>{end.endorser_name}</strong> &middot;{" "}
                    {end.endorser_role}, {end.endorser_org}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Certificates & Team Contributions from Live Server / Extended Record */}
      {(() => {
        const ext = profile as typeof profile & {
          certificates?: {
            id: string;
            title: string;
            issuer: string;
            issued_on: string;
            credential_code: string;
          }[];
          team_contributions?: {
            team_id: string;
            team_name: string;
            project_title: string;
            role_in_team: string;
            completed_tasks: number;
            peer_feedback_count: number;
          }[];
        };
        return (
          <>
            {ext.certificates && ext.certificates.length > 0 && (
              <div className="ce-card mt-6 p-6">
                <h2 className="flex items-center gap-2 text-lg font-medium">
                  <Award className="h-4 w-4 text-[#0d7480]" />
                  Verified Certificates &amp; Credentials
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {ext.certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="rounded-xl border border-current/10 p-4"
                    >
                      <div className="text-sm font-medium">{cert.title}</div>
                      <div className="mt-1 text-xs opacity-75">
                        {cert.issuer} &middot; Issued {cert.issued_on}
                      </div>
                      <div className="mt-2 font-mono text-[11px] opacity-60">
                        Credential ID: {cert.credential_code}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {ext.team_contributions && ext.team_contributions.length > 0 && (
              <div className="ce-card mt-6 p-6">
                <h2 className="flex items-center gap-2 text-lg font-medium">
                  <CheckCircle2 className="h-4 w-4 text-[#0d7480]" />
                  Squad &amp; Team Contributions
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {ext.team_contributions.map((tc) => (
                    <div
                      key={tc.team_id}
                      className="rounded-xl border border-current/10 p-4"
                    >
                      <div className="text-sm font-medium">{tc.team_name}</div>
                      <div className="mt-1 text-xs opacity-75">
                        {tc.project_title} &middot; Role: {tc.role_in_team}
                      </div>
                      <div className="mt-2 text-xs opacity-70">
                        {tc.completed_tasks} completed milestones &middot;{" "}
                        {tc.peer_feedback_count} peer rubric reviews
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        );
      })()}
    </div>
  );
}

export default function PassportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-sm opacity-70">Loading passport...</div>
      }
    >
      <PassportViewerInner />
    </Suspense>
  );
}
