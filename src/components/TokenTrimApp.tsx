"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronDown,
  CopyPlus,
  Cpu,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  AuditCostSummary,
  WorkloadLineInput,
  calculateAudit,
} from "@/lib/cost-engine";
import { SAMPLE_USAGE_CSV, parseUsageCsv } from "@/lib/csv-import";
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  ProviderId,
  QUALITY_REQUIREMENT_LABELS,
  QualityRequirement,
  TASK_TYPE_LABELS,
  TaskType,
} from "@/lib/models";
import { MAX_INTAKE_DESCRIPTION_LENGTH } from "@/lib/intake-schema";
import { ResultsDashboard } from "./ResultsDashboard";

const STORAGE_KEY = "tokentrim_workloads_v1";

const DEFAULT_WORKLOADS: WorkloadLineInput[] = [
  {
    id: "line-support-bot",
    label: "Customer Support Bot",
    currentModelId: "gpt-6.3-astra",
    requestsPerMonth: 45_000,
    avgInputTokens: 2600,
    avgOutputTokens: 380,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.65,
    batchEligibleShare: 0,
  },
  {
    id: "line-ticket-tagger",
    label: "Nightly Ticket Tagger",
    currentModelId: "claude-opus-5-5",
    requestsPerMonth: 200_000,
    avgInputTokens: 1200,
    avgOutputTokens: 60,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.4,
    batchEligibleShare: 1.0,
  },
];

const PRESETS: Array<{
  name: string;
  tag: string;
  lines: WorkloadLineInput[];
}> = [
  {
    name: "Support Bot + Nightly Tagger",
    tag: ">$1k/mo savings",
    lines: DEFAULT_WORKLOADS,
  },
  {
    name: "AI Coding & PR Reviewer",
    tag: "Frontier + Routing",
    lines: [
      {
        id: "preset-code-1",
        label: "IDE Autocomplete & Chat",
        currentModelId: "gpt-6.3-astra",
        requestsPerMonth: 90_000,
        avgInputTokens: 3500,
        avgOutputTokens: 650,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixShare: 0.55,
        batchEligibleShare: 0,
      },
      {
        id: "preset-code-2",
        label: "Nightly PR Changelog Digest",
        currentModelId: "gpt-6.2-sol",
        requestsPerMonth: 15_000,
        avgInputTokens: 6000,
        avgOutputTokens: 500,
        taskType: "summarisation",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.3,
        batchEligibleShare: 1.0,
      },
    ],
  },
  {
    name: "Lean Hobby Stack",
    tag: "<$50/mo honest check",
    lines: [
      {
        id: "preset-lean-1",
        label: "Side-Project Tagging API",
        currentModelId: "gemini-2.5-flash-lite",
        requestsPerMonth: 25_000,
        avgInputTokens: 600,
        avgOutputTokens: 120,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0.2,
        batchEligibleShare: 0.5,
      },
    ],
  },
];

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Nothing is stored while you explore or calculate. Your workload only persists in your browser's localStorage so reloads don't wipe your work. When you choose to save a report, email and company name are stored privately and stripped from any public share URL.",
  },
  {
    q: "How accurate is this?",
    a: "100% of dollar math runs in deterministic TypeScript against official provider rate cards checked December 15, 2026. The LLM is used strictly to parse plain-English descriptions into editable fields—never to calculate prices—and every lever runs sequentially so caching and batching never double-count.",
  },
  {
    q: "Why did caching show $0 on a small prompt?",
    a: "Providers like OpenAI, Anthropic, and Google require at least 1,024 tokens in the repeated prefix before prompt caching activates. If your repeated prefix is shorter than that minimum, TokenTrim honestly skips cache savings.",
  },
  {
    q: "How do you decide which cheaper models meet my quality bar?",
    a: "Models are tiered per task type (not one global score) using public benchmarks from Artificial Analysis, SWE/coding evals, and provider docs. A small model can match frontier quality on structured classification while staying restricted on multi-step agentic reasoning.",
  },
  {
    q: "What is Meterline?",
    a: "Meterline is a committed-use LLM capacity and routing gateway. If you have high monthly spend, Meterline pools committed volume across providers for a flat 20% capacity discount and routes easy requests to cheaper models automatically.",
  },
];

