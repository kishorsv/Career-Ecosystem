export default function DashboardLoading() {
  return (
    <div
      style={{
        minHeight: "60vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        fontSize: "14px",
        opacity: 0.75,
      }}
      role="status"
      aria-live="polite"
    >
      Loading workspace...
    </div>
  );
}
