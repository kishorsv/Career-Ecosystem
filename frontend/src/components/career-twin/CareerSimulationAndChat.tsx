"use client";

import { useState, type FormEvent } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Bot,
  History,
  Info,
  Loader2,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import {
  ChartMount,
  SectionCard,
} from "@/components/dashboard/DashboardPrimitives";
import type {
  CareerSimulationRecord,
  CareerTwinChatMessage,
} from "@/lib/types";

const SIMULATION_OPTIONS = [
  "Software Development",
  "Data Analytics",
  "AI and Machine Learning",
  "Cybersecurity",
  "Product Management",
];

const SUGGESTED_QUESTIONS = [
  "Which skills should I develop next?",
  "What career paths match my interests?",
  "Which projects should I complete?",
  "What skills am I missing?",
  "How can I improve my portfolio?",
];

interface CareerSimulationSectionProps {
  simulations: CareerSimulationRecord[];
  busy: boolean;
  onRunSimulation: (payload: {
    simulation_name?: string;
    selected_pathway: string;
    compare_pathways: string[];
  }) => Promise<void>;
}

export function CareerSimulationSection({
  simulations,
  busy,
  onRunSimulation,
}: CareerSimulationSectionProps) {
  const [selectedPrimary, setSelectedPrimary] = useState("Software Development");
  const [compared, setCompared] = useState<string[]>([
    "Software Development",
    "Data Analytics",
    "AI and Machine Learning",
  ]);
  const [simName, setSimName] = useState("");
  const [activeSimId, setActiveSimId] = useState<string | null>(null);

  const activeSim =
    simulations.find((s) => s.id === activeSimId) || simulations[0] || null;

  const toggleCompared = (name: string) => {
    setCompared((prev) => {
      if (prev.includes(name)) {
        return prev.length > 1 ? prev.filter((p) => p !== name) : prev;
      }
      return prev.length < 5 ? [...prev, name] : prev;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const list = compared.includes(selectedPrimary)
      ? compared
      : [selectedPrimary, ...compared].slice(0, 5);
    await onRunSimulation({
      simulation_name: simName.trim() || undefined,
      selected_pathway: selectedPrimary,
      compare_pathways: list,
    });
    setSimName("");
    setActiveSimId(null);
  };

  const chartData = (activeSim?.generated_result.comparisons || []).map((c) => ({
    name: c.pathway_title.replace(" and Machine Learning", " & ML"),
    overall: c.coverage_pct,
    verified: c.verified_coverage_pct,
  }));

  return (
    <SectionCard
      title="Career Simulation"
      subtitle="Compare skill requirements and development milestones across different career pathways"
    >
      <div className="space-y-5">
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Simulations compare your recorded skills against pathway blueprints. They do not guarantee employment or predict exact future salaries.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ce-ink)]" htmlFor="ct-sim-primary">
                Primary Pathway
              </label>
              <select
                id="ct-sim-primary"
                value={selectedPrimary}
                onChange={(e) => {
                  const v = e.target.value;
                  setSelectedPrimary(v);
                  if (!compared.includes(v)) setCompared((prev) => [v, ...prev].slice(0, 5));
                }}
                className="w-full rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-sm text-[var(--ce-ink)]"
              >
                {SIMULATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--ce-ink)]" htmlFor="ct-sim-name">
                Simulation Label (Optional)
              </label>
              <input
                id="ct-sim-name"
                type="text"
                value={simName}
                onChange={(e) => setSimName(e.target.value)}
                placeholder="e.g. Semester 7 Track Check"
                className="w-full rounded-lg border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-3 py-2 text-sm text-[var(--ce-ink)]"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-semibold text-[var(--ce-ink)]">
              Pathways to Compare ({compared.length}/5)
            </div>
            <div className="flex flex-wrap gap-2">
              {SIMULATION_OPTIONS.map((opt) => {
                const checked = compared.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => toggleCompared(opt)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      checked
                        ? "border-[#087f8c] bg-[#087f8c] text-white"
                        : "border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                    }`}
                  >
                    {checked ? "✓ " : "+ "}
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-[#087f8c] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#066b76] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run &amp; Save Simulation
          </button>
        </form>

        {activeSim ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#087f8c]/25 bg-[#087f8c]/8 p-3.5 text-sm text-[var(--ce-ink)]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[#06606a] dark:text-[#6edbe6]">
                  {activeSim.simulation_name}
                </span>
                <span className="text-[11px] text-[var(--ce-ink-secondary)]">
                  {activeSim.generated_result.source === "ai_model"
                    ? "AI-Assisted Snapshot"
                    : "Deterministic Skill-Gap Snapshot"}{" "}
                  · {activeSim.created_at.slice(0, 10)}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--ce-ink-secondary)]">
                {activeSim.generated_result.summary}
              </p>
            </div>

            <ChartMount height={240}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="overall"
                    name="Skill Overlap %"
                    fill="#087f8c"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    dataKey="verified"
                    name="Evidence-Backed %"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </ChartMount>

            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {activeSim.generated_result.comparisons.map((cmp) => (
                <div
                  key={cmp.pathway_id}
                  className="flex flex-col rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-card-bg)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[var(--ce-ink)]">
                      {cmp.pathway_title}
                    </h4>
                    <span className="rounded-full bg-[#087f8c]/12 px-2 py-0.5 text-[11px] font-semibold text-[#06606a] dark:text-[#6edbe6]">
                      {cmp.coverage_pct}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ce-ink-secondary)]">
                    {cmp.learning_focus}
                  </p>
                  <div className="mt-3 space-y-2 text-xs">
                    <div>
                      <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                        Matched ({cmp.matched_skills.length})
                      </div>
                      <div className="mt-0.5 text-[var(--ce-ink-secondary)]">
                        {cmp.matched_skills.join(", ") || "None recorded yet"}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-amber-700 dark:text-amber-300">
                        Missing ({cmp.missing_skills.length})
                      </div>
                      <div className="mt-0.5 text-[var(--ce-ink-secondary)]">
                        {cmp.missing_skills.join(", ") || "All baseline skills covered"}
                      </div>
                    </div>
                    <div>
                      <div className="font-semibold text-[var(--ce-ink)]">
                        Suggested Milestones
                      </div>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--ce-ink-secondary)]">
                        {cmp.suggested_milestones.slice(0, 2).map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--ce-divider)] p-6 text-center text-sm text-[var(--ce-ink-secondary)]">
            No saved simulations yet. Choose pathways above and click{" "}
            <strong className="text-[var(--ce-ink)]">Run &amp; Save Simulation</strong> to compare skill gaps side-by-side.
          </div>
        )}

        {simulations.length > 0 && (
          <div>
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--ce-ink-secondary)]">
              <History className="h-3.5 w-3.5" /> Saved Simulation History ({simulations.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {simulations.slice(0, 8).map((sim) => (
                <button
                  key={sim.id}
                  type="button"
                  onClick={() => setActiveSimId(sim.id)}
                  className={`rounded-lg border px-3 py-1.5 text-left text-xs transition ${
                    activeSim?.id === sim.id
                      ? "border-[#087f8c] bg-[#087f8c]/10 font-semibold text-[#06606a] dark:text-[#6edbe6]"
                      : "border-[var(--ce-divider)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)] hover:border-[#087f8c]"
                  }`}
                >
                  {sim.simulation_name}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </SectionCard>
  );
}

interface CareerChatSectionProps {
  messages: CareerTwinChatMessage[];
  usage: { remaining: number; limit_per_hour: number };
  busy: boolean;
  onAsk: (question: string) => Promise<void>;
}

export function CareerChatSection({
  messages,
  usage,
  busy,
  onAsk,
}: CareerChatSectionProps) {
  const [question, setQuestion] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (trimmed.length < 3 || busy) return;
    setQuestion("");
    await onAsk(trimmed);
  };

  return (
    <SectionCard
      title="AI Career Conversation"
      subtitle="Ask contextual questions grounded in your authenticated profile and Work Proof Passport"
      action={
        <span className="rounded-full border border-[var(--ce-card-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--ce-ink-secondary)]">
          {usage.remaining} / {usage.limit_per_hour} hourly queries left
        </span>
      }
    >
      <div className="space-y-4">
        {/* Suggested questions */}
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={busy}
              onClick={() => void onAsk(q)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#087f8c]/35 bg-[#087f8c]/6 px-3 py-1.5 text-xs font-medium text-[#06606a] transition hover:bg-[#087f8c] hover:text-white disabled:opacity-50 dark:text-[#6edbe6] dark:hover:text-white"
            >
              <Sparkles className="h-3 w-3" />
              {q}
            </button>
          ))}
        </div>

        {/* Chat message log */}
        <div className="max-h-[380px] space-y-3 overflow-y-auto rounded-xl border border-[var(--ce-divider)] bg-[var(--ce-surface-subtle)] p-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#087f8c]/12 text-[#087f8c]">
                <Bot className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[var(--ce-ink)]">
                Ask your Career Twin AI anything about your next step
              </p>
              <p className="mt-1 max-w-md text-xs text-[var(--ce-ink-secondary)]">
                Answers cite only your verified skills, assessments, projects, and saved goals — never fabricated achievements.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#111b22] text-[#e5edf3]"
                      : "border border-[var(--ce-card-border)] bg-[var(--ce-card-bg)] text-[var(--ce-ink)]"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-semibold text-[#06606a] dark:text-[#6edbe6]">
                        <Bot className="h-3.5 w-3.5" /> Career Twin AI
                      </span>
                      <span className="rounded-full bg-[#087f8c]/12 px-2 py-0.5 text-[10px] font-medium text-[#06606a] dark:text-[#6edbe6]">
                        {msg.source === "ai_model"
                          ? "AI-Generated Advisory"
                          : "Deterministic Fallback"}
                      </span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  {msg.reasoning && (
                    <div className="mt-2 border-t border-[var(--ce-divider)] pt-2 text-[11px] text-[var(--ce-ink-secondary)]">
                      <strong>Reasoning:</strong> {msg.reasoning}
                    </div>
                  )}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.citations.map((c) => (
                        <span
                          key={c}
                          className="rounded-md bg-[var(--ce-surface-subtle)] px-2 py-0.5 text-[10px] text-[var(--ce-ink-secondary)]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Input box */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
          <label htmlFor="ct-chat-input" className="sr-only">
            Ask Career Twin AI
          </label>
          <input
            id="ct-chat-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about skills, missing gaps, projects, or portfolio improvements..."
            className="flex-1 rounded-xl border border-[var(--ce-input-border)] bg-[var(--ce-input-bg)] px-4 py-2.5 text-sm text-[var(--ce-ink)]"
          />
          <button
            type="submit"
            disabled={busy || question.trim().length < 3}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#087f8c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#066b76] disabled:opacity-50"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Ask AI
          </button>
        </form>
      </div>
    </SectionCard>
  );
}
