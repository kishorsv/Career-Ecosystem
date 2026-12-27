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
  PanelLeftClose,
  PanelLeftOpen,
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
  href?: string;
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
  const [collapsed, setCollapsed] = useState(false);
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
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
    <div className="flex min-h-screen overflow-x-clip">
      <a href="#main-content" className="ce-skip-link">
        Skip to main content
      </a>

      {/* Fixed-Width Collapsible Dark Sidebar (#111B22) */}
      <aside
        className={`ce-sidebar hidden shrink-0 flex-col transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-screen ${
          collapsed ? "w-[74px]" : "w-64"
        }`}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--ce-sidebar-border)] ${
            collapsed ? "justify-center px-2" : "justify-between px-4"
          }`}
        >
          <Link
            href="/"
            className="ce-sidebar-brand flex min-w-0 items-center gap-2.5"
            aria-label="Career Ecosystem Home"
          >
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#087f8c] text-xs font-bold text-white"
              aria-hidden="true"
            >
              CE
            </span>
            {!collapsed && <span className="truncate">Career Ecosystem</span>}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#a5b4c0] transition hover:bg-[#243640] hover:text-white"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3.5">
          {collapsed ? (
            <div className="mb-2 flex justify-center">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                aria-label="Expand sidebar"
                title="Expand sidebar"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#a5b4c0] transition hover:bg-[#243640] hover:text-white"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="ce-sidebar-section-label mb-2 px-2.5">{title}</div>
          )}

          <nav className="space-y-1" aria-label={`${title} navigation`}>
            {navItems.map((item) => {
              const active = activeTab === item.id;
              const inner = (
                <>
                  <span
                    className={`flex min-w-0 items-center ${
                      collapsed ? "justify-center" : "gap-2.5"
                    }`}
                  >
                    <span className="ce-nav-icon flex items-center justify-center">
                      {item.icon}
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && typeof item.badge === "number" && item.badge > 0 && (
                    <span className="ce-nav-badge">{item.badge}</span>
                  )}
                </>
              );
              const classes = `ce-nav-item ${active ? "is-active" : ""} ${
                collapsed ? "justify-center px-0" : ""
              }`;
              if (item.href) {
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={classes}
                  >
                    {inner}
                  </Link>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? item.label : undefined}
                  title={collapsed ? item.label : undefined}
                  className={classes}
                >
                  {inner}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="ce-sidebar-footer shrink-0 p-3.5">
          {collapsed ? (
            <div className="flex flex-col items-center gap-2">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#087f8c] text-xs font-semibold text-white"
                title={user?.full_name || "Pilot User"}
              >
                {(user?.full_name || "P").slice(0, 1).toUpperCase()}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#a5b4c0] hover:bg-[#243640] hover:text-white"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="truncate text-[13px] font-semibold text-[#e5edf3]">
                {user?.full_name || "Pilot User"}
              </div>
              <div className="ce-sidebar-muted truncate text-xs">
                {user?.email || ""}
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="ce-sidebar-role-pill">
                  <Shield className="h-3 w-3" /> {role}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="ce-sidebar-signout"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Mobile & Tablet Slide-Out Dark Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} menu`}
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="ce-sidebar relative z-10 flex w-72 max-w-[85vw] flex-col p-4">
            <div className="flex items-center justify-between border-b border-[var(--ce-sidebar-border)] pb-3">
              <Link
                href="/"
                className="ce-sidebar-brand flex items-center gap-2"
                onClick={() => setMobileOpen(false)}
              >
                <span
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#087f8c] text-xs font-bold text-white"
                  aria-hidden="true"
                >
                  CE
                </span>
                <span>{title}</span>
              </Link>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#e5edf3] hover:bg-[#243640]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-3 flex-1 space-y-1 overflow-y-auto" aria-label={`${title} mobile navigation`}>
              {navItems.map((item) => {
                const active = activeTab === item.id;
                const inner = (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="ce-nav-icon flex items-center justify-center">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="ce-nav-badge">{item.badge}</span>
                    )}
                  </>
                );
                if (item.href) {
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={`ce-nav-item ${active ? "is-active" : ""}`}
                    >
                      {inner}
                    </Link>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      onTabChange(item.id);
                      setMobileOpen(false);
                    }}
                    className={`ce-nav-item ${active ? "is-active" : ""}`}
                  >
                    {inner}
                  </button>
                );
              })}
            </nav>
            <div className="mt-3 border-t border-[var(--ce-sidebar-border)] pt-3">
              <button
                type="button"
                onClick={handleLogout}
                className="ce-header-icon-btn w-full gap-2 text-xs font-medium"
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Consistent High-Contrast Dark Header (#111B22) */}
        <header className="ce-header sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="ce-header-icon-btn lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden min-w-0 lg:block">
              <div className="ce-header-title truncate">{title}</div>
              <div className="ce-header-subtitle truncate max-w-[260px] xl:max-w-none">
                {subtitle}
              </div>
            </div>
          </div>

          {/* Search input — aligned vertically & responsive */}
          {onSearchChange && (
            <div className="relative hidden min-w-0 max-w-md flex-1 sm:block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#a5b4c0]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="ce-header-search"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-[#a5b4c0] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Header Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold xl:inline-flex ${
                liveSession
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                  : "border-amber-400/40 bg-amber-500/15 text-amber-200"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  liveSession ? "bg-emerald-300" : "bg-amber-300"
                }`}
                aria-hidden="true"
              />
              {liveSession ? "Server API Session" : "Demo Workspace"}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="ce-header-icon-btn"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4 text-[#e5edf3]" />
              )}
            </button>

            {/* Notifications Popover */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                aria-expanded={notifOpen}
                className="ce-header-icon-btn relative"
              >
                <Bell className="h-4 w-4 text-[#e5edf3]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#087f8c] px-1 text-[10px] font-bold text-white ring-2 ring-[#111b22]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="ce-popover absolute right-0 mt-2 w-80 max-w-[90vw] p-3">
                  <div className="mb-2 flex items-center justify-between border-b border-[var(--ce-divider)] pb-2">
                    <span className="text-xs font-semibold">
                      Notifications ({unreadCount} unread)
                    </span>
                    {onMarkAllRead && unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={onMarkAllRead}
                        className="text-[11px] font-semibold text-[#087f8c] hover:underline dark:text-[#6edbe6]"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--ce-ink-secondary)]">
                        No notifications in this workspace.
                      </p>
                    ) : (
                      notifications.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className={`rounded-lg border p-2.5 text-xs ${
                            item.is_read
                              ? "border-[var(--ce-divider)]"
                              : "border-[#087f8c]/40 bg-[#087f8c]/10"
                          }`}
                        >
                          <div className="font-semibold">{item.title}</div>
                          <p className="mt-0.5 line-clamp-2 text-[var(--ce-ink-secondary)]">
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
                      className="mt-2.5 w-full rounded-lg bg-[#087f8c]/12 py-1.5 text-xs font-semibold text-[#06606a] hover:bg-[#087f8c]/20 dark:text-[#6edbe6]"
                    >
                      Open all notifications
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                aria-label="Profile menu"
                aria-expanded={profileOpen}
                className="ce-profile-trigger"
              >
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#087f8c] text-[11px] font-bold text-white">
                  {(user?.full_name || "P").slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-28 truncate text-[#e5edf3] md:inline">
                  {user?.full_name || "Pilot User"}
                </span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#a5b4c0]" />
              </button>

              {profileOpen && (
                <div className="ce-popover absolute right-0 mt-2 w-64 max-w-[90vw] p-2.5 text-xs">
                  <div className="border-b border-[var(--ce-divider)] px-2 pb-2.5">
                    <div className="font-semibold">{user?.full_name}</div>
                    <div className="truncate text-[var(--ce-ink-secondary)]">
                      {user?.email}
                    </div>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#087f8c]/12 px-2 py-0.5 text-[10px] font-semibold capitalize text-[#06606a] dark:text-[#6edbe6]">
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
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ce-surface-subtle)]"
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
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 hover:bg-[var(--ce-surface-subtle)]"
                      >
                        <Settings className="h-3.5 w-3.5" /> Workspace settings
                      </button>
                    )}
                    {role === "student" && (
                      <Link
                        href="/passport?slug=aarav-mehta"
                        onClick={() => setProfileOpen(false)}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-[var(--ce-surface-subtle)]"
                      >
                        <span className="flex items-center gap-2">
                          <Shield className="h-3.5 w-3.5" /> Public Passport
                        </span>
                        <ExternalLink className="h-3 w-3 text-[var(--ce-ink-secondary)]" />
                      </Link>
                    )}
                    <Link
                      href="/"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 hover:bg-[var(--ce-surface-subtle)]"
                    >
                      <span>Public Website</span>
                      <ExternalLink className="h-3 w-3 text-[var(--ce-ink-secondary)]" />
                    </Link>
                  </div>

                  <div className="border-t border-[var(--ce-divider)] pt-2">
                    <div className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--ce-ink-secondary)]">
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
                                ? "border-[#087f8c] bg-[#087f8c]/12 font-semibold text-[#06606a] dark:text-[#6edbe6]"
                                : "border-[var(--ce-divider)] hover:bg-[var(--ce-surface-subtle)]"
                            }`}
                          >
                            {r}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="mt-2 border-t border-[var(--ce-divider)] pt-1.5">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-300"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Mobile Search Bar (< 640px) — keeps top bar uncluttered and prevents truncation */}
        {onSearchChange && (
          <div className="border-b border-[var(--ce-sidebar-border)] bg-[var(--ce-header-bg)] px-4 pb-3 pt-1 sm:hidden">
            <div className="relative w-full">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#a5b4c0]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="ce-header-search"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-[#a5b4c0] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Aligned Breadcrumb + Page Title Strip */}
        <div className="ce-breadcrumb">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-1 px-4 py-3 sm:px-6 lg:px-8">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
              <Link
                href="/"
                className="font-medium hover:text-[#087f8c] hover:underline dark:hover:text-[#6edbe6]"
              >
                Career Ecosystem
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="capitalize">{role} Workspace</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-semibold text-[#087f8c] dark:text-[#6edbe6]">
                {activeNav?.label || "Overview"}
              </span>
            </nav>
            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-0.5">
              <h1 className="ce-page-title">{activeNav?.label || title}</h1>
              <p className="ce-page-subtitle hidden sm:block">{subtitle}</p>
            </div>
          </div>
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 outline-none sm:px-6 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
