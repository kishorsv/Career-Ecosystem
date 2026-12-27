"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log digest only — never expose raw internal stack traces to end users
    console.error("app_boundary_error", { digest: error.digest || "none" });
  }, [error.digest]);

  return (
    <main
      style={{
        minHeight: "70vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "520px",
          width: "100%",
          borderRadius: "16px",
          border: "1px solid rgba(31,48,56,0.14)",
          padding: "32px",
          background: "#fff",
        }}
        role="alert"
      >
        <p style={{ fontSize: "12px", fontWeight: 600, color: "#0d7480", margin: 0 }}>
          CAREER ECOSYSTEM
        </p>
        <h1 style={{ fontSize: "24px", marginTop: "8px", marginBottom: "8px" }}>
          Something went wrong while loading this view
        </h1>
        <p style={{ fontSize: "14px", color: "#5d6b72", lineHeight: 1.5 }}>
          Your workspace data is safe. Please retry this screen or return to the
          homepage.
          {error.digest ? ` Reference ID: ${error.digest}` : ""}
        </p>
        <div style={{ display: "flex", gap: "12px", marginTop: "20px", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={reset}
            style={{
              background: "#0d7480",
              color: "#fff",
              border: "none",
              borderRadius: "999px",
              padding: "10px 20px",
              fontSize: "13px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try Again
          </button>
          <Link
            href="/"
            style={{
              border: "1px solid rgba(31,48,56,0.2)",
              color: "#1f3038",
              borderRadius: "999px",
              padding: "10px 20px",
              fontSize: "13px",
              textDecoration: "none",
            }}
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}
