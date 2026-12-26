/* eslint-disable @next/next/no-img-element */
import type { CSSProperties } from "react";
import Link from "next/link";
import { PricingSection } from "@/components/PricingSection";

const HUB_DIAGRAM = JSON.stringify({
  layout: "hub",
  alt: "Career Ecosystem connects GitHub, Python, PostgreSQL, Supabase, TypeScript, and Docker into one verified Work Proof Passport.",
  center: { label: "Passport", icon: "ui:shield-check" },
  spokes: [
    { label: "GitHub", icon: "github" },
    { label: "Python", icon: "python" },
    { label: "PostgreSQL", icon: "postgres" },
    { label: "Supabase", icon: "supabase" },
    { label: "TypeScript", icon: "typescript" },
    { label: "Docker", icon: "docker" },
  ],
});

export default function HomePage() {
  return (
    <main id="top">
      {/* 1. HERO (dealt: centred) */}
      <section className="hero hero--centred" data-enter aria-labelledby="hero-h">
        <div className="wrap">
          <div className="hero-text">
            <div className="hero__c">
              <Link className="pill" href="/how-it-works">
                <span>India campus pilot 2026</span>
                <span className="muted">See workflow</span>
              </Link>
              <h1 id="hero-h" aria-label="Career records built on work proof">
                <span className="ly-mark" aria-hidden="true" /> Career records
                built on work proof
              </h1>
              <p className="hero__lead">
                Connect students, employers, and college placement teams in
                India with 8 core skill benchmarks, free for students.
              </p>
              <div className="btn-row">
                <Link className="btn btn--primary" href="/register">
                  Start free
                  <svg
                    className="m-arrow"
                    viewBox="0 0 12 12"
                    aria-hidden="true"
                  >
                    <path className="m-arrow__stem" d="M1 6h8" />
                    <path
                      className="m-arrow__head"
                      d="M4.5 2.5 8 6l-3.5 3.5"
                    />
                  </svg>
                </Link>
                <Link className="btn btn--secondary" href="/how-it-works">
                  See how it works
                </Link>
              </div>
            </div>

            <div
              className="hero__window"
              data-fx="painterly-landscape"
              data-fx-seed="7"
              data-fx-palette='{"bg":"#a3b0b6","accent":"#c49a6c"}'
              data-fx-params='{"blur":1,"brush":0.35,"slope":0,"hillY":0.3,"horizon":0.62}'
              role="img"
              aria-label="Career Ecosystem workspace showing verified student project submissions and employer reviews"
            >
              <div className="ly-piece d-win ce-win--dark" aria-hidden="true">
                <div className="d-win__bar">
                  <span className="d-win__dots">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    <b>Aarav Mehta</b> · Work Proof Passport
                  </span>
                  <span className="sp" />
                  <span>NIT Tiruchirappalli · Verified</span>
                </div>
                <div className="d-win__body">
                  <div className="inbox">
                    <div className="q">Search verified skills</div>
                    <div className="t is-on">
                      <i style={{ background: "#8fd4db" }}>AM</i>
                      <b>Aarav Mehta</b>
                      <time>84%</time>
                      <span>EV Telemetry API · FastAPI</span>
                    </div>
                    <div className="t">
                      <i style={{ background: "#c5dfc6" }}>KI</i>
                      <b>Kavya Iyer</b>
                      <time>89%</time>
                      <span>Grid Load ETL · PostgreSQL</span>
                    </div>
                    <div className="t">
                      <i style={{ background: "#e5d5b5" }}>RK</i>
                      <b>Rohan Kulkarni</b>
                      <time>78%</time>
                      <span>Placement Ledger · Next.js</span>
                    </div>
                  </div>
                  <div className="convo">
                    <div className="ce-msg">
                      Submission #EV-42: Built FastAPI telemetry ingestion
                      worker with PostgreSQL partition checks and pytest suite.
                    </div>
                    <div className="ce-tool">
                      Verified · Aravind Mobility Labs (4.8/5) · Faculty signed
                    </div>
                    <div className="ce-msg ce-msg--bot">
                      Skill match: 92% for Backend Engineering Intern. Passed 3
                      of 3 benchmark checks and ready for interview slot.
                    </div>
                    <div className="acts">
                      <span>Shortlist candidate</span>
                      <span>Inspect passport</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PLATFORM OVERVIEW / APP-FRAME */}
      <section
        className="section ground-surface"
        id="workspace"
        aria-labelledby="workspace-h"
      >
        <div className="wrap">
          <div className="grid">
            <h2 id="workspace-h" className="span-5">
              One ledger for every work proof.{" "}
              <span className="muted">
                Projects, tests, and reviews together.
              </span>
            </h2>
            <div className="span-6 start-7 ce-stack-4">
              <p>
                Students upload code, case work, and assessment results while
                employers and faculty issue structured evaluations. Records below
                show pilot workspace data.
              </p>
              <Link className="link" href="/features">
                See all platform features
              </Link>
            </div>
          </div>

          <div
            className="ui app fill"
            role="img"
            aria-label="Career Ecosystem ledger pairing student submissions on the left with verification checks on the right"
            data-ui-pause-host=""
          >
            <div className="app__pane app__pane--list">
              <div
                className="ui ui-panel ui-win"
                data-ui="window"
                data-open="Open"
                data-work="Review"
                data-done="Verified"
              >
                <div className="ui-win__bar">
                  <span className="ui-dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="ui-win__crumb">
                    Passport <i>/</i> <b>Artifacts</b>
                  </span>
                  <span className="ui-spacer" />
                  <span className="ui-win__search" aria-hidden="true">
                    <span className="ui-win__ph">Filter skills</span>
                    <span className="ui-kbd">/</span>
                  </span>
                </div>
                <div className="ui-win__body">
                  <nav className="ui-win__side" aria-hidden="true">
                    <span className="ui-win__nav is-on">
                      Verified<em>18</em>
                    </span>
                    <span className="ui-win__nav">
                      Review<em>4</em>
                    </span>
                    <span className="ui-win__nav">
                      Tests<em>8</em>
                    </span>
                    <span className="ui-win__nav">
                      Endorsed<em>12</em>
                    </span>
                    <span className="ui-win__label">Tracks</span>
                    <span className="ui-win__nav">
                      <span className="ui-win__hash">#</span>Backend
                    </span>
                    <span className="ui-win__nav">
                      <span className="ui-win__hash">#</span>Data
                    </span>
                  </nav>
                  <div className="ui-win__main">
                    <div className="ui-win__cols" aria-hidden="true">
                      <span>Builder</span>
                      <span>Deliverable</span>
                      <span>Status</span>
                      <span>Score</span>
                    </div>
                    <ul className="ui-win__rows">
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="1">
                          AM
                        </span>
                        <span className="ui-win__who">Aarav Mehta</span>
                        <span className="ui-win__sub">EV Telemetry API</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.8</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="3">
                          KI
                        </span>
                        <span className="ui-win__who">Kavya Iyer</span>
                        <span className="ui-win__sub">Substation Load ETL</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.9</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="4">
                          RK
                        </span>
                        <span className="ui-win__who">Rohan Kulkarni</span>
                        <span className="ui-win__sub">Placement Ledger</span>
                        <span className="ui-win__st is-you" data-st="">
                          Review
                        </span>
                        <span className="ui-win__age">4.5</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="2">
                          SN
                        </span>
                        <span className="ui-win__who">Sneha Nair</span>
                        <span className="ui-win__sub">RBAC Audit Suite</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.7</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="5">
                          VD
                        </span>
                        <span className="ui-win__who">Vikram Deshmukh</span>
                        <span className="ui-win__sub">Battery Parser</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.8</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="1">
                          AB
                        </span>
                        <span className="ui-win__who">Ananya Bose</span>
                        <span className="ui-win__sub">GST Rules Engine</span>
                        <span className="ui-win__st" data-st="">
                          Open
                        </span>
                        <span className="ui-win__age">4.4</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="3">
                          DR
                        </span>
                        <span className="ui-win__who">Devika Rao</span>
                        <span className="ui-win__sub">React Export Grid</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.6</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="4">
                          SJ
                        </span>
                        <span className="ui-win__who">Siddharth Joshi</span>
                        <span className="ui-win__sub">Docker Test Runner</span>
                        <span className="ui-win__st is-you" data-st="">
                          Review
                        </span>
                        <span className="ui-win__age">4.5</span>
                      </li>
                      <li className="ui-win__row" data-row="">
                        <span className="ui-avatar" data-tone="2">
                          MK
                        </span>
                        <span className="ui-win__who">Meera Krishnan</span>
                        <span className="ui-win__sub">SQL Schema Audit</span>
                        <span className="ui-win__st is-done" data-st="">
                          Verified
                        </span>
                        <span className="ui-win__age">4.9</span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <div className="app__pane app__pane--open" data-ui-loop="">
              <div className="ui ui-panel ui-pipe" data-ui="pipeline-board">
                <div className="ui-pipe__head">
                  <span className="ui-pipe__repo">aravind-labs</span>
                  <i className="ui-pipe__slash">/</i>
                  <code className="ui-pipe__ref">ev-telemetry</code>
                  <span className="ui-pipe__run">#EV-42</span>
                  <span className="ui-spacer" />
                  <span className="ui-pipe__total">
                    <span data-pipe-total="">1m 14s</span>
                  </span>
                  <span
                    className="ui-chip ui-chip--ink ui-chip--live ui-pipe__chip"
                    data-pipe-chip=""
                    data-done="Verified"
                  >
                    Checking
                  </span>
                </div>
                <div className="ui-pipe__commit">
                  <span className="ui-avatar" data-tone="1">
                    AM
                  </span>
                  <span className="ui-pipe__msg">
                    Partitioned telemetry worker + API tests
                  </span>
                  <code className="ui-pipe__sha">f82d9b1</code>
                  <button
                    className="ui-btn ui-btn--ghost ui-btn--sm ui-pipe__btn"
                    type="button"
                    tabIndex={-1}
                    data-pipe-btn=""
                    data-done="Re-run"
                  >
                    Pause
                  </button>
                </div>
                <ol className="ui-pipe__steps">
                  <li className="ui-pipe__step is-done" data-step="checkout">
                    <span className="ui-pipe__ico" />
                    <span className="ui-pipe__name">
                      <span className="ui-pipe__tool" aria-hidden="true">
                        <img
                          data-icon="git"
                          src="/assets/icons/git.svg"
                          alt=""
                        />
                      </span>
                      <span className="ui-pipe__nm">Repo</span>
                    </span>
                    <code className="ui-pipe__cmd">git verify tag</code>
                    <span className="ui-pipe__time" data-time="">
                      3s
                    </span>
                    <span className="ui-pipe__bar">
                      <i />
                    </span>
                  </li>
                  <li className="ui-pipe__step is-done" data-step="install">
                    <span className="ui-pipe__ico" />
                    <span className="ui-pipe__name">
                      <span className="ui-pipe__tool" aria-hidden="true">
                        <img
                          data-icon="python"
                          src="/assets/icons/python.svg"
                          alt=""
                        />
                      </span>
                      <span className="ui-pipe__nm">Tests</span>
                    </span>
                    <code className="ui-pipe__cmd">pytest -q</code>
                    <span className="ui-pipe__time" data-time="">
                      29s
                    </span>
                    <span className="ui-pipe__bar">
                      <i />
                    </span>
                  </li>
                  <li
                    className="ui-pipe__step is-run"
                    data-step="test"
                    style={{ "--k": 0.65 } as CSSProperties}
                  >
                    <span className="ui-pipe__ico" />
                    <span className="ui-pipe__name">
                      <span className="ui-pipe__tool" aria-hidden="true">
                        <img
                          data-icon="postgres"
                          src="/assets/icons/postgres.svg"
                          alt=""
                        />
                      </span>
                      <span className="ui-pipe__nm">Schema</span>
                    </span>
                    <code className="ui-pipe__cmd">check_rls.sql</code>
                    <span className="ui-pipe__time" data-time="42s">
                      31s
                    </span>
                    <span className="ui-pipe__bar">
                      <i />
                    </span>
                  </li>
                  <li className="ui-pipe__step" data-step="build">
                    <span className="ui-pipe__ico" />
                    <span className="ui-pipe__name">
                      <span className="ui-pipe__tool" aria-hidden="true">
                        <img
                          data-icon="docker"
                          src="/assets/icons/docker.svg"
                          alt=""
                        />
                      </span>
                      <span className="ui-pipe__nm">Build</span>
                    </span>
                    <code className="ui-pipe__cmd">docker check</code>
                    <span className="ui-pipe__time" data-time="58s">
                      Queued
                    </span>
                    <span className="ui-pipe__bar">
                      <i />
                    </span>
                  </li>
                  <li className="ui-pipe__step" data-step="deploy">
                    <span className="ui-pipe__ico" />
                    <span className="ui-pipe__name">
                      <span className="ui-pipe__tool" aria-hidden="true">
                        <img
                          data-icon="react"
                          src="/assets/icons/react.svg"
                          alt=""
                        />
                      </span>
                      <span className="ui-pipe__nm">Publish</span>
                    </span>
                    <code className="ui-pipe__cmd">sign evidence</code>
                    <span className="ui-pipe__time" data-time="1m 14s">
                      Queued
                    </span>
                    <span className="ui-pipe__bar">
                      <i />
                    </span>
                  </li>
                </ol>
                <div className="ui-pipe__log" aria-hidden="true">
                  <span className="ui-pipe__line" data-step="checkout">
                    <b>$</b>git verify-commit f82d9b1
                  </span>
                  <span className="ui-pipe__line" data-step="install">
                    <b>$</b>pytest tests/test_ingest.py — 18 passed
                  </span>
                  <span className="ui-pipe__line is-on" data-step="test">
                    <b>$</b>psql -f migrations/rls_check.sql — 0 policy leaks
                  </span>
                  <span className="ui-pipe__line" data-step="build">
                    <b>$</b>docker build --target test — image verified
                  </span>
                  <span className="ui-pipe__line" data-step="deploy">
                    <b>$</b>passport publish --visibility employers_and_colleges
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. STUDENT, COMPANY, COLLEGE & INNOVATION CARDS (features-2x2, .g2) */}
      <section className="section g2" id="features" aria-labelledby="features-h">
        <div className="wrap">
          <div className="group">
            <div className="section-head">
              <h2 id="features-h">
                Four workspaces built around work proof.{" "}
                <span className="muted">
                  Students, companies, colleges, and reviewers in sync.
                </span>
              </h2>
            </div>

            <div className="grid">
              <article className="card card--row card--open span-6">
                <h3>Work Proof Passport controls</h3>
                <p>
                  Students bundle verified projects, tests, and endorsements,
                  and decide which artifacts employers or colleges can inspect.{" "}
                  <Link className="link" href="/for-students">
                    Explore student tools
                  </Link>
                </p>
                <div
                  className="panel"
                  data-fx="gradient-mesh"
                  data-fx-seed="11"
                >
                  <div className="stage stage--fade-b">
                    <div
                      className="at-right to-edge"
                      style={{ "--ax": "32px", "--ay": "44px" } as CSSProperties}
                      data-ui-loop=""
                    >
                      <div className="ui ui-panel ui-toggles" data-ui="toggles">
                        <div className="ui-head">
                          <div className="ui-title">Passport privacy</div>
                          <span className="ui-spacer" />
                          <div className="ui-meta" data-tg-count="">
                            4 of 5 shared
                          </div>
                        </div>
                        <ul className="ui-toggles__list">
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">
                                Completed project repositories
                              </span>
                              <span className="ui-tg__sub">
                                Public and recruiter links
                              </span>
                            </span>
                            <button
                              className="ui-switch is-on"
                              type="button"
                              role="switch"
                              aria-checked="true"
                              aria-label="Share completed project repositories"
                            >
                              <i />
                            </button>
                          </li>
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">
                                Employer project reviews
                              </span>
                              <span className="ui-tg__sub">
                                Signed rubric feedback
                              </span>
                            </span>
                            <button
                              className="ui-switch is-on"
                              type="button"
                              role="switch"
                              aria-checked="true"
                              aria-label="Share employer project reviews"
                            >
                              <i />
                            </button>
                          </li>
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">
                                Direct contact email
                              </span>
                              <span className="ui-tg__sub">
                                Hidden until shortlist
                              </span>
                            </span>
                            <button
                              className="ui-switch"
                              type="button"
                              role="switch"
                              aria-checked="false"
                              aria-label="Share direct contact email"
                            >
                              <i />
                            </button>
                          </li>
                          <li className="ui-tg">
                            <span className="ui-tg__text">
                              <span className="ui-tg__label">
                                College faculty endorsements
                              </span>
                              <span className="ui-tg__sub">
                                Department verification tag
                              </span>
                            </span>
                            <button
                              className="ui-switch is-on"
                              type="button"
                              role="switch"
                              aria-checked="true"
                              aria-label="Share college faculty endorsements"
                            >
                              <i />
                            </button>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              <article className="card card--row card--open span-6">
                <h3>Verified candidate discovery</h3>
                <p>
                  Companies publish internships, jobs, and real-world problem
                  briefs, then filter applicants by proven skill evidence.{" "}
                  <Link className="link" href="/for-companies">
                    Explore company tools
                  </Link>
                </p>
                <div
                  className="panel"
                  data-fx="gradient-mesh"
                  data-fx-seed="22"
                >
                  <div className="stage stage--fade-b">
                    <div
                      className="at-rise fit"
                      style={
                        {
                          "--fit-max": "380px",
                          "--ax": "max(24px, 50% - 190px)",
                          "--ay": "calc(100% - 188px)",
                          "--ay-sm": "24px",
                        } as CSSProperties
                      }
                    >
                      <div className="ui ui-notify" data-ui="notify">
                        <ul className="ui-notify__list" data-notify-list="">
                          <li className="ui-note">
                            <span
                              className="ui-agent ui-note__av"
                              aria-hidden="true"
                            />
                            <span className="ui-note__text">
                              <span className="ui-note__title">
                                Verified FastAPI brief<time>now</time>
                              </span>
                              <span className="ui-note__body">
                                Aarav Mehta · 92% match on Backend
                              </span>
                            </span>
                            <span className="ui-btn ui-btn--sm ui-note__btn">
                              Review
                            </span>
                          </li>
                          <li className="ui-note">
                            <span
                              className="ui-avatar ui-note__av"
                              data-tone="3"
                            >
                              KI
                            </span>
                            <span className="ui-note__text">
                              <span className="ui-note__title">
                                Kavya Iyer scored 94<time>8m</time>
                              </span>
                              <span className="ui-note__body">
                                Shortlisted for Kalpana Grid Systems
                              </span>
                            </span>
                          </li>
                          <li className="ui-note">
                            <span className="ui-note__ico" />
                            <span className="ui-note__text">
                              <span className="ui-note__title">
                                Project review signed<time>1h</time>
                              </span>
                              <span className="ui-note__body">
                                4.8/5 added to candidate passport
                              </span>
                            </span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>
          </div>

          <div className="grid">
            <article className="card card--row card--open span-6">
              <h3>Department placement tracking</h3>
              <p>
                Colleges track internship participation, partner organisations,
                faculty endorsements, and placement CSV exports in one place.{" "}
                <Link className="link" href="/for-colleges">
                  Explore college tools
                </Link>
              </p>
              <div className="panel" data-fx="gradient-mesh" data-fx-seed="33">
                <div className="stage stage--fade-b">
                  <div
                    className="at-rise fit"
                    style={
                      {
                        "--fit-max": "380px",
                        "--ax": "max(24px, 50% - 190px)",
                        "--ay": "44px",
                        "--ay-sm": "24px",
                      } as CSSProperties
                    }
                  >
                    <div
                      className="ui ui-panel ui-checks"
                      data-ui="checklist"
                    >
                      <div className="ui-checks__head">
                        <div className="ui-title">Department readiness</div>
                        <span className="ui-spacer" />
                        <div className="ui-meta" data-checks-count="">
                          3 of 5
                        </div>
                      </div>
                      <div className="ui-checks__bar">
                        <i
                          data-checks-bar=""
                          style={{ "--k": 0.6 } as CSSProperties}
                        />
                      </div>
                      <ul className="ui-checks__list">
                        <li className="ui-check is-done">
                          <span className="ui-check__box" />
                          <span className="ui-check__label">
                            Verify CSE 2027 cohort records
                          </span>
                        </li>
                        <li className="ui-check is-done">
                          <span className="ui-check__box" />
                          <span className="ui-check__label">
                            Sign partner problem brief MoU
                          </span>
                        </li>
                        <li className="ui-check is-done">
                          <span className="ui-check__box" />
                          <span className="ui-check__label">
                            Approve faculty capstone reviews
                          </span>
                        </li>
                        <li className="ui-check">
                          <span className="ui-check__box" />
                          <span className="ui-check__label">
                            Sync summer internship logs
                          </span>
                        </li>
                        <li className="ui-check">
                          <span className="ui-check__box" />
                          <span className="ui-check__label">
                            Export semester placement report
                          </span>
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </article>

            <article className="card card--row card--open span-6">
              <h3>Skill gap diagnostics</h3>
              <p>
                Compare demonstrated skill evidence against live role specs and
                follow ordered build tasks to raise industry readiness.{" "}
                <Link className="link" href="/features">
                  See skill gap engine
                </Link>
              </p>
              <div className="panel" data-fx="gradient-mesh" data-fx-seed="44">
                <div className="stage stage--fade-b">
                  <div
                    className="at-rise fit to-edge"
                    style={
                      {
                        "--fit-max": "380px",
                        "--ax": "max(24px, 50% - 190px)",
                        "--ay": "44px",
                        "--ay-sm": "24px",
                      } as CSSProperties
                    }
                  >
                    <div
                      className="ui ui-panel ui-stat"
                      data-ui="stat"
                      data-from="68"
                      data-to="84"
                      data-suffix="%"
                      data-ui-opts='{"fill":true}'
                    >
                      <div className="ui-stat__head">
                        <div className="ui-stat__top">
                          <span className="ui-stat__label">
                            Industry readiness index
                          </span>
                          <span className="ui-stat__range">Pilot cohort</span>
                        </div>
                        <div className="ui-stat__line">
                          <span className="ui-stat__num" data-stat-num="">
                            84%
                          </span>
                          <span className="ui-chip ui-chip--plain ui-stat__delta">
                            +16 pts
                          </span>
                          <span className="ui-stat__sub">
                            after 3 verified briefs
                          </span>
                        </div>
                      </div>
                      <div className="ui-stat__chart">
                        <svg
                          className="ui-stat__svg"
                          viewBox="0 0 400 120"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <path
                            className="ui-stat__grid"
                            d="M0 30.5H400M0 60.5H400M0 90.5H400"
                          />
                          <path
                            className="ui-stat__cover"
                            fillRule="evenodd"
                            d=""
                          />
                          <g className="ui-stat__bars">
                            <rect rx="3" x="0" y="68" width="24" height="52" />
                            <rect rx="3" x="34" y="62" width="24" height="58" />
                            <rect rx="3" x="68" y="55" width="24" height="65" />
                            <rect rx="3" x="102" y="50" width="24" height="70" />
                            <rect rx="3" x="136" y="44" width="24" height="76" />
                            <rect rx="3" x="170" y="39" width="24" height="81" />
                            <rect rx="3" x="204" y="34" width="24" height="86" />
                            <rect rx="3" x="238" y="29" width="24" height="91" />
                            <rect rx="3" x="272" y="24" width="24" height="96" />
                            <rect rx="3" x="306" y="21" width="24" height="99" />
                            <rect rx="3" x="340" y="16" width="24" height="104" />
                            <rect rx="3" x="374" y="12" width="26" height="108" />
                          </g>
                        </svg>
                        <div className="ui-stat__axis" aria-hidden="true">
                          <span>Week 1</span>
                          <span>Week 6</span>
                          <span>Week 12</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 4. WORKFLOW & LIQUID-TYPE MOMENT */}
      <section className="section" id="workflow" aria-labelledby="workflow-h">
        <div className="wrap ce-statement-wrap">
          <h2
            id="workflow-h"
            className="ce-statement-headline"
            data-moment="liquid-type"
            data-moment-opts='{"strength": 0.9}'
          >
            Verified work replaces unverified resumes.
          </h2>

          <div className="grid ce-workflow-cols">
            <div className="span-4">
              <span className="step-num">01</span>
              <h3>Industry project briefs</h3>
              <p>
                Students join open company problems or campus capstones, form
                project squads, and push code, SQL, and documentation.
              </p>
            </div>
            <div className="span-4">
              <span className="step-num">02</span>
              <h3>Signed mentor reviews</h3>
              <p>
                Authorised employers and college faculty evaluate deliverables
                against rubrics and attach signed evidence to the student
                passport.
              </p>
            </div>
            <div className="span-4">
              <span className="step-num">03</span>
              <h3>Campus skill matching</h3>
              <p>
                Hiring teams search candidates by verified skills while colleges
                monitor placement progress across every department.
              </p>
            </div>
          </div>

          <div className="ce-skill-grid" aria-label="Core verified skill tracks">
            <span className="ce-skill-chip">Python &amp; FastAPI</span>
            <span className="ce-skill-chip">PostgreSQL</span>
            <span className="ce-skill-chip">TypeScript &amp; React</span>
            <span className="ce-skill-chip">Next.js App Router</span>
            <span className="ce-skill-chip">REST API Security</span>
            <span className="ce-skill-chip">Docker &amp; CI</span>
            <span className="ce-skill-chip">Data Analytics</span>
            <span className="ce-skill-chip">System Architecture</span>
          </div>

          <p className="ce-mt-6">
            <Link className="link" href="/how-it-works">
              See full workflow
            </Link>
          </p>
        </div>
      </section>

      {/* 5. PRICING (placed between visual sections) */}
      <PricingSection />

      {/* 6. UNIQUE INNOVATIONS (tabs-tour on dark-band) */}
      <section
        className="section ground-inverse"
        id="innovation"
        aria-labelledby="innovation-h"
      >
        <div className="wrap">
          <div className="grid">
            <div className="span-5 ce-stack-5">
              <div className="section-head">
                <h2 id="innovation-h">
                  Eight modules in one platform.{" "}
                  <span className="muted">
                    India-first campus infrastructure built for global scale.
                  </span>
                </h2>
              </div>

              <div
                className="tabs"
                role="tablist"
                aria-label="Core platform innovations"
              >
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected="true"
                  aria-controls="tab-passport screen-passport"
                >
                  Work Proof Passport
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected="false"
                  aria-controls="tab-gap screen-gap"
                >
                  Skill Gap Engine
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected="false"
                  aria-controls="tab-exchange screen-exchange"
                >
                  Problem Exchange
                </button>
                <button
                  type="button"
                  role="tab"
                  className="tab"
                  aria-selected="false"
                  aria-controls="tab-bridge screen-bridge"
                >
                  Campus Bridge
                </button>
              </div>

              <div id="tab-passport" role="tabpanel" className="ce-stack-4">
                <p>
                  Every student maintains a tamper-evident career dossier of
                  projects, assessments, employer reviews, and faculty
                  endorsements with per-item sharing controls.
                </p>
                <Link className="link" href="/passport?slug=aarav-mehta">
                  Inspect sample passport
                </Link>
              </div>

              <div id="tab-gap" role="tabpanel" hidden className="ce-stack-4">
                <p>
                  Compare demonstrated skills directly against internship and
                  full-time job specifications to identify exact gaps and next
                  learning steps.
                </p>
                <Link className="link" href="/for-students">
                  Explore student tools
                </Link>
              </div>

              <div
                id="tab-exchange"
                role="tabpanel"
                hidden
                className="ce-stack-4"
              >
                <p>
                  Employers publish practical engineering and business problem
                  statements where student squads collaborate, deliver repos, and
                  earn verified feedback.
                </p>
                <Link className="link" href="/for-companies">
                  Publish a brief
                </Link>
              </div>

              <div
                id="tab-bridge"
                role="tabpanel"
                hidden
                className="ce-stack-4"
              >
                <p>
                  Universities verify student cohorts, approve industry
                  partnerships, track internship milestones, and export
                  department placement reports.
                </p>
                <Link className="link" href="/for-colleges">
                  See college tools
                </Link>
              </div>
            </div>

            <div className="frame frame--split span-6 start-7">
              <div className="stage stage--fade-br">
                <div
                  id="screen-passport"
                  className="at-rise to-edge"
                  style={
                    { "--w": "520px", "--ay": "36px" } as CSSProperties
                  }
                >
                  <div className="ui ui-doc" data-ui="doc">
                    <article className="ui-doc__page">
                      <div className="ui-doc__label">
                        Work Proof Passport · Pilot Dossier
                      </div>
                      <div className="ui-doc__title">EV Fleet Telemetry API</div>
                      <div className="ui-doc__text">
                        Built with{" "}
                        <mark className="ui-doc__mark is-on">
                          Python FastAPI and PostgreSQL
                        </mark>{" "}
                        to handle 1,200 simulated charger events per second.
                      </div>
                      <div className="ui-doc__text">
                        Reviewed by Aravind Mobility Labs and endorsed by NIT
                        Tiruchirappalli placement faculty.
                      </div>
                    </article>
                    <aside className="ui-doc__note ui-panel is-on">
                      <div className="ui-doc__kind">
                        <span className="ui-doc__dot" />
                        <span data-doc-kind="">Verified 4.8/5</span>
                      </div>
                      <div className="ui-doc__msg" data-doc-msg="">
                        Visible to verified companies and colleges.
                      </div>
                      <div className="ui-doc__where" data-doc-where="">
                        Passport privacy: Active
                      </div>
                    </aside>
                  </div>
                </div>

                <div
                  id="screen-gap"
                  hidden
                  className="at-rise fit"
                  style={
                    {
                      "--fit-max": "380px",
                      "--ax": "max(24px, 50% - 190px)",
                      "--ay": "44px",
                    } as CSSProperties
                  }
                >
                  <div className="ui ui-panel ui-checks" data-ui="checklist">
                    <div className="ui-checks__head">
                      <div className="ui-title">Backend Intern Skill Match</div>
                      <span className="ui-spacer" />
                      <div className="ui-meta" data-checks-count="">
                        2 of 3 met
                      </div>
                    </div>
                    <div className="ui-checks__bar">
                      <i
                        data-checks-bar=""
                        style={{ "--k": 0.67 } as CSSProperties}
                      />
                    </div>
                    <ul className="ui-checks__list">
                      <li className="ui-check is-done">
                        <span className="ui-check__box" />
                        <span className="ui-check__label">
                          Python &amp; FastAPI (Score 91)
                        </span>
                      </li>
                      <li className="ui-check is-done">
                        <span className="ui-check__box" />
                        <span className="ui-check__label">
                          PostgreSQL &amp; Indexing (Score 88)
                        </span>
                      </li>
                      <li className="ui-check">
                        <span className="ui-check__box" />
                        <span className="ui-check__label">
                          Next step: Docker CI brief
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div
                  id="screen-exchange"
                  hidden
                  className="at-rise fit"
                  style={
                    {
                      "--fit-max": "380px",
                      "--ax": "max(24px, 50% - 190px)",
                      "--ay": "44px",
                    } as CSSProperties
                  }
                >
                  <div className="ui ui-notify" data-ui="notify">
                    <ul className="ui-notify__list" data-notify-list="">
                      <li className="ui-note">
                        <span
                          className="ui-agent ui-note__av"
                          aria-hidden="true"
                        />
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Problem Exchange Brief Open<time>4 wks</time>
                          </span>
                          <span className="ui-note__body">
                            Charging Station Uptime Detector · ₹25,000 grant
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span className="ui-avatar ui-note__av" data-tone="1">
                          TS
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Trichy Telemetry Squad joined<time>3 members</time>
                          </span>
                          <span className="ui-note__body">
                            Tasks synced to GitHub repository
                          </span>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div
                  id="screen-bridge"
                  hidden
                  className="at-rise fit to-edge"
                  style={
                    {
                      "--fit-max": "380px",
                      "--ax": "max(24px, 50% - 190px)",
                      "--ay": "44px",
                    } as CSSProperties
                  }
                >
                  <div
                    className="ui ui-panel ui-stat"
                    data-ui="stat"
                    data-from="70"
                    data-to="86"
                    data-suffix="%"
                  >
                    <div className="ui-stat__head">
                      <div className="ui-stat__top">
                        <span className="ui-stat__label">
                          Campus placement tracking (pilot)
                        </span>
                        <span className="ui-stat__range">CSE Cohort</span>
                      </div>
                      <div className="ui-stat__line">
                        <span className="ui-stat__num" data-stat-num="">
                          86%
                        </span>
                        <span className="ui-chip ui-chip--plain ui-stat__delta">
                          Verified
                        </span>
                        <span className="ui-stat__sub">
                          students with 2+ artifacts
                        </span>
                      </div>
                    </div>
                    <div className="ui-stat__chart">
                      <svg
                        className="ui-stat__svg"
                        viewBox="0 0 400 120"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          className="ui-stat__grid"
                          d="M0 30.5H400M0 60.5H400M0 90.5H400"
                        />
                        <path
                          className="ui-stat__cover"
                          fillRule="evenodd"
                          d=""
                        />
                        <g className="ui-stat__bars">
                          <rect rx="3" x="0" y="60" width="24" height="60" />
                          <rect rx="3" x="34" y="54" width="24" height="66" />
                          <rect rx="3" x="68" y="48" width="24" height="72" />
                          <rect rx="3" x="102" y="42" width="24" height="78" />
                          <rect rx="3" x="136" y="36" width="24" height="84" />
                          <rect rx="3" x="170" y="30" width="24" height="90" />
                          <rect rx="3" x="204" y="25" width="24" height="95" />
                          <rect rx="3" x="238" y="20" width="24" height="100" />
                        </g>
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. PILOT STORIES & SAMPLE ANIMATED STATS (split 6/6 with visual) */}
      <section className="section" id="stories" aria-labelledby="stories-h">
        <div className="wrap">
          <div className="section-head">
            <h2 id="stories-h">
              Pilot demonstration records.{" "}
              <span className="muted">
                Representative student and employer workflows.
              </span>
            </h2>
          </div>

          <div className="grid ce-mt-7">
            <div className="span-6 ce-stack-6">
              <figure className="quote">
                <blockquote>
                  &ldquo;Sharing my verified EV telemetry repository, employer
                  rubric feedback, and department endorsement in one Work Proof
                  Passport replaced three rounds of manual screening.&rdquo;
                </blockquote>
                <div className="person ce-mt-6">
                  <div className="avatar" aria-hidden="true">
                    AM
                  </div>
                  <div>
                    <strong>Aarav Mehta &middot; Pilot demonstration story</strong>
                    <br />
                    <span className="t-small">
                      B.Tech CSE, NIT Tiruchirappalli (Demo dataset)
                    </span>
                  </div>
                </div>
              </figure>

              <div className="grid" data-moment="counter-rolls">
                <div className="span-6">
                  <p className="t-stat">84%</p>
                  <p className="t-small">
                    Sample pilot readiness score across 3 verified briefs
                  </p>
                </div>
                <div className="span-6">
                  <p className="t-stat">92%</p>
                  <p className="t-small">
                    Skill match on Backend Engineering Intern benchmark
                  </p>
                </div>
              </div>
            </div>

            <div className="frame frame--split span-6 start-7">
              <div className="stage stage--fade-b">
                <div
                  className="at-rise fit"
                  style={
                    {
                      "--fit-max": "420px",
                      "--ax": "max(24px, 50% - 210px)",
                      "--ay": "44px",
                      "--ay-sm": "24px",
                    } as CSSProperties
                  }
                >
                  <div className="ui ui-notify" data-ui="notify">
                    <ul className="ui-notify__list" data-notify-list="">
                      <li className="ui-note">
                        <span
                          className="ui-avatar ui-note__av"
                          data-tone="1"
                        >
                          RR
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Employer pilot story<time>4.8/5</time>
                          </span>
                          <span className="ui-note__body">
                            Raghavendra Rao shortlisted 6 interns by FastAPI
                            evidence
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span
                          className="ui-avatar ui-note__av"
                          data-tone="3"
                        >
                          MS
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            College pilot story<time>Cohort</time>
                          </span>
                          <span className="ui-note__body">
                            Dr. Meenakshi Sundaram verified CSE capstone reviews
                          </span>
                        </span>
                      </li>
                      <li className="ui-note">
                        <span
                          className="ui-avatar ui-note__av"
                          data-tone="4"
                        >
                          KI
                        </span>
                        <span className="ui-note__text">
                          <span className="ui-note__title">
                            Student squad story<time>Demo</time>
                          </span>
                          <span className="ui-note__body">
                            Kavya Iyer delivered SQL partition views with team
                          </span>
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8. INTEGRATIONS DIAGRAM */}
      <section
        className="section ground-surface"
        id="integrations"
        aria-labelledby="integrations-h"
      >
        <div className="wrap">
          <div className="grid">
            <div className="span-5 ce-stack-5">
              <h2 id="integrations-h">
                PostgreSQL, Supabase, and FastAPI core.{" "}
                <span className="muted">
                  Evidence stored with strict access policies.
                </span>
              </h2>
              <p>
                Repositories, uploaded deliverables, and verified assessments
                map into a relational schema with row-level permissions and
                audit logging on every status change.
              </p>
              <Link className="link" href="/about">
                Read architecture and security
              </Link>
            </div>
            <div className="span-6 start-7">
              <div className="panel" style={{ "--p-h": "480px" } as CSSProperties}>
                <div className="dg" data-dg-still="" data-diagram={HUB_DIAGRAM} />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section
        className="section"
        id="faq"
        style={{ "--hm": 2 } as CSSProperties}
        aria-labelledby="faq-h"
      >
        <div className="wrap">
          <div className="grid">
            <div className="span-5 ce-stack-4">
              <h2 id="faq-h">Questions</h2>
              <p>
                Eligibility, Work Proof Passport privacy, and pilot data rules.
              </p>
              <Link className="link" href="/contact">
                Contact support
              </Link>
            </div>

            <div className="faq span-6 start-7">
              <div className="faq__item">
                <h3>Who can join the initial Career Ecosystem pilot?</h3>
                <p>
                  The pilot supports adults aged 18 and above across Indian
                  colleges, employers, and placement teams, with multi-region
                  support ready for global campuses.
                </p>
              </div>
              <div className="faq__item">
                <h3>What controls do students have over their passport?</h3>
                <p>
                  Students decide per section whether project evidence,
                  assessment results, employer reviews, endorsements, CGPA, and
                  contact email appear on public or recruiter links.
                </p>
              </div>
              <div className="faq__item">
                <h3>Are AI features simulated if no model is connected?</h3>
                <p>
                  No. Skill Gap Intelligence and Career Path recommendations use
                  transparent, deterministic skill matching against opportunity
                  requirements without fabricating AI outputs.
                </p>
              </div>
              <div className="faq__item">
                <h3>Are the counts and stories on this homepage live stats?</h3>
                <p>
                  No. All profiles, ratings, and readiness scores displayed
                  publicly are clearly marked pilot demonstration records until
                  organisations connect live databases.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
