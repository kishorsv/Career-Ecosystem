"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  User as UserIcon,
  X,
} from "lucide-react";
import {
  apiRequest,
  createDemoSession,
  getDashboardPath,
  getSavedTheme,
  getStoredSession,
  hasLiveServerSession,
  saveTheme,
  setStoredSession,
} from "@/lib/api";
import type { NotificationItem, User, UserRole } from "@/lib/types";

export interface NavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface DashboardShellProps {
  role: UserRole;
  title: string;
  subtitle: string;
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  searchPlaceholder?: string;
  notifications?: NotificationItem[];
  onMarkAllRead?: () => void;
  profileTabId?: string;
  settingsTabId?: string;
  notificationsTabId?: string;
  children: ReactNode;
}

export function DashboardShell({
  role,
  title,
  subtitle,
  navItems,
  activeTab,
  onTabChange,
  searchQuery = "",
  onSearchChange,
  searchPlaceholder = "Search workspace...",
  notifications = [],
  onMarkAllRead,
  profileTabId = "profile",
  settingsTabId = "settings",
  notificationsTabId = "notifications",
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [liveSession, setLiveSession] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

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
      queueMicrotask(() => {
        setUser(demo.user);
        setLiveSession(false);
      });
      return;
    }
    queueMicrotask(() => {
      setUser(session.user);
      setLiveSession(hasLiveServerSession(session));
    });
  }, [role, pathname]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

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

  const handleLogout = async () => {
    await apiRequest("/api/auth/logout", { method: "POST" });
    setStoredSession(null);
    router.push("/login");
  };

  const switchRolePreview = (nextRole: UserRole) => {
    const session = createDemoSession(nextRole);
    setUser(session.user);
    setProfileOpen(false);
    router.push(getDashboardPath(nextRole));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const activeNav = navItems.find((item) => item.id === activeTab);
  const hasProfileTab = navItems.some((item) => item.id === profileTabId);
  const hasSettingsTab = navItems.some((item) => item.id === settingsTabId);
  const hasNotifTab = navItems.some((item) => item.id === notificationsTabId);

  return (
    <div className="flex min-h-screen">
      <a href="#main-content" className="ce-skip-link">
        Skip to main content
      </a>
      {/* Desktop Sidebar — strictly role-scoped navigation */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-current/10 bg-white dark:bg-[#141c21] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-current/10 px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold text-base">
            <span
              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0d7480] text-xs font-bold text-white"
              aria-hidden="true"
            >
              CE
            </span>
            <span>Career Ecosystem</span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <div className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider opacity-55">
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
                  aria-current={active ? "page" : undefined}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition ${
                    active
                      ? "bg-[#0d7480] text-white shadow-xs"
                      : "hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0">{item.icon}</span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[#0d7480]/12 text-[#0d7480] dark:text-[#6fd8e4]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-current/10 p-4 text-xs">
          <div className="font-semibold">{user?.full_name || "Pilot User"}</div>
          <div className="truncate opacity-65">{user?.email || ""}</div>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0d7480]/10 px-2 py-0.5 text-[11px] font-medium capitalize text-[#0d7480] dark:text-[#6fd8e4]">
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
              <span className="font-semibold">{title}</span>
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
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    activeTab === item.id
                      ? "bg-[#0d7480] text-white"
                      : "hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span className="rounded-full bg-current/15 px-1.5 py-0.5 text-[10px]">
                      {item.badge}
                    </span>
                  )}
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
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-current/10 bg-white/95 px-4 backdrop-blur dark:bg-[#141c21]/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg border border-current/15 p-2 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden min-w-0 sm:block">
              <div className="truncate text-sm font-semibold leading-tight">{title}</div>
              <div className="truncate text-xs opacity-65">{subtitle}</div>
            </div>
          </div>

          {/* Search input */}
          {onSearchChange && (
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="ce-input-ctrl pl-9 pr-8"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 opacity-55 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Top-right controls: Theme, Notifications, Profile Menu */}
          <div className="flex items-center gap-2">
            <span
              className={`hidden rounded-full border px-2.5 py-1 text-[11px] font-medium xl:inline-flex ${
                liveSession
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              }`}
            >
              {liveSession ? "Server API Session" : "Demo Workspace"}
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

            {/* Notifications popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-current/15 hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#0d7480] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-current/15 bg-white p-3 shadow-xl dark:bg-[#161f25]">
                  <div className="mb-2 flex items-center justify-between border-b border-current/10 pb-2">
                    <span className="text-xs font-semibold">
                      Notifications ({unreadCount} unread)
                    </span>
                    {onMarkAllRead && unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-[11px] font-medium text-[#0d7480] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs opacity-60">
                        No notifications in this workspace.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-lg border p-2.5 text-xs ${
                            item.is_read
                              ? "border-current/10 opacity-75"
                              : "border-[#0d7480]/30 bg-[#0d7480]/6"
                          }`}
                        >
                          <div className="font-medium">{item.title}</div>
                          <p className="mt-0.5 line-clamp-2 opacity-75">
                            {item.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  {hasNotifTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onTabChange(notificationsTabId);
                        setNotifOpen(false);
                      }}
                      className="mt-2.5 w-full rounded-lg bg-[#0d7480]/10 py-1.5 text-xs font-medium text-[#0d7480] hover:bg-[#0d7480]/20"
                    >
                      Open all notifications
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Profile menu"
                aria-expanded={profileOpen}
                className="inline-flex items-center gap-2 rounded-lg border border-current/15 px-2.5 py-1.5 text-xs font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0d7480] text-[11px] font-semibold text-white">
                  {(user?.full_name || "P").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate md:inline">
                  {user?.full_name || "Pilot User"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-xl border border-current/15 bg-white p-2.5 text-xs shadow-xl dark:bg-[#161f25]">
                  <div className="border-b border-current/10 px-2 pb-2.5">
                    <div className="font-semibold">{user?.full_name}</div>
                    <div className="truncate opacity-65">{user?.email}</div>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#0d7480]/12 px-2 py-0.5 text-[10px] font-semibold capitalize text-[#0d7480]">
                      {role} role
                    </span>
                  </div>

                  <div className="space-y-0.5 py-1.5">
                    {hasProfileTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange(profileTabId);
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <UserIcon className="h-3.5 w-3.5" /> Profile details
                      </button>
                    )}
                    {hasSettingsTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onTabChange(settingsTabId);
                          setProfileOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <Settings className="h-3.5 w-3.5" /> Workspace settings
                      </button>
                    )}
                    {role === "student" && (
                      <Link
                        href="/passport?slug=aarav-mehta"
                        onClick={() => setProfileOpen(false)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="h-3.5 w-3.5" /> Public Passport
                        </span>
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </Link>
                    )}
                    <Link
                      href="/"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <span>Public Website</span>
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </Link>
                  </div>

                  <div className="border-t border-current/10 pt-2">
                    <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-55">
                      Switch Demo Role Preview
                    </div>
                    <div className="grid grid-cols-2 gap-1 px-1">
                      {(["student", "company", "college", "admin"] as const).map(
                        (r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => switchRolePreview(r)}
                            className={`rounded-md border px-2 py-1 text-[11px] capitalize transition ${
                              role === r
                                ? "border-[#0d7480] bg-[#0d7480]/12 font-semibold text-[#0d7480]"
                                : "border-current/15 opacity-80 hover:opacity-100"
                            }`}
                          >
                            {r}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="mt-2 border-t border-current/10 pt-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Breadcrumbs */}
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1.5 border-b border-current/10 bg-white/60 px-4 py-2 text-xs opacity-75 dark:bg-[#11171b] sm:px-6"
        >
          <Link href="/" className="hover:text-[#0d7480] hover:underline">
            Career Ecosystem
          </Link>
          <ChevronRight className="h-3.5 w-3.5 opacity-55" />
          <span className="capitalize">{role} Workspace</span>
          <ChevronRight className="h-3.5 w-3.5 opacity-55" />
          <span className="font-semibold text-[#0d7480] dark:text-[#6fd8e4]">
            {activeNav?.label || "Overview"}
          </span>
        </nav>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 outline-none sm:p-6 lg:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
