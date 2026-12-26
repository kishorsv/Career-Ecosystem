"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { apiRequest } from "@/lib/api";

function ContactFormInner() {
  const params = useSearchParams();
  const initialTopic = params.get("topic") || "general";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      nextErrors.email = "Enter a valid work or campus email address.";
    if (message.trim().length < 12)
      nextErrors.message = "Share at least 12 characters describing your request.";

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setStatusMessage(null);
    const res = await apiRequest<{ status: string; reference_id: string }>(
      "/api/public/contact",
      {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          organisation: organisation.trim(),
          topic,
          message: message.trim(),
        }),
      }
    );
    setSubmitting(false);

    if (res.data) {
      setStatusMessage(
        `Enquiry recorded (Ref ${res.data.reference_id}). Our India campus and employer team replies within 1 business day.`
      );
      setName("");
      setEmail("");
      setOrganisation("");
      setMessage("");
    } else if (!res.fromBackend) {
      setStatusMessage(
        "Enquiry validated locally. Connect the FastAPI & PostgreSQL backend (Stages 6–8) to submit and persist enquiries."
      );
    } else {
      setErrors({ form: res.error || "Unable to submit enquiry." });
    }
  };

  return (
    <div className="ce-auth-panel">
      <form onSubmit={handleSubmit} noValidate className="ce-field-grid">
        <div>
          <label className="ce-label" htmlFor="contact-name">
            Full name
          </label>
          <input
            id="contact-name"
            className="ce-input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          {errors.name && <p className="ce-error-msg">{errors.name}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor="contact-email">
            Email address
          </label>
          <input
            id="contact-email"
            className="ce-input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          {errors.email && <p className="ce-error-msg">{errors.email}</p>}
        </div>

        <div>
          <label className="ce-label" htmlFor="contact-org">
            College or company name
          </label>
          <input
            id="contact-org"
            className="ce-input"
            type="text"
            value={organisation}
            onChange={(e) => setOrganisation(e.target.value)}
          />
        </div>

        <div>
          <label className="ce-label" htmlFor="contact-topic">
            Topic
          </label>
          <select
            id="contact-topic"
            className="ce-select"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            <option value="general">General platform question</option>
            <option value="college">College pilot onboarding</option>
            <option value="company">Employer hiring &amp; Problem Exchange</option>
            <option value="security">Security &amp; verification review</option>
          </select>
        </div>

        <div>
          <label className="ce-label" htmlFor="contact-message">
            Message
          </label>
          <textarea
            id="contact-message"
            className="ce-textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
          {errors.message && <p className="ce-error-msg">{errors.message}</p>}
        </div>

        {errors.form && <p className="ce-error-msg">{errors.form}</p>}
        {statusMessage && (
          <div className="ce-success-msg" role="status">
            {statusMessage}
          </div>
        )}

        <div>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? "Sending enquiry..." : "Send enquiry"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ContactPage() {
  return (
    <div className="ce-public-inner">
      <main id="top">
        <section className="section section--auto" aria-labelledby="contact-h">
          <div className="wrap">
            <div className="grid">
              <div className="span-5 ce-stack-5">
                <span className="ce-badge">Contact &amp; Onboarding</span>
                <h1 id="contact-h">Talk with the Career Ecosystem team.</h1>
                <p className="t-lead">
                  Launching in Bengaluru, Chennai, Mumbai, Hyderabad, and
                  global partner campuses. Reach out for university pilot
                  onboarding, employer verification, or compliance enquiries.
                </p>
                <div className="ce-stack-3">
                  <p className="t-small muted">
                    Pilot office: Indiranagar, Bengaluru, India
                  </p>
                  <p className="t-small muted">
                    Support response SLA: Within 1 business day
                  </p>
                </div>
              </div>

              <div className="span-6 start-7">
                <Suspense fallback={<div className="ce-auth-panel">Loading form...</div>}>
                  <ContactFormInner />
                </Suspense>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
