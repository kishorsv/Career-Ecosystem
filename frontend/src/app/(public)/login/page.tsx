"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Info, KeyRound, Lock, ShieldCheck } from "lucide-react";
import {
  apiRequest,
  createDemoSession,
  getDashboardPath,
  setStoredSession,
} from "@/lib/api";
import type { AuthSession, UserRole } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("aarav.mehta@campus.edu.in");
  const [password, setPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [showReset, setShowReset] = useState(false);
  const [resetStatus, setResetStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPreviewNotice(null);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Enter a valid account email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    const res = await apiRequest<AuthSession>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: email.trim(), password }),
    });
    setLoading(false);

    if (res.data) {
      setStoredSession(res.data);
      router.push(getDashboardPath(res.data.user.role));
      return;
    }

    if (!res.fromBackend) {
      setPreviewNotice(
        "Server API unreachable. Use a Demo Preview button on the left to inspect dashboard layouts with demo data."
      );
      return;
    }

    setError(res.error || "Invalid email or password.");
  };

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetStatus(null);
    setError(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(resetEmail.trim())) {
      setError("Enter a valid email address for password recovery.");
      return;
    }
    const res = await apiRequest<{ ok: boolean; message: string }>(
      "/api/auth/reset-password",
      {
        method: "POST",
        body: JSON.stringify({ email: resetEmail.trim() }),
      }
    );
    if (res.data) {
      setResetStatus(res.data.message);
    } else {
      setError(res.error || "Unable to send password reset instructions.");
    }
  };

  const openRolePreview = (role: UserRole) => {
    const demo = createDemoSession(role);
    router.push(getDashboardPath(demo.user.role));
  };

  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="login-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 ce-stack-5">
                <span className="ce-badge">
                  <Lock style={{ width: 14, height: 14 }} /> Account Access
                </span>
                <h1 id="login-h">Sign in to Career Ecosystem.</h1>
                <p className="t-lead">
                  Sign in using your registered account (or sample pilot password{" "}
                  <code>PilotDemo#2026</code> for server API testing), or inspect a
                  workspace layout below with labelled demo data.
                </p>

                <div className="ce-auth-panel ce-stack-3">
                  <p className="t-label muted">
                    UI Workspace Previews (Demo Data)
                  </p>
                  <div className="ce-role-grid">
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("student")}
                    >
                      <strong>Preview Student UI</strong>
                      <span>aarav.mehta@campus.edu.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("company")}
                    >
                      <strong>Preview Company UI</strong>
                      <span>hiring@aravindmobility.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("college")}
                    >
                      <strong>Preview College UI</strong>
                      <span>placement@nittrichy-pilot.edu.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("admin")}
                    >
                      <strong>Preview Admin UI</strong>
                      <span>ops@careerecosystem.in</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="span-6 start-7">
                <div className="ce-auth-panel">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "12px",
                    }}
                  >
                    <h2
                      style={{
                        fontSize: "var(--t-h3)",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      {showReset ? (
                        <>
                          <KeyRound style={{ width: 20, height: 20 }} /> Password
                          recovery
                        </>
                      ) : (
                        <>
                          <ShieldCheck style={{ width: 20, height: 20 }} />{" "}
                          Email and password sign-in
                        </>
                      )}
                    </h2>
                    <button
                      type="button"
                      className="link"
                      style={{ background: "none", border: 0, cursor: "pointer" }}
                      onClick={() => {
                        setShowReset((p) => !p);
                        setError(null);
                        setResetStatus(null);
                      }}
                    >
                      {showReset ? "Back to sign in" : "Forgot password?"}
                    </button>
                  </div>

                  {showReset ? (
                    <form
                      onSubmit={handlePasswordReset}
                      noValidate
                      className="ce-field-grid ce-mt-6"
                    >
                      <div>
                        <label className="ce-label" htmlFor="reset-email">
                          Registered email
                        </label>
                        <input
                          id="reset-email"
                          className="ce-input"
                          type="email"
                          value={resetEmail}
                          onChange={(e) => setResetEmail(e.target.value)}
                          placeholder="you@example.com"
                          required
                        />
                      </div>
                      {error && (
                        <p className="ce-error-msg" role="alert">
                          {error}
                        </p>
                      )}
                      {resetStatus && (
                        <div className="ce-success-msg" role="status">
                          {resetStatus}
                        </div>
                      )}
                      <button type="submit" className="btn btn--primary">
                        Send reset instructions
                      </button>
                    </form>
                  ) : (
                    <form
                      onSubmit={handleSubmit}
                      noValidate
                      className="ce-field-grid ce-mt-6"
                    >
                      <div>
                        <label className="ce-label" htmlFor="login-email">
                          Account email
                        </label>
                        <input
                          id="login-email"
                          className="ce-input"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </div>
                      <div>
                        <label className="ce-label" htmlFor="login-password">
                          Password
                        </label>
                        <input
                          id="login-password"
                          className="ce-input"
                          type="password"
                          autoComplete="current-password"
                          placeholder="Enter password (sample API: PilotDemo#2026)"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                      </div>

                      {error && (
                        <p className="ce-error-msg" role="alert">
                          {error}
                        </p>
                      )}

                      {previewNotice && (
                        <div className="ce-success-msg" role="status">
                          <strong
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <Info style={{ width: 15, height: 15 }} /> Notice
                          </strong>
                          <p style={{ margin: "6px 0 0" }}>{previewNotice}</p>
                        </div>
                      )}

                      <div className="btn-row">
                        <button
                          type="submit"
                          className="btn btn--primary"
                          disabled={loading}
                        >
                          {loading ? "Signing in..." : "Sign in"}
                        </button>
                        <Link className="link" href="/register">
                          Need an account? Register
                        </Link>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
