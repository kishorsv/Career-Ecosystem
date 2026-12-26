"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function PublicNav() {
  const pathname = usePathname() || "/";
  const isHome = pathname === "/";

  const currentAttr = (paths: string[]) =>
    !isHome && paths.includes(pathname) ? ("page" as const) : undefined;

  return (
    <header className="nav nav--centre" suppressHydrationWarning>
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <Link className="nav__logo" href="/">
          <span className="mark" data-mark="arc" aria-hidden="true" />
          Career Ecosystem
        </Link>
        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <Link
              className="nav__link"
              href="/for-students"
              aria-current={currentAttr([
                "/for-students",
                "/for-companies",
                "/for-colleges",
              ])}
            >
              Platform{" "}
              <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M3 4.5l3 3 3-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <button
              className="nav__expand"
              type="button"
              aria-label="Show Platform links"
              aria-expanded="false"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M4 6l4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-4">
                  <p className="t-label">Workspaces</p>
                  <Link href="/for-students">
                    For Students
                    <span>Work Proof Passport and skill gaps</span>
                  </Link>
                  <Link href="/for-companies">
                    For Companies
                    <span>Verified talent search and briefs</span>
                  </Link>
                  <Link href="/for-colleges">
                    For Colleges
                    <span>Department tracking and placements</span>
                  </Link>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">Capabilities</p>
                  <Link href="/features">
                    All Features
                    <span>Eight evidence and matching modules</span>
                  </Link>
                  <Link href="/how-it-works">
                    How It Works
                    <span>From campus project to offer</span>
                  </Link>
                  <Link href="/passport?slug=aarav-mehta">
                    Work Proof Passport
                    <span>Inspect a pilot student portfolio</span>
                  </Link>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">Dashboards</p>
                  <Link href="/dashboard/student">
                    Student Workspace
                    <span>Projects, readiness, and applications</span>
                  </Link>
                  <Link href="/dashboard/company">
                    Company Workspace
                    <span>Internships, reviews, and interviews</span>
                  </Link>
                  <Link href="/dashboard/college">
                    College Workspace
                    <span>Placement reports and partner bridge</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="nav__item">
            <Link
              className="nav__link"
              href="/how-it-works"
              aria-current={currentAttr(["/how-it-works"])}
            >
              Workflow
            </Link>
          </div>
          <div className="nav__item">
            <Link
              className="nav__link"
              href="/features"
              aria-current={currentAttr(["/features"])}
            >
              Features
            </Link>
          </div>
          <div className="nav__item">
            <Link
              className="nav__link"
              href="/pricing"
              aria-current={currentAttr(["/pricing"])}
            >
              Pricing
            </Link>
          </div>
          <div className="nav__item">
            <Link
              className="nav__link"
              href="/about"
              aria-current={currentAttr(["/about", "/contact"])}
            >
              About{" "}
              <svg className="chev" viewBox="0 0 12 12" aria-hidden="true">
                <path
                  d="M3 4.5l3 3 3-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
            <button
              className="nav__expand"
              type="button"
              aria-label="Show About links"
              aria-expanded="false"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M4 6l4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="nav__menu">
              <div className="wrap grid">
                <div className="menu-col span-4">
                  <p className="t-label">Organisation</p>
                  <Link href="/about">
                    About Career Ecosystem
                    <span>India-first mission and standards</span>
                  </Link>
                  <Link href="/contact">
                    Contact
                    <span>Campus pilots and employer onboarding</span>
                  </Link>
                </div>
                <div className="menu-col span-4">
                  <p className="t-label">Trust &amp; Governance</p>
                  <Link href="/privacy">
                    Privacy Policy
                    <span>Consent and passport sharing rules</span>
                  </Link>
                  <Link href="/terms">
                    Terms of Service
                    <span>Adult pilot eligibility and usage</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </nav>

        <div className="nav__actions">
          <Link className="nav__link" href="/login">
            Sign in
          </Link>
          <Link className="btn btn--primary" href="/register">
            Start free
          </Link>
        </div>

        <button
          className="nav__toggle"
          type="button"
          aria-expanded="false"
          aria-label="Menu"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M2 5h14M2 13h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}
