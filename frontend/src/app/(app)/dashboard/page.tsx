"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getDashboardPath, getStoredSession } from "@/lib/api";

export default function DashboardRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    const session = getStoredSession();
    if (!session) {
      router.replace("/login");
      return;
    }
    router.replace(getDashboardPath(session.user.role));
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center p-8 text-sm opacity-75">
      Routing to your Career Ecosystem workspace...
    </div>
  );
}
