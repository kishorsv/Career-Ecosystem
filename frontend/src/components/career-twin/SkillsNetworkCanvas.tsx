"use client";

import { useMemo, useState } from "react";
import { ShieldCheck, Sparkles, Compass, CheckCircle2, UserCheck } from "lucide-react";
import type { CareerTwinSkillNode, CareerTwinSkillStatus } from "@/lib/types";

interface SkillsNetworkCanvasProps {
  studentName: string;
  skills: CareerTwinSkillNode[];
}

const STATUS_META: Record<
  CareerTwinSkillStatus,
  {
    label: string;
    shortLabel: string;
    ring: string;
    fill: string;
    badge: string;
  }
> = {
  verified: {
    label: "Verified Evidence",
    shortLabel: "Verified",
    ring: "#059669",
    fill: "rgba(5, 150, 105, 0.14)",
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
  },
  assessed: {
    label: "Assessment Verified",
    shortLabel: "Assessed",
    ring: "#087f8c",
    fill: "rgba(8, 127, 140, 0.14)",
    badge: "bg-[#087f8c]/12 text-[#06606a] dark:text-[#6edbe6]",
  },
  self_reported: {
    label: "Self-Reported Only",
    shortLabel: "Self-Reported",
    ring: "#64748b",
    fill: "rgba(100, 116, 139, 0.14)",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
  },
  developing: {
    label: "Currently Developing",
    shortLabel: "Developing",
    ring: "#d97706",
    fill: "rgba(217, 119, 6, 0.14)",
    badge: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  recommended: {
    label: "Recommended New",
    shortLabel: "Recommended",
    ring: "#4f46e5",
    fill: "rgba(79, 70, 229, 0.14)",
    badge: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
  },
};

export function SkillsNetworkCanvas({ studentName, skills }: SkillsNetworkCanvasProps) {
  const [filter, setFilter] = useState<"all" | CareerTwinSkillStatus>("all");
  const [selectedId, setSelectedId] = useState<string>(skills[0]?.id || "");

  const filtered = useMemo(
    () => (filter === "all" ? skills : skills.filter((s) => s.status === filter)),
    [filter, skills]
  );

  const selected =
    filtered.find((s) => s.id === selectedId) ||
    skills.find((s) => s.id === selectedId) ||
    filtered[0] ||
    null;

  // Deterministic radial positions inside 560 x 340 viewBox
  const positioned = useMemo(() => {
    const cx = 280;
    const cy = 170;
    const count = Math.max(1, filtered.length);
    return filtered.slice(0, 12).map((node, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
      const rx = node.status === "verified" || node.status === "assessed" ? 132 : 206;
      const ry = node.status === "verified" || node.status === "assessed" ? 96 : 128;
      return {
        node,
        x: cx + Math.cos(angle) * rx,
        y: cy + Math.sin(angle) * ry,
      };
    });
  }, [filtered]);

  const counts = useMemo(() => {
    const map: Record<CareerTwinSkillStatus, number> = {
      verified: 0,
      assessed: 0,
      self_reported: 0,
      developing: 0,
      recommended: 0,
    };
    for (const s of skills) map[s.status]++;
    return map;
  }, [skills]);

  return (
    <div className="space-y-4">
      {/* Status filter legend */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
            filter === "all"
              ? "border-[#111b22] bg-[#111b22] text-white"
              : "border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)]"
          }`}
        >
          All Skills ({skills.length})
        </button>
        {(Object.keys(STATUS_META) as CareerTwinSkillStatus[]).map((st) => {
          const meta = STATUS_META[st];
          const active = filter === st;
          return (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                active
                  ? "border-[#087f8c] bg-[#087f8c] text-white"
                  : "border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: active ? "#ffffff" : meta.ring }}
                aria-hidden="true"
              />
              {meta.shortLabel} ({counts[st]})
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Radial SVG Skills Network */}
        <div className="lg:col-span-2 rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-3">
          {positioned.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center text-sm text-[var(--ce-ink-secondary)]">
              No skills recorded in this category yet.
            </div>
          ) : (
            <svg
              viewBox="0 0 560 340"
              className="h-auto w-full"
              role="img"
              aria-label="Interactive Career Twin Skills Network"
            >
              {/* Concentric evidence rings */}
              <ellipse
                cx={280}
                cy={170}
                rx={132}
                ry={96}
                fill="none"
                stroke="currentColor"
                className="text-[var(--ce-divider)]"
                strokeDasharray="4 4"
              />
              <ellipse
                cx={280}
                cy={170}
                rx={206}
                ry={128}
                fill="none"
                stroke="currentColor"
                className="text-[var(--ce-divider)]"
                strokeDasharray="4 4"
              />
              {/* Connector edges */}
              {positioned.map(({ node, x, y }) => {
                const meta = STATUS_META[node.status];
                return (
                  <line
                    key={`edge-${node.id}`}
                    x1={280}
                    y1={170}
                    x2={x}
                    y2={y}
                    stroke={meta.ring}
                    strokeOpacity={selected?.id === node.id ? 0.95 : 0.35}
                    strokeWidth={selected?.id === node.id ? 2.5 : 1.4}
                  />
                );
              })}

              {/* Center hub */}
              <circle cx={280} cy={170} r={38} fill="#111b22" stroke="#087f8c" strokeWidth={2.5} />
              <text
                x={280}
                y={166}
                textAnchor="middle"
                fill="#ffffff"
                fontSize={10}
                fontWeight={700}
              >
                {studentName.split(" ")[0]}
              </text>
              <text
                x={280}
                y={180}
                textAnchor="middle"
                fill="#a5b4c0"
                fontSize={9}
              >
                Twin Core
              </text>

              {/* Clickable skill nodes */}
              {positioned.map(({ node, x, y }) => {
                const meta = STATUS_META[node.status];
                const isSel = selected?.id === node.id;
                const shortName =
                  node.name.length > 20 ? `${node.name.slice(0, 19)}…` : node.name;
                return (
                  <g
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.name}: ${meta.label}`}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    <rect
                      x={x - 68}
                      y={y - 16}
                      width={136}
                      height={32}
                      rx={16}
                      fill={isSel ? meta.ring : meta.fill}
                      stroke={meta.ring}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text
                      x={x}
                      y={y + 3.5}
                      textAnchor="middle"
                      fill={isSel ? "#ffffff" : "var(--ce-ink)"}
                      fontSize={10}
                      fontWeight={600}
                    >
                      {shortName}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* Selected skill detail panel */}
        <div className="flex flex-col rounded-xl border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] p-4">
          {!selected ? (
            <p className="text-sm text-[var(--ce-ink-secondary)]">
              Select a skill node to inspect verification status and recommended next steps.
            </p>
          ) : (
            <div className="flex h-full flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_META[selected.status].badge}`}
                  >
                    {selected.status === "verified" ? (
                      <ShieldCheck className="h-3 w-3" />
                    ) : selected.status === "assessed" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : selected.status === "self_reported" ? (
                      <UserCheck className="h-3 w-3" />
                    ) : selected.status === "developing" ? (
                      <Compass className="h-3 w-3" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    {STATUS_META[selected.status].label}
                  </span>
                  {selected.score !== null && (
                    <span className="text-xs font-semibold text-[var(--ce-ink)]">
                      {selected.score}/100
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-semibold text-[var(--ce-ink)]">
                    {selected.name}
                  </h3>
                  <div className="text-xs text-[var(--ce-ink-secondary)]">
                    {selected.category} · {selected.evidence_count} linked artifact(s)
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[var(--ce-ink-secondary)]">
                  {selected.explanation}
                </p>

                {selected.linked_artifacts.length > 0 && (
                  <div>
                    <div className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                      Supporting Artifacts
                    </div>
                    <ul className="space-y-1">
                      {selected.linked_artifacts.map((art) => (
                        <li
                          key={art}
                          className="rounded-lg border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--ce-ink)]"
                        >
                          {art}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-[#087f8c]/25 bg-[#087f8c]/8 p-3 text-xs text-[var(--ce-ink)]">
                <div className="font-semibold text-[#06606a] dark:text-[#6edbe6]">
                  Recommended Next Step
                </div>
                <p className="mt-1 text-[var(--ce-ink-secondary)]">{selected.next_step}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Accessible chip index for quick mobile tap selection */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((s) => {
          const meta = STATUS_META[s.status];
          return (
            <button
              key={`chip-${s.id}`}
              type="button"
              onClick={() => setSelectedId(s.id)}
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                selected?.id === s.id
                  ? "border-[#087f8c] bg-[#087f8c]/8"
                  : "border-[var(--ce-divider)] bg-[var(--ce-card-bg)] hover:border-[#087f8c]"
              }`}
            >
              <span className="min-w-0 truncate font-medium text-[var(--ce-ink)]">{s.name}</span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badge}`}>
                {meta.shortLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
