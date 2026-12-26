import type { ReactNode } from "react";
import Link from "next/link";

interface PageHeaderProps {
  badge: string;
  title: string;
  lead: string;
  primaryCta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  aside?: ReactNode;
  headingId: string;
}

export function PageHeader({
  badge,
  title,
  lead,
  primaryCta,
  secondaryCta,
  aside,
  headingId,
}: PageHeaderProps) {
  return (
    <div className="grid">
      <div className={`${aside ? "span-7" : "span-9"} ce-stack-5`}>
        <span className="ce-badge">{badge}</span>
        <h1 id={headingId}>{title}</h1>
        <p className="t-lead">{lead}</p>
        {(primaryCta || secondaryCta) && (
          <div className="btn-row">
            {primaryCta && (
              <Link className="btn btn--primary" href={primaryCta.href}>
                {primaryCta.label}
              </Link>
            )}
            {secondaryCta && (
              <Link className="btn btn--secondary" href={secondaryCta.href}>
                {secondaryCta.label}
              </Link>
            )}
          </div>
        )}
      </div>
      {aside && <div className="span-5 ce-auth-panel ce-stack-4">{aside}</div>}
    </div>
  );
}
