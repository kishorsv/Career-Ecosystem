"use client";

import { useState } from "react";
import { GraduationCap } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";

export default function CollegeDashboardPage() {
  const [tab, setTab] = useState("overview");
  return (
    <DashboardShell
      role="college"
      title="College Workspace"
      subtitle="Departments, placements, and company partnerships"
      navItems={[{ id: "overview", label: "Overview", icon: <GraduationCap className="h-4 w-4" /> }]}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="ce-card p-6">Initializing College Dashboard in Stage 4...</div>
    </DashboardShell>
  );
}
