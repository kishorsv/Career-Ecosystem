"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSavedTheme, saveTheme } from "@/lib/api";

export function PublicFooter() {
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = getSavedTheme();
    if (saved === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      queueMicrotask(() => setTheme("dark"));
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  }, []);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    saveTheme(next);
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  };

  return (
    <footer className="footer closing" aria-labelledby="close-h">
      <div className="wrap">
        <div className="closing__cta close--type">
          <div className="section-head">
            <h2 id="close-h">
              Build skills, prove work, and hire on evidence
            </h2>
            <p className="t-small muted">
              Free for students 18+. Pilot workspaces open for employers and
              colleges.
            </p>
          </div>
          <Link className="btn btn--primary btn--xl btn--wide" href="/register">
            Start free
            <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true">
              <path className="m-arrow__stem" d="M1 6h8" />
              <path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" />
            </svg>
          </Link>
        </div>

        <div className="closing__links">
          <div className="grid">
            <div className="span-4 stack-5">
              <Link className="footer__mark" href="/">
                <span className="mark" data-mark="arc" aria-hidden="true" />
                Career Ecosystem
              </Link>
              <p className="footer__lede">
                Build skills. Prove your work. Shape your career.
              </p>
            </div>
            <div className="span-2 footer__col">
              <h3>Platform</h3>
              <ul>
                <li>
                  <Link href="/">Home</Link>
                </li>
                <li>
                  <Link href="/features">Features</Link>
                </li>
                <li>
                  <Link href="/how-it-works">How It Works</Link>
                </li>
                <li>
                  <Link href="/pricing">Pricing</Link>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Workspaces</h3>
              <ul>
                <li>
                  <Link href="/for-students">For Students</Link>
                </li>
                <li>
                  <Link href="/for-companies">For Companies</Link>
                </li>
                <li>
                  <Link href="/for-colleges">For Colleges</Link>
                </li>
                <li>
                  <Link href="/passport?slug=aarav-mehta">
                    Work Proof Passport
                  </Link>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Company</h3>
              <ul>
                <li>
                  <Link href="/about">About</Link>
                </li>
                <li>
                  <Link href="/contact">Contact</Link>
                </li>
                <li>
                  <Link href="/login">Login</Link>
                </li>
                <li>
                  <Link href="/register">Register</Link>
                </li>
              </ul>
            </div>
            <div className="span-2 footer__col">
              <h3>Dashboards</h3>
              <ul>
                <li>
                  <Link href="/dashboard/student">Student Portal</Link>
                </li>
                <li>
                  <Link href="/dashboard/company">Company Portal</Link>
                </li>
                <li>
                  <Link href="/dashboard/college">College Portal</Link>
                </li>
                <li>
                  <Link href="/dashboard/admin">Admin Console</Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer__legal">
            <span>&copy; 2026 Career Ecosystem</span>
            <span>
              <Link href="/privacy">Privacy</Link> &nbsp;&middot;&nbsp;{" "}
              <Link href="/terms">Terms</Link> &nbsp;&middot;&nbsp;{" "}
              <button
                type="button"
                className="link"
                onClick={toggleTheme}
                aria-label="Toggle light and dark theme"
                style={{
                  background: "none",
                  border: 0,
                  padding: 0,
                  cursor: "pointer",
                  fontSize: "inherit",
                  color: "inherit",
                }}
              >
                {theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              </button>
            </span>
            <span className="socials" aria-label="Social links" />
            <span>
              Product names and logos are trademarks of their owners.
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
