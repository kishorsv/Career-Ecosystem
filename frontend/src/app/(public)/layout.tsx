import Link from "next/link";
import type { ReactNode } from "react";
import { PublicFooter } from "@/components/PublicFooter";
import { PublicKitBridge } from "@/components/PublicKitBridge";
import { PublicNav } from "@/components/PublicNav";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PublicNav />
      <PublicKitBridge />
      {children}
      <PublicFooter />
      <nav className="actionbar" aria-label="Quick actions">
        <Link className="btn btn--primary" href="/register">
          Start free
        </Link>
      </nav>
    </>
  );
}
