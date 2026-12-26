"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  LogOut,
  Menu,
  Moon,
  Shield,
  Sun,
  X,
} from "lucide-react";
import {
  createDemoSession,
  getDashboardPath,
  getSavedTheme,
  getStoredSession,
  saveTheme,
  setStoredSession,
} from "@/lib/api";
import type { User, UserRole } from "@/lib/types";

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
}

interface DashboardShellProps {
  role: UserRole;
  title: string;
  subtitle: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  children: ReactNode;
}

export function DashboardShell({
  role,
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const savedTheme = getSavedTheme();
    if (savedTheme === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
      queueMicrotask(() => setTheme("dark"));
    } else {
      document.documentElement.removeAttribute("data-theme");
    }

    const session = getStoredSession();
    if (!session) {
      const demo = createDemoSession(role);
      queueMicrotask(() => setUser(demo.user));
      return;
    }
    queueMicrotask(() => setUser(session.user));
  }, [role, pathname]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    saveTheme(next);
    if (next === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
  };

  const handleLogout = () => {
    setStoredSession(null);
    router.push("/login");
  };

  const switchRolePreview = (nextRole: UserRole) => {
    const session = createDemoSession(nextRole);
    setUser(session.user);
    router.push(getDashboardPath(nextRole));
  };

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-current/10 bg-white dark:bg-[#141c21] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-current/10 px-5">
          <Link href="/" className="flex items-center gap-2 font-medium text-base">
            <span
              className="inline-block h-5 w-5 rounded bg-[#0d7480]"
              aria-hidden="true"
            />
            <span>Career Ecosystem</span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-3 px-3 text-[11px] font-medium uppercase tracking-wider opacity-55">
            {title}
          </div>
          <nav className="space-y-1" aria-label={`${title} navigation`}>
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                    active
                      ? "bg-[#0d7480] text-white"
                      : "hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-current/10 pt-4">
            <div className="mb-2 px-3 text-[11px] font-medium uppercase tracking-wider opacity-55">
              Switch Role Preview
            </div>
            <div className="grid grid-cols-2 gap-1.5 px-2">
              {(["student", "company", "college", "admin"] as const).map(
                (r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => switchRolePreview(r)}
                    className={`rounded-md border px-2 py-1 text-xs capitalize transition ${
                      role === r
                        ? "border-[#0d7480] bg-[#0d7480]/10 font-medium text-[#0d7480]"
                        : "border-current/15 opacity-75 hover:opacity-100"
                    }`}
                  >
                    {r}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-current/10 p-4 text-xs">
          <div className="font-medium">{user?.full_name || "Pilot User"}</div>
          <div className="truncate opacity-65">{user?.email || ""}</div>
          <div className="mt-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium capitalize text-[#0d7480]">
              <Shield className="h-3 w-3" /> {role}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 opacity-70 hover:opacity-100"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 flex-col bg-white p-4 dark:bg-[#141c21]">
            <div className="flex items-center justify-between border-b border-current/10 pb-3">
              <span className="font-medium">{title}</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTabChange(item.id);
                    setMobileOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    activeTab === item.id
                      ? "bg-[#0d7480] text-white"
                      : "hover:bg-black/5"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
            <div className="mt-3 border-t border-current/10 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-current/20 py-2 text-xs font-medium"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-current/10 bg-white px-4 dark:bg-[#141c21] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-current/15 p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="text-base font-medium leading-tight">{title}</div>
              <div className="text-xs opacity-65">{subtitle}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-700 dark:text-amber-300 sm:inline-flex">
              Demo Pilot Workspace
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light and dark theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-current/15 hover:bg-black/5 dark:hover:bg-white/5"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link
              href="/"
              className="rounded-lg border border-current/15 px-3 py-1.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
            >
              Public Site
            </Link>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 lg:p-8">{children}</div>
      </div>
    </div>
  );
}
