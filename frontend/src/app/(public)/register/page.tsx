"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Info, UserCheck } from "lucide-react";
import { apiRequest, getDashboardPath, setStoredSession } from "@/lib/api";
import type { AuthSession, UserRole } from "@/lib/types";

function RegisterFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const paramRole = params.get("role");
  const defaultRole: UserRole =
    paramRole === "company" || paramRole === "college" ? paramRole : "student";

  const [role, setRole] = useState<UserRole>(defaultRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organisationName, setOrganisationName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [isAdult, setIsAdult] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [backendNotice, setBackendNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBackendNotice(null);
    const nextErrors: Record<string, string> = {};
    if (fullName.trim().length < 2)
      nextErrors.fullName = "Enter your full legal name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      nextErrors.email = "Enter a valid email address.";
    if (password.length < 8)
      nextErrors.password = "Password must be at least 8 characters.";
    if (role !== "student" && organisationName.trim().length < 2)
      nextErrors.organisationName =
        role === "company"
          ? "Enter your registered company name."
          : "Enter your college or university name.";
    if (!isAdult)
      nextErrors.isAdult =
        "Initial pilot accounts require confirmation that you are aged 18 or older.";
    if (!consentAccepted)
      nextErrors.consentAccepted =
        "Accept the privacy and work-evidence policy to register.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    const res = await apiRequest<AuthSession>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        role,
        organisation_name: organisationName.trim() || undefined,
        city: city.trim() || "India",
        is_adult_verified: isAdult,
        consent_accepted: consentAccepted,
      }),
    });
    setLoading(false);

    if (res.data) {
      setStoredSession(res.data);
      router.push(getDashboardPath(res.data.user.role));
      return;
    }

    if (!res.fromBackend) {
      setBackendNotice(
        `Client validation passed for ${role} registration (${email.trim()}). Backend database persistence and real account creation activate once the FastAPI & PostgreSQL API (Stages 6–7) is connected.`
      );
      return;
    }

    setErrors({ form: res.error || "Registration failed." });
  };

  return (
    <div className="ce-auth-panel">
      <form onSubmit={handleSubmit} noValidate className="ce-field-grid">
        <div>
          <span className="ce-label">Select account role</span>
          <div className="ce-role-grid">
            {(
              [
                {
                  id: "student",
                  label: "Student",
                  sub: "Build Work Proof Passport",
                },
                {
                  id: "company",
                  label: "Company",
                  sub: "Hire & post problem briefs",
                },
                {
                  id: "college",
                  label: "College",
                  sub: "Track cohorts & placements",
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`ce-role-btn ${role === opt.id ? "is-active" : ""}`}
                onClick={() => setRole(opt.id)}
              >
                <strong>{opt.label}</strong>
                <span>{opt.sub}</span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="ce-label" htmlFor="reg-name">
            Full name
          </label>
          <input
            id="reg-name"
            className="ce-input"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
          />
          {errors.fullName && <p className="ce-error-msg">{errors.fullName}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor="reg-email">
            Email address
          </label>
          <input
            id="reg-email"
            className="ce-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {errors.email && <p className="ce-error-msg">{errors.email}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor="reg-password">
            Password (minimum 8 characters)
          </label>
          <input
            id="reg-password"
            className="ce-input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {errors.password && <p className="ce-error-msg">{errors.password}</p>}
        </div>

        <div className="grid">
          <div className="span-6">
            <label className="ce-label" htmlFor="reg-org">
              {role === "student"
                ? "College / University (optional)"
                : role === "company"
                ? "Company legal name"
                : "Institution legal name"}
            </label>
            <input
              id="reg-org"
              className="ce-input"
              type="text"
              value={organisationName}
              onChange={(e) => setOrganisationName(e.target.value)}
            />
            {errors.organisationName && (
              <p className="ce-error-msg">{errors.organisationName}</p>
            )}
          </div>
          <div className="span-6">
            <label className="ce-label" htmlFor="reg-city">
              City
            </label>
            <input
              id="reg-city"
              className="ce-input"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              fontSize: "var(--t-small)",
            }}
          >
            <input
              type="checkbox"
              checked={isAdult}
              onChange={(e) => setIsAdult(e.target.checked)}
              style={{ marginTop: "3px" }}
            />
            <span>
              I confirm I am aged 18 or above (required for the initial Career
              Ecosystem pilot).
            </span>
          </label>
          {errors.isAdult && <p className="ce-error-msg">{errors.isAdult}</p>}
        </div>

        <div>
          <label
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "10px",
              fontSize: "var(--t-small)",
            }}
          >
            <input
              type="checkbox"
              checked={consentAccepted}
              onChange={(e) => setConsentAccepted(e.target.checked)}
              style={{ marginTop: "3px" }}
            />
            <span>
              I consent to the{" "}
              <Link className="link" href="/privacy">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link className="link" href="/terms">
                Terms of Service
              </Link>
              , including explicit controls over Work Proof Passport sharing.
            </span>
          </label>
          {errors.consentAccepted && (
            <p className="ce-error-msg">{errors.consentAccepted}</p>
          )}
        </div>

        {errors.form && (
          <p className="ce-error-msg" role="alert">
            {errors.form}
          </p>
        )}

        {backendNotice && (
          <div className="ce-success-msg" role="status">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
              <Info style={{ width: 15, height: 15 }} /> Form Validated (Backend Pending)
            </strong>
            <p style={{ margin: "6px 0 0" }}>{backendNotice}</p>
          </div>
        )}

        <div className="btn-row">
          <button
            type="submit"
            className="btn btn--primary"
            disabled={loading}
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
          <Link className="link" href="/login">
            Already registered? Sign in
          </Link>
        </div>
      </form>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="reg-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 ce-stack-5">
                <span className="ce-badge">
                  <UserCheck style={{ width: 14, height: 14 }} /> 18+ Pilot
                  Registration
                </span>
                <h1 id="reg-h">Create your Career Ecosystem account.</h1>
                <p className="t-lead">
                  Choose your role to open a Student, Company, or College
                  workspace backed by role-based access control.
                </p>
                <ul className="checks">
                  <li>Student Work Proof Passports are free</li>
                  <li>Organisations undergo domain and ID verification</li>
                  <li>Strict per-item sharing controls and consent tracking</li>
                </ul>
              </div>
              <div className="span-6 start-7">
                <Suspense
                  fallback={
                    <div className="ce-auth-panel">
                      Loading registration form...
                    </div>
                  }
                >
                  <RegisterFormInner />
                </Suspense>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
