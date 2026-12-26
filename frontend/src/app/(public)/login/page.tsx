"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Info, Lock, ShieldCheck } from "lucide-react";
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
        "Authentication backend is not connected in this frontend-only Stage 1 build. Use a Role Preview option on the left to inspect dashboard UI layouts with demo data, or start the FastAPI server (Stages 6–7) for real authentication."
      );
      return;
    }

    setError(res.error || "Invalid email or password.");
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
                  Sign in with your verified credentials once the FastAPI &amp;
                  Supabase Auth backend is running, or preview a workspace layout
                  below with clearly labelled demo data.
                </p>

                <div className="ce-auth-panel ce-stack-3">
                  <p className="t-label muted">
                    UI Workspace Previews (Sample Demo Data — No Live Auth)
                  </p>
                  <div className="ce-role-grid">
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("student")}
                    >
                      <strong>Preview Student UI</strong>
                      <span>Demo: aarav.mehta@campus.edu.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("company")}
                    >
                      <strong>Preview Company UI</strong>
                      <span>Demo: hiring@aravindmobility.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("college")}
                    >
                      <strong>Preview College UI</strong>
                      <span>Demo: placement@nittrichy-pilot.edu.in</span>
                    </button>
                    <button
                      type="button"
                      className="ce-role-btn"
                      onClick={() => openRolePreview("admin")}
                    >
                      <strong>Preview Admin UI</strong>
                      <span>Demo: ops@careerecosystem.in</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="span-6 start-7">
                <div className="ce-auth-panel">
                  <h2
                    style={{
                      fontSize: "var(--t-h3)",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <ShieldCheck style={{ width: 20, height: 20 }} />
                    Email and password sign-in
                  </h2>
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
                        placeholder="Enter account password"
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
                        <strong style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                          <Info style={{ width: 15, height: 15 }} /> Stage 1 Frontend Notice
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
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
