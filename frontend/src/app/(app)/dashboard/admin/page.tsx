"use client";

import { useState } from "react";
import { ShieldAlert } from "lucide-react";
import { DashboardShell } from "@/components/DashboardShell";

export default function AdminDashboardPage() {
  const [tab, setTab] = useState("overview");
  return (
    <DashboardShell
      role="admin"
      title="Admin Console"
      subtitle="Verification queues, moderation, and audit logs"
      navItems={[{ id: "overview", label: "Overview", icon: <ShieldAlert className="h-4 w-4" /> }]}
      activeTab={tab}
      onTabChange={setTab}
    >
      <div className="ce-card p-6">Initializing Admin Dashboard in Stage 5...</div>
    </DashboardShell>
  );
}
