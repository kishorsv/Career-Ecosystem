"use client";

import { useState } from "react";
import { Building2 } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";

export default function CompanyDashboardPage() {
  const [tab, setTab] = useState("overview");
  return (
    <DashboardShell
      role="company"
      title="Company Workspace"
      subtitle="Opportunities, talent search, and verified project reviews"
      navItems={[{ id: "overview", label: "Overview", icon: <Building2 className="h-4 w-4" /> }]}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="ce-card p-6">Initializing Company Dashboard in Stage 3...</div>
    </DashboardShell>
  );
}
