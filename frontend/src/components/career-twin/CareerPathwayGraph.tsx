"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CircleDot,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import type {
  CareerPathway,
  CareerPathwayGraphNode,
  CareerPathwayStageKey,
} from "@/lib/types";

interface CareerPathwayGraphProps {
  activePathwayTitle: string;
  stages: Array<{ key: CareerPathwayStageKey; label: string }>;
  nodes: CareerPathwayGraphNode[];
  pathways: CareerPathway[];
  busyKey: string | null;
  onToggleMilestone: (pathwayId: string, milestoneId: string, nextCompleted: boolean) => Promise<void>;
  onActivatePathway: (pathwayId: string) => Promise<void>;
}

const STATUS_STYLES: Record<
  CareerPathwayGraphNode["status"],
  { chip: string; border: string; label: string }
> = {
  verified: {
    chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
    border: "border-emerald-500/40",
    label: "Evidence Backed",
  },
  in_progress: {
    chip: "bg-[#087f8c]/12 text-[#06606a] dark:text-[#6edbe6]",
    border: "border-[#087f8c]/40",
    label: "In Progress",
  },
  recommended: {
    chip: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300",
    border: "border-indigo-500/35",
    label: "Recommended",
  },
  missing_data: {
    chip: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
    border: "border-amber-500/40",
    label: "Needs Profile Data",
  },
};

export function CareerPathwayGraph({
  activePathwayTitle,
  stages,
  nodes,
  pathways,
  busyKey,
  onToggleMilestone,
  onActivatePathway,
}: CareerPathwayGraphProps) {
  const [selectedId, setSelectedId] = useState<string>(nodes[0]?.id || "");
  const selected = nodes.find((n) => n.id === selectedId) || nodes[0] || null;

  return (
    <div className="space-y-4">
      {/* Pathway switcher strip */}
      {pathways.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {pathways.map((pw) => {
              const isActive = pw.pathway_status === "active";
              return (
                <button
                  key={pw.id}
                  type="button"
                  disabled={busyKey === `pw-${pw.id}`}
                  onClick={() => {
                    if (!isActive) void onActivatePathway(pw.id);
                  }}
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? "border-[#087f8c] bg-[#087f8c] text-white"
                      : "border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                  }`}
                >
                  {busyKey === `pw-${pw.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>{pw.career_title}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[#087f8c]/12 text-[#06606a] dark:text-[#6edbe6]"
                    }`}
                  >
                    {pw.alignment_pct}%
                  </span>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[var(--ce-ink-secondary)]">
            Click any node below to inspect evidence and actions
          </span>
        </div>
      )}

      {/* Horizontal directed graph */}
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-[980px] items-stretch gap-3">
          {stages.map((stage, sIdx) => {
            const stageNodes = nodes.filter((n) => n.stage === stage.key);
            return (
              <div key={stage.key} className="flex flex-1 items-stretch gap-2">
                <div className="flex min-w-[148px] flex-1 flex-col rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-2.5">
                  <div className="mb-2 flex items-center gap-1.5 px-1">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#111b22] text-[10px] font-bold text-[#e5edf3]">
                      {sIdx + 1}
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
                      {stage.label}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-2">
                    {stageNodes.map((node) => {
                      const style = STATUS_STYLES[node.status];
                      const isSelected = selected?.id === node.id;
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => setSelectedId(node.id)}
                          className={`group flex w-full flex-col rounded-xl border bg-[var(--ce-card-bg)] p-3 text-left transition ${
                            isSelected
                              ? "border-[#087f8c] ring-2 ring-[#087f8c]/25"
                              : `${style.border} hover:border-[#087f8c]`
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <span className="text-xs font-semibold leading-snug text-[var(--ce-ink)]">
                              {node.title}
                            </span>
                            {node.status === "verified" ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                            ) : node.status === "missing_data" ? (
                              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <CircleDot className="h-3.5 w-3.5 shrink-0 text-[#087f8c]" />
                            )}
                          </div>
                          <span className="mt-1 text-[11px] leading-snug text-[var(--ce-ink-secondary)]">
                            {node.subtitle}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                {sIdx < stages.length - 1 && (
                  <div className="flex items-center justify-center text-[#087f8c]" aria-hidden="true">
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected node inspector panel */}
      {selected && (
        <div className="rounded-xl border border-[#087f8c]/35 bg-[#087f8c]/5 p-4 dark:bg-[#087f8c]/10">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#06606a] dark:text-[#6edbe6]">
                  {selected.stage_label} · {activePathwayTitle}
                </span>
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLES[selected.status].chip}`}
                >
                  {STATUS_STYLES[selected.status].label}
                </span>
              </div>
              <h3 className="text-base font-semibold text-[var(--ce-ink)]">
                {selected.title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--ce-ink-secondary)]">
                {selected.explanation}
              </p>
              {selected.evidence_refs.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 pt-1">
                  {selected.evidence_refs.map((ref) => (
                    <span
                      key={ref}
                      className="rounded-md border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] px-2 py-0.5 text-[11px] text-[var(--ce-ink)]"
                    >
                      {ref}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {selected.milestone_id && selected.pathway_id && (
              <button
                type="button"
                disabled={busyKey === `ms-${selected.milestone_id}`}
                onClick={() =>
                  void onToggleMilestone(
                    selected.pathway_id!,
                    selected.milestone_id!,
                    !selected.completed
                  )
                }
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  selected.completed
                    ? "border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                    : "bg-[#087f8c] text-white hover:bg-[#066b76]"
                }`}
              >
                {busyKey === `ms-${selected.milestone_id}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {selected.completed ? "Mark Incomplete" : "Mark Milestone Complete"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
