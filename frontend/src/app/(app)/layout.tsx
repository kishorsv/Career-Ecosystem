import type { ReactNode } from "react";
import "./dashboard.css";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <div className="ce-app-root">{children}</div>;
}
