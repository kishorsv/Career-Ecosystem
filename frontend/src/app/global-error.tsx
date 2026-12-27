"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#f7f9fa", color: "#1f3038" }}>
        <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: "24px" }}>
          <div style={{ maxWidth: "480px", background: "#fff", borderRadius: "16px", padding: "32px", border: "1px solid #d5dfe3" }}>
            <h1 style={{ fontSize: "22px", marginTop: 0 }}>Service temporarily unavailable</h1>
            <p style={{ fontSize: "14px", color: "#5d6b72", lineHeight: 1.5 }}>
              An unexpected error occurred. Internal details have been withheld for security.
              {error.digest ? ` Ref: ${error.digest}` : ""}
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ marginTop: "12px", background: "#0d7480", color: "#fff", border: 0, borderRadius: "999px", padding: "10px 20px", cursor: "pointer" }}
            >
              Reload Application
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