const PROVIDERS_ORDER: ProviderId[] = [
  "openai",
  "anthropic",
  "google",
  "deepseek",
  "mistral",
  "together",
];

function createEmptyLine(): WorkloadLineInput {
  return {
    id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    label: "New LLM Workload",
    currentModelId: "gpt-6.2-sol",
    requestsPerMonth: 25_000,
    avgInputTokens: 1500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.4,
    batchEligibleShare: 0,
  };
}

export function TokenTrimApp() {
  const [workloads, setWorkloads] = useState<WorkloadLineInput[]>(DEFAULT_WORKLOADS);
  const [hydrated, setHydrated] = useState(false);

  // Plain-English AI Intake states
  const [description, setDescription] = useState("");
  const [simulateAiOffline, setSimulateAiOffline] = useState(false);
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeFallbackMsg, setIntakeFallbackMsg] = useState<string | null>(null);
  const [intakeSummaryNote, setIntakeSummaryNote] = useState<string | null>(null);
  const [pendingReviewLines, setPendingReviewLines] = useState<
    WorkloadLineInput[] | null
  >(null);

  // Results display state (only calculated when user clicks Calculate or edits live after calculating)
  const [hasCalculated, setHasCalculated] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [csvNotice, setCsvNotice] = useState<string | null>(null);

  const manualSectionRef = useRef<HTMLDivElement>(null);
  const resultsSectionRef = useRef<HTMLDivElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  // Persist form state across reloads
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WorkloadLineInput[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setWorkloads(parsed);
        }
      }
    } catch {
      // Ignore corrupt localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
    } catch {
      // Ignore storage quota errors
    }
  }, [workloads, hydrated]);

  // Deterministic cost summary (computed only when user confirms/calculates)
  const auditSummary: AuditCostSummary | null = useMemo(() => {
    if (!hasCalculated || workloads.length === 0) return null;
    return calculateAudit(workloads);
  }, [hasCalculated, workloads]);

  async function handleAiIntake(e: React.FormEvent) {
    e.preventDefault();
    setIntakeFallbackMsg(null);
    setIntakeSummaryNote(null);

    if (simulateAiOffline) {
      setIntakeFallbackMsg(
        "AI intake is turned off (simulated). Using the manual workload builder below—all cost math runs deterministically."
      );
      manualSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    setIntakeLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });

      const json = (await res.json()) as {
        fallbackToManual?: boolean;
        error?: string;
        data?: {
          workloads: Array<
            Omit<WorkloadLineInput, "id"> & { inferredFields: string[] }
          >;
          summaryNote: string;
        };
      };

      if (!res.ok || json.fallbackToManual || !json.data) {
        setIntakeFallbackMsg(
          json.error ??
            "AI parser could not process this input. Switched cleanly to manual mode below."
        );
        manualSectionRef.current?.scrollIntoView({ behavior: "smooth" });
        return;
      }

      const staged: WorkloadLineInput[] = json.data.workloads.map((w, idx) => ({
        ...w,
        id: `ai-${Date.now()}-${idx}`,
      }));

      // Pause BEFORE calculation so user reviews & edits inferred fields
      setPendingReviewLines(staged);
      setIntakeSummaryNote(json.data.summaryNote);
      setHasCalculated(false);
    } catch {
      setIntakeFallbackMsg(
        "Network error reaching AI parser. Switched cleanly to manual mode below."
      );
      manualSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    } finally {
      setIntakeLoading(false);
    }
  }

  function updatePendingLine(
    id: string,
    patch: Partial<WorkloadLineInput>
  ) {
    setPendingReviewLines((prev) =>
      prev ? prev.map((l) => (l.id === id ? { ...l, ...patch } : l)) : null
    );
  }

  function confirmReviewedIntake() {
    if (!pendingReviewLines || pendingReviewLines.length === 0) return;
    setWorkloads(pendingReviewLines);
    setPendingReviewLines(null);
    setHasCalculated(true);
    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  }

  function updateWorkloadLine(id: string, patch: Partial<WorkloadLineInput>) {
    setWorkloads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...patch } : l))
    );
  }

  function addWorkloadLine() {
    setWorkloads((prev) => [...prev, createEmptyLine()]);
  }

  function duplicateWorkloadLine(line: WorkloadLineInput) {
    setWorkloads((prev) => [
      ...prev,
      {
        ...line,
        id: `copy-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: `${line.label} (Copy)`,
      },
    ]);
  }

  function removeWorkloadLine(id: string) {
    setWorkloads((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  }

  function loadPreset(lines: WorkloadLineInput[]) {
    setWorkloads(lines);
    setPendingReviewLines(null);
    setHasCalculated(true);
    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  }

  function handleCalculateClick() {
    setHasCalculated(true);
    setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  }

  function applyCsvText(csvText: string) {
    setCsvNotice(null);
    try {
      const result = parseUsageCsv(csvText);
      setWorkloads(result.workloads);
      setPendingReviewLines(null);
      setHasCalculated(true);
      const warnSuffix =
        result.warnings.length > 0 ? ` (${result.warnings.join(" ")})` : "";
      setCsvNotice(
        `Imported ${result.rowsParsed} CSV rows into ${result.workloads.length} workload(s).${warnSuffix}`
      );
      setTimeout(() => {
        resultsSectionRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 80);
    } catch (err) {
      setCsvNotice(
        err instanceof Error ? err.message : "Could not parse uploaded CSV."
      );
    }
  }

  async function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyCsvText(text);
    e.target.value = "";
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-slate-900">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-[#faf9f6]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-700 font-mono text-base font-bold text-white shadow-xs">
              T
            </span>
            <div>
              <span className="text-base font-bold tracking-tight text-slate-900">
                TokenTrim
              </span>
              <span className="ml-2 text-xs font-medium text-slate-500">
                by Meterline
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-4 text-xs font-semibold text-slate-600 sm:text-sm">
            <a href="#intake" className="hover:text-slate-900">
              Audit
            </a>
            <a href="#faq" className="hover:text-slate-900">
              FAQ
            </a>
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-mono text-xs text-emerald-800 sm:inline-block">
              No login • 6 providers
            </span>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs">
            <Cpu className="h-3.5 w-3.5 text-emerald-700" />
            <span>
              Dec 2026 live rates • OpenAI, Anthropic, Gemini, Mistral, DeepSeek, Together
            </span>
          </div>

          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Cut your LLM bill without cutting quality.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Most teams pick a frontier model at launch and overpay 50–85% forever.
            Describe your workload in plain English or enter your numbers to see
            exact savings from model right-sizing, prompt caching, batching,
            routing, and Meterline capacity.
          </p>

          {/* Instant Presets */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Try a preset:
            </span>
            {PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => loadPreset(p.lines)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-emerald-400 hover:bg-emerald-50/40"
              >
                <span>{p.name}</span>
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                  {p.tag}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Step 1: Plain-English AI Intake */}
        <section
          id="intake"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Bot className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  1. Describe your LLM stack in plain English
                </h2>
                <p className="text-sm text-slate-600">
                  AI parses your text into editable fields below. All pricing math
                  is 100% deterministic code—never guessed by an LLM.
                </p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={simulateAiOffline}
                onChange={(e) => setSimulateAiOffline(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-700"
              />
              Simulate AI off (manual fallback)
            </label>
          </div>

          <form onSubmit={handleAiIntake} className="mt-4 space-y-3">
            <div>
              <label htmlFor="plain-english-input" className="sr-only">
                Describe your LLM workload in plain English
              </label>
              <textarea
                id="plain-english-input"
                rows={3}
                maxLength={MAX_INTAKE_DESCRIPTION_LENGTH}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder='e.g. "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
                className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={intakeLoading || description.trim().length < 10}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  {intakeLoading ? "Parsing workload..." : "Parse Workload with AI"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDescription(
                      "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."
                    )
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Use example text
                </button>
              </div>
              <span className="font-mono text-xs text-slate-500">
                {description.length}/{MAX_INTAKE_DESCRIPTION_LENGTH} chars
              </span>
            </div>
          </form>

          {/* Graceful Fallback Banner */}
          {intakeFallbackMsg && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{intakeFallbackMsg}</span>
            </div>
          )}

          {/* Review & Edit AI-Extracted Fields BEFORE Cost Calculation */}
          {pendingReviewLines && (
            <div className="mt-6 rounded-2xl border-2 border-amber-300 bg-amber-50/40 p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/80 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                    Review Required Before Calculating
                  </span>
                  <h3 className="mt-1.5 text-base font-bold text-slate-900">
                    Verify extracted workloads &amp; AI-inferred assumptions
                  </h3>
                  {intakeSummaryNote && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      {intakeSummaryNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setPendingReviewLines(null)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Discard
                </button>
              </div>

              <div className="space-y-3">
                {pendingReviewLines.map((line) => {
                  const inferred = new Set(line.inferredFields ?? []);
                  const Badge = ({ field }: { field: string }) =>
                    inferred.has(field) ? (
                      <span className="ml-1.5 rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950">
                        AI-inferred
                      </span>
                    ) : null;

                  return (
                    <div
                      key={line.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 grid gap-3 sm:grid-cols-3"
                    >
                      <div>
                        <label
                          htmlFor={`review-label-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Workload Name
                          <Badge field="label" />
                        </label>
                        <input
                          id={`review-label-${line.id}`}
                          type="text"
                          value={line.label}
                          onChange={(e) =>
                            updatePendingLine(line.id, { label: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`review-model-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Current Model
                          <Badge field="currentModelId" />
                        </label>
                        <select
                          id={`review-model-${line.id}`}
                          value={line.currentModelId}
                          onChange={(e) =>
                            updatePendingLine(line.id, {
                              currentModelId: e.target.value,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        >
                          {MODEL_CATALOG.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.providerLabel}: {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor={`review-reqs-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Requests / Month
                          <Badge field="requestsPerMonth" />
                        </label>
                        <input
                          id={`review-reqs-${line.id}`}
                          type="number"
                          min={1}
                          value={line.requestsPerMonth}
                          onChange={(e) =>
                            updatePendingLine(line.id, {
                              requestsPerMonth: Number(e.target.value) || 0,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`review-in-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Avg Input Tokens
                          <Badge field="avgInputTokens" />
                        </label>
                        <input
                          id={`review-in-${line.id}`}
                          type="number"
                          min={1}
                          value={line.avgInputTokens}
                          onChange={(e) =>
                            updatePendingLine(line.id, {
                              avgInputTokens: Number(e.target.value) || 0,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`review-out-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Avg Output Tokens
                          <Badge field="avgOutputTokens" />
                        </label>
                        <input
                          id={`review-out-${line.id}`}
                          type="number"
                          min={1}
                          value={line.avgOutputTokens}
                          onChange={(e) =>
                            updatePendingLine(line.id, {
                              avgOutputTokens: Number(e.target.value) || 0,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`review-quality-${line.id}`}
                          className="text-xs font-semibold text-slate-700"
                        >
                          Task &amp; Quality
                          <Badge field="qualityRequirement" />
                        </label>
                        <select
                          id={`review-quality-${line.id}`}
                          value={line.qualityRequirement}
                          onChange={(e) =>
                            updatePendingLine(line.id, {
                              qualityRequirement: e.target.value as QualityRequirement,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                        >
                          {Object.entries(QUALITY_REQUIREMENT_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={confirmReviewedIntake}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                Confirm Fields &amp; Calculate Exact Savings
              </button>
            </div>
          )}
        </section>

        {/* Step 2: Manual Multi-Line Workload Builder */}
        <section ref={manualSectionRef} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                2. Configure your workload lines
              </h2>
              <p className="text-sm text-slate-600">
                Add every production pipeline or cron job. Your inputs stay saved
                across page reloads.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={csvInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleCsvFileChange}
                className="sr-only"
                aria-label="Upload OpenAI or Anthropic usage CSV"
              />
              <button
                type="button"
                onClick={() => csvInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Usage CSV
              </button>
              <button
                type="button"
                onClick={() => applyCsvText(SAMPLE_USAGE_CSV)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Sample CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  setCsvNotice(null);
                  setWorkloads(DEFAULT_WORKLOADS);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset defaults
              </button>
              <button
                type="button"
                onClick={addWorkloadLine}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900 bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add workload line
              </button>
            </div>
          </div>

          {csvNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
              {csvNotice}
            </div>
          )}

          <div className="space-y-4">
            {workloads.map((line, index) => (
              <div
                key={line.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-[220px]">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 font-mono text-xs font-bold text-slate-700">
                      {index + 1}
                    </span>
                    <label htmlFor={`label-${line.id}`} className="sr-only">
                      Workload line name
                    </label>
                    <input
                      id={`label-${line.id}`}
                      type="text"
                      value={line.label}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, { label: e.target.value })
                      }
                      className="w-full max-w-sm rounded-lg border border-transparent px-2 py-1 text-base font-bold text-slate-900 hover:border-slate-200 focus:border-emerald-600 focus:bg-slate-50 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => duplicateWorkloadLine(line)}
                      aria-label={`Duplicate ${line.label}`}
                      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    >
                      <CopyPlus className="h-4 w-4" />
                    </button>
                    {workloads.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeWorkloadLine(line.id)}
                        aria-label={`Remove ${line.label}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Provider + Model */}
                  <div className="sm:col-span-2">
                    <label
                      htmlFor={`model-${line.id}`}
                      className="block text-xs font-semibold text-slate-600 uppercase"
                    >
                      Current Provider &amp; Model
                    </label>
                    <select
                      id={`model-${line.id}`}
                      value={line.currentModelId}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          currentModelId: e.target.value,
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    >
                      {PROVIDERS_ORDER.map((provider) => (
                        <optgroup
                          key={provider}
                          label={PROVIDER_LABELS[provider]}
                        >
                          {MODEL_CATALOG.filter(
                            (m) => m.provider === provider
                          ).map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Task Type */}
                  <div>
                    <label
                      htmlFor={`task-${line.id}`}
                      className="block text-xs font-semibold text-slate-600 uppercase"
                    >
                      Task Type
                    </label>
                    <select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          taskType: e.target.value as TaskType,
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    >
                      {Object.entries(TASK_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quality Requirement */}
                  <div>
                    <label
                      htmlFor={`quality-${line.id}`}
                      className="block text-xs font-semibold text-slate-600 uppercase"
                    >
                      Quality Bar
                    </label>
                    <select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          qualityRequirement: e.target.value as QualityRequirement,
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    >
                      {Object.entries(QUALITY_REQUIREMENT_LABELS).map(
                        ([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {/* Requests / Month */}
                  <div>
                    <label
                      htmlFor={`reqs-${line.id}`}
                      className="block text-xs font-semibold text-slate-600 uppercase"
                    >
                      Requests / Month
                    </label>
                    <input
                      id={`reqs-${line.id}`}
                      type="number"
                      min={1}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          requestsPerMonth: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    />
                  </div>

                  {/* Avg Input Tokens */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`in-${line.id}`}
                        className="block whitespace-nowrap text-xs font-semibold text-slate-600 uppercase"
                      >
                        Avg Input Tokens
                      </label>
                      <span className="whitespace-nowrap font-mono text-[11px] text-slate-500">
                        ≈{Math.round(line.avgInputTokens * 0.75).toLocaleString()}w
                      </span>
                    </div>
                    <input
                      id={`in-${line.id}`}
                      type="number"
                      min={1}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          avgInputTokens: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    />
                  </div>

                  {/* Avg Output Tokens */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`out-${line.id}`}
                        className="block whitespace-nowrap text-xs font-semibold text-slate-600 uppercase"
                      >
                        Avg Output Tokens
                      </label>
                      <span className="whitespace-nowrap font-mono text-[11px] text-slate-500">
                        ≈{Math.round(line.avgOutputTokens * 0.75).toLocaleString()}w
                      </span>
                    </div>
                    <input
                      id={`out-${line.id}`}
                      type="number"
                      min={1}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          avgOutputTokens: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    />
                  </div>

                  {/* Quick Sliders summary cell */}
                  <div className="flex flex-col justify-center rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <span className="font-mono font-semibold text-slate-800">
                      {(
                        ((line.requestsPerMonth *
                          (line.avgInputTokens + line.avgOutputTokens)) /
                          1_000_000)
                      ).toFixed(1)}
                      M total tokens/mo
                    </span>
                    <span className="text-[11px] text-slate-500">
                      ~{Math.round(line.avgInputTokens * line.repeatedPrefixShare)} cached prefix tokens
                    </span>
                  </div>
                </div>

                {/* Sliders for Prompt Caching & Batch Pricing */}
                <div className="grid gap-4 border-t border-slate-100 pt-3 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={`prefix-${line.id}`}
                        className="font-semibold text-slate-700"
                      >
                        Repeated Input Prefix (System prompt / shared docs)
                      </label>
                      <span className="font-mono font-bold text-emerald-700">
                        {Math.round(line.repeatedPrefixShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`prefix-${line.id}`}
                      type="range"
                      min={0}
                      max={95}
                      step={5}
                      value={Math.round(line.repeatedPrefixShare * 100)}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          repeatedPrefixShare: Number(e.target.value) / 100,
                        })
                      }
                      className="mt-2 w-full accent-emerald-700"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor={`batch-${line.id}`}
                        className="font-semibold text-slate-700"
                      >
                        Traffic that can wait up to 24h (Batch / Off-peak)
                      </label>
                      <span className="font-mono font-bold text-sky-700">
                        {Math.round(line.batchEligibleShare * 100)}%
                      </span>
                    </div>
                    <input
                      id={`batch-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(line.batchEligibleShare * 100)}
                      onChange={(e) =>
                        updateWorkloadLine(line.id, {
                          batchEligibleShare: Number(e.target.value) / 100,
                        })
                      }
                      className="mt-2 w-full accent-sky-700"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <button
              type="button"
              onClick={handleCalculateClick}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-emerald-800"
            >
              <Calculator className="h-5 w-5" />
              {hasCalculated ? "Recalculated Live Below" : "Calculate My LLM Savings"}
              <ArrowDown className="h-4 w-4" />
            </button>
            <p className="text-xs text-slate-500">
              Instant deterministic audit • No signup required to view full breakdown
            </p>
          </div>
        </section>

        {/* Step 3: Results */}
        <div ref={resultsSectionRef}>
          {auditSummary && (
            <ResultsDashboard summary={auditSummary} workloads={workloads} />
          )}
        </div>

        {/* FAQ */}
        <section id="faq" className="border-t border-slate-200 pt-10 space-y-4">
          <h2 className="text-xl font-bold text-slate-900">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={item.q} className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-8 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-5xl px-4">
          TokenTrim by Meterline • Official provider rates verified Dec 15, 2026 •
          Meterline is a fictional company created for the Credex 2026 Web Dev assignment.
        </div>
      </footer>
    </div>
  );
}
