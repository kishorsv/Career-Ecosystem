import Link from "next/link";

export default function NotFound() {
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
      <div style={{ maxWidth: "480px", textAlign: "center" }}>
        <p style={{ fontSize: "12px", fontWeight: 600, color: "#0d7480", letterSpacing: "0.08em" }}>
          ERROR 404
        </p>
        <h1 style={{ fontSize: "30px", margin: "8px 0 12px" }}>Page not found</h1>
        <p style={{ fontSize: "14px", color: "#5d6b72", lineHeight: 1.6 }}>
          The requested page does not exist or may have moved.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
          <Link
            href="/"
            style={{ background: "#0d7480", color: "#fff", padding: "10px 20px", borderRadius: "999px", fontSize: "13px", fontWeight: 600, textDecoration: "none" }}
          >
            Go Home
          </Link>
          <Link
            href="/pricing"
            style={{ border: "1px solid rgba(31,48,56,0.2)", color: "#1f3038", padding: "10px 20px", borderRadius: "999px", fontSize: "13px", textDecoration: "none" }}
          >
            View Pricing
          </Link>
          <Link
            href="/login"
            style={{ border: "1px solid rgba(31,48,56,0.2)", color: "#1f3038", padding: "10px 20px", borderRadius: "999px", fontSize: "13px", textDecoration: "none" }}
          >
            Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}
