"use client";

import { useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/api";
import type { PartnershipType } from "@/lib/types";

interface PartnershipEnquiryFormProps {
  defaultType: Exclude<PartnershipType, "contact">;
  heading?: string;
  description?: string;
  submitLabel?: string;
  sourceChannel?: string;
  allowTypeSelection?: boolean;
}

export function PartnershipEnquiryForm({
  defaultType,
  heading,
  description,
  submitLabel = "Submit Partnership Enquiry",
  sourceChannel = "website",
  allowTypeSelection = false,
}: PartnershipEnquiryFormProps) {
  const [enquiryType, setEnquiryType] = useState<Exclude<PartnershipType, "contact">>(defaultType);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [roleTitle, setRoleTitle] = useState("");
  const [cohortOrSize, setCohortOrSize] = useState("");
  const [timeline, setTimeline] = useState("Next 30 days (Pilot)");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErr: Record<string, string> = {};
    if (fullName.trim().length < 2) nextErr.fullName = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErr.email = "Enter a valid work or campus email address.";
    }
    if (message.trim().length < 12) {
      nextErr.message = "Share at least 12 characters about your goals.";
    }
    if (!consent) {
      nextErr.consent = "Please accept contact consent to submit this enquiry.";
    }
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    setSubmitting(true);
    setSuccessRef(null);
    const res = await apiRequest<{ status: string; reference_id: string }>(
      "/api/public/partnerships",
      {
        method: "POST",
        body: JSON.stringify({
          enquiry_type: enquiryType,
          full_name: fullName.trim(),
          email: email.trim(),
          organisation_name: organisation.trim(),
          city: city.trim() || "Bengaluru",
          role_title: roleTitle.trim(),
          cohort_or_team_size: cohortOrSize.trim(),
          target_timeline: timeline,
          source_channel: sourceChannel,
          message: message.trim(),
          consent_accepted: true,
        }),
      }
    );
    setSubmitting(false);

    if (res.data?.reference_id) {
      setSuccessRef(res.data.reference_id);
      setFullName("");
      setEmail("");
      setOrganisation("");
      setRoleTitle("");
      setCohortOrSize("");
      setMessage("");
      setConsent(false);
    } else {
      setErrors({ form: res.error || "Unable to submit enquiry. Please retry." });
    }
  };

  return (
    <div className="ce-auth-panel">
      {heading && <h3>{heading}</h3>}
      {description && (
        <p className="t-small muted" style={{ marginTop: "var(--s-2)", marginBottom: "var(--s-4)" }}>
          {description}
        </p>
      )}
      <form onSubmit={handleSubmit} noValidate className="ce-field-grid">
        {allowTypeSelection && (
          <div>
            <label className="ce-label" htmlFor={`prt-type-${defaultType}`}>
              Partnership track
            </label>
            <select
              id={`prt-type-${defaultType}`}
              className="ce-select"
              value={enquiryType}
              onChange={(e) =>
                setEnquiryType(e.target.value as Exclude<PartnershipType, "contact">)
              }
            >
              <option value="college">College / Placement Office Pilot</option>
              <option value="startup">Startup Partner (Mysuru / Bengaluru)</option>
              <option value="company">Established Company Hiring Partner</option>
              <option value="mentor">Industry Mentor / Reviewer</option>
              <option value="sponsor">Project Challenge Sponsor</option>
              <option value="demo">Product Walkthrough / Demo Request</option>
            </select>
          </div>
        )}

        <div>
          <label className="ce-label" htmlFor={`prt-name-${defaultType}`}>
            Full name
          </label>
          <input
            id={`prt-name-${defaultType}`}
            className="ce-input"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            required
          />
          {errors.fullName && <p className="ce-error-msg">{errors.fullName}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-email-${defaultType}`}>
            Work or campus email
          </label>
          <input
            id={`prt-email-${defaultType}`}
            className="ce-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            required
          />
          {errors.email && <p className="ce-error-msg">{errors.email}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-org-${defaultType}`}>
            Organisation / College name
          </label>
          <input
            id={`prt-org-${defaultType}`}
            className="ce-input"
            type="text"
            value={organisation}
            onChange={(e) => setOrganisation(e.target.value)}
          />
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-city-${defaultType}`}>
            City / Pilot Hub
          </label>
          <select
            id={`prt-city-${defaultType}`}
            className="ce-select"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          >
            <option value="Mysuru">Mysuru, Karnataka (Initial Pilot)</option>
            <option value="Bengaluru">Bengaluru, Karnataka (Initial Pilot)</option>
            <option value="Other India">Other Indian City (Waitlist)</option>
            <option value="Global">International / Global (Waitlist)</option>
          </select>
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-role-${defaultType}`}>
            Your role / title
          </label>
          <input
            id={`prt-role-${defaultType}`}
            className="ce-input"
            type="text"
            placeholder="e.g. Placement Officer, CTO, Hiring Lead"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
          />
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-size-${defaultType}`}>
            Student cohort or hiring team size
          </label>
          <input
            id={`prt-size-${defaultType}`}
            className="ce-input"
            type="text"
            placeholder="e.g. 120 students, 5 engineers"
            value={cohortOrSize}
            onChange={(e) => setCohortOrSize(e.target.value)}
          />
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-time-${defaultType}`}>
            Target timeline
          </label>
          <select
            id={`prt-time-${defaultType}`}
            className="ce-select"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
          >
            <option value="Next 30 days (Pilot)">Next 30 days (Validation / Pilot)</option>
            <option value="31-60 days">31–60 days (Cohort Onboarding)</option>
            <option value="61-90 days">61–90 days (Next Semester / Hiring Cycle)</option>
            <option value="Exploring">Just exploring right now</option>
          </select>
        </div>

        <div>
          <label className="ce-label" htmlFor={`prt-msg-${defaultType}`}>
            How can we collaborate?
          </label>
          <textarea
            id={`prt-msg-${defaultType}`}
            className="ce-textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-invalid={Boolean(errors.message)}
            placeholder="Share your goals, pilot timeline, project themes, or questions..."
            required
          />
          {errors.message && <p className="ce-error-msg">{errors.message}</p>}
        </div>

        <label
          htmlFor={`prt-consent-${defaultType}`}
          style={{ display: "flex", gap: "10px", alignItems: "flex-start", fontSize: "0.875rem" }}
        >
          <input
            id={`prt-consent-${defaultType}`}
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            style={{ marginTop: "3px" }}
          />
          <span className="muted">
            I consent to Career Ecosystem storing this enquiry to follow up on
            partnership onboarding or product demos. No spam lists.
          </span>
        </label>
        {errors.consent && <p className="ce-error-msg">{errors.consent}</p>}
        {errors.form && <p className="ce-error-msg">{errors.form}</p>}

        {successRef && (
          <div className="ce-success-msg" role="status">
            Enquiry received and logged in our partnership CRM (Ref{" "}
            <strong>{successRef}</strong>). We follow up on Mysuru &amp; Bengaluru
            pilot enquiries directly by email.
          </div>
        )}

        <div>
          <button
            className="btn btn--primary"
            type="submit"
            disabled={submitting}
            style={{ width: "100%", justifyContent: "center" }}
          >
            {submitting ? "Submitting..." : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
