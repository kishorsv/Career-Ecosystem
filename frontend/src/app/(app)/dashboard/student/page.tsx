"use client";

import { useState } from "react";
import { LayoutDashboard } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";

export default function StudentDashboardPage() {
  const [tab, setTab] = useState("overview");
  return (
    <DashboardShell
      role="student"
      title="Student Workspace"
      subtitle="Work Proof Passport, opportunities, and readiness"
      navItems={[{ id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> }]}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="ce-card p-6">Initializing Student Dashboard in Stage 2...</div>
    </DashboardShell>
  );
}
