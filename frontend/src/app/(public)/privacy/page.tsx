export default function PrivacyPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="priv-h">
          <div className="wrap">
            <div className="span-8 ce-stack-5">
              <span className="ce-badge">Privacy &amp; Data Consent</span>
              <h1 id="priv-h">Privacy Policy</h1>
              <p className="t-lead">
                Career Ecosystem stores student Work Proof Passports, skill
                assessment results, and institutional endorsements under
                explicit user consent and role-scoped PostgreSQL policies.
              </p>
              <h3>1. Adult Pilot Scope</h3>
              <p className="muted">
                This pilot is designed strictly for adults aged 18 years and
                older. Accounts require explicit age attestation at
                registration.
              </p>
              <h3>2. Granular Passport Controls</h3>
              <p className="muted">
                Students control visibility independently for public portfolio
                slugs, contact email, CGPA, assessment scores, employer reviews,
                and college endorsements.
              </p>
              <h3>3. Security &amp; Audit Logs</h3>
              <p className="muted">
                File uploads enforce MIME type allowlists and size caps.
                Verification approvals, role grants, and moderation actions are
                recorded in immutable audit logs.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
