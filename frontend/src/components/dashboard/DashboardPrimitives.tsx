"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  FlaskConical,
  Inbox,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";

export function StatCard({
  label,
  value,
  helper,
  badge,
  icon,
  tone = "teal",
}: {
  label: string;
  value: string | number;
  helper?: string;
  badge?: string;
  icon?: ReactNode;
  tone?: "teal" | "slate" | "amber" | "emerald" | "indigo";
}) {
  const toneRing: Record<string, string> = {
    teal: "bg-[#0d7480]/10 text-[#0d7480] dark:bg-[#0d7480]/20 dark:text-[#6fd8e4]",
    slate: "bg-slate-500/10 text-slate-700 dark:text-slate-300",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
    emerald: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    indigo: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  };
  return (
    <div className="ce-stat-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="ce-card-heading">{label}</p>
          <p className="ce-metric-value mt-2">{value}</p>
        </div>
        {icon && (
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneRing[tone]}`}
            aria-hidden="true"
          >
            {icon}
          </span>
        )}
      </div>
      {(helper || badge) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] leading-snug">
          {badge && (
            <span className="rounded-full bg-[#087f8c]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#06606a] dark:bg-[#0e9aa8]/22 dark:text-[#6edbe6]">
              {badge}
            </span>
          )}
          {helper && (
            <span className="text-[var(--ce-ink-secondary)]">{helper}</span>
          )}
        </div>
      )}
    </div>
  );
}

export function SectionCard({
  title,
  subtitle,
  action,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`ce-card p-5 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--ce-divider)] pb-3">
        <div className="min-w-0">
          <h2 className="ce-section-title">{title}</h2>
          {subtitle && (
            <p className="mt-1 text-[13.5px] leading-snug text-[var(--ce-ink-secondary)]">
              {subtitle}
            </p>
          )}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
      {children}
    </section>
  );
}

const BADGE_CLASSES: Record<string, string> = {
  verified: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  approved: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  offered: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  active: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  open: "bg-[#0d7480]/12 text-[#0d7480] border-[#0d7480]/30 dark:text-[#6fd8e4]",
  shortlisted: "bg-[#0d7480]/12 text-[#0d7480] border-[#0d7480]/30 dark:text-[#6fd8e4]",
  interview_scheduled: "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:text-sky-300",
  assessment_assigned: "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:text-sky-300",
  in_progress: "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:text-sky-300",
  submitted: "bg-slate-500/12 text-slate-700 border-slate-500/30 dark:text-slate-300",
  under_review: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  pending: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  in_discussion: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  paused: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  trialing: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  past_due: "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
  flagged: "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
  rejected: "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
  closed: "bg-slate-500/12 text-slate-600 border-slate-500/30 dark:text-slate-400",
  withdrawn: "bg-slate-500/12 text-slate-600 border-slate-500/30 dark:text-slate-400",
  cancelled: "bg-slate-500/12 text-slate-600 border-slate-500/30 dark:text-slate-400",
  resolved: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300",
  dismissed: "bg-slate-500/12 text-slate-600 border-slate-500/30 dark:text-slate-400",
  high: "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
  medium: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
  low: "bg-slate-500/12 text-slate-700 border-slate-500/30 dark:text-slate-300",
};

export function StatusBadge({ status }: { status: string }) {
  const cls =
    BADGE_CLASSES[status] ||
    "bg-slate-500/10 text-slate-700 border-slate-500/25 dark:text-slate-300";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${cls}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function LoadingState({ label = "Loading workspace records..." }: { label?: string }) {
  return (
    <div
      className="ce-card flex flex-col items-center justify-center gap-3 p-12 text-center"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-7 w-7 animate-spin text-[#0d7480]" />
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs opacity-60">
        Checking workspace persistence and demo dataset state.
      </p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-current/20 p-10 text-center">
      <div className="mx-auto mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0d7480]/10 text-[#0d7480]">
        <Inbox className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold sm:text-base">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-xs opacity-65 sm:text-sm">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#0d7480] px-4 py-2 text-xs font-medium text-white hover:opacity-95"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorBanner({
  title = "Workspace Error",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-rose-800 dark:text-rose-200"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs opacity-85 sm:text-sm">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:bg-[#1a1114] dark:text-rose-200"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Retry
        </button>
      )}
    </div>
  );
}

export function DemoDataBanner({
  roleLabel,
  onReset,
}: {
  roleLabel: string;
  onReset: () => void;
}) {
  const isLive = roleLabel.includes("Server API Connected");
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
        isLive
          ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-900 dark:text-emerald-200"
          : "border-amber-500/30 bg-amber-500/8 text-amber-900 dark:text-amber-200"
      }`}
    >
      <div className="flex items-center gap-2">
        <FlaskConical
          className={`h-4 w-4 shrink-0 ${
            isLive
              ? "text-emerald-600 dark:text-emerald-300"
              : "text-amber-600 dark:text-amber-300"
          }`}
        />
        <span>
          {isLive ? (
            <>
              <strong>Live Session ({roleLabel}):</strong> Authenticated
              server API persistence and RBAC controls active. Sample baseline
              rows remain marked as demo data until seeded in your Supabase
              project.
            </>
          ) : (
            <>
              <strong>Demo Data ({roleLabel}):</strong> Sample pilot records and
              deterministic diagnostics in browser demo mode. Sign in at /login
              to connect live server APIs.
            </>
          )}
        </span>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 rounded-md border border-current/25 px-2.5 py-1 text-[11px] font-medium hover:bg-black/5"
      >
        <RotateCcw className="h-3 w-3" /> Reset Demo Data
      </button>
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div className="relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-current/15 bg-white p-6 shadow-2xl dark:bg-[#161f25]">
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-current/10 pb-3">
          <div>
            <h3 className="text-lg font-semibold">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs opacity-65">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-current/15 p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ChartMount({
  height = 240,
  children,
}: {
  height?: number;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(id);
  }, []);
  return (
    <div style={{ width: "100%", height }} className="min-w-0">
      {mounted ? (
        children
      ) : (
        <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-current/15 text-xs opacity-55">
          Rendering chart...
        </div>
      )}
    </div>
  );
}

export function downloadBlobFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
