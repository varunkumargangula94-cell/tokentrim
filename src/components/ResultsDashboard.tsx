"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  Copy,
  ExternalLink,
  Mail,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  TrendingDown,
} from "lucide-react";
import { AuditCostSummary, WorkloadLineInput } from "@/lib/cost-engine";
import { TASK_TYPE_LABELS } from "@/lib/models";
import { LeverWaterfallChart } from "./LeverWaterfallChart";

interface ResultsDashboardProps {
  summary: AuditCostSummary;
  workloads: WorkloadLineInput[];
  showSaveForm?: boolean;
  reportId?: string;
}

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function ResultsDashboard({
  summary,
  workloads,
  showSaveForm = true,
  reportId,
}: ResultsDashboardProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("$1k – $5k/mo");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedShareUrl, setSavedShareUrl] = useState<string | null>(
    reportId ? `/r/${reportId}` : null
  );
  const [emailStatusMsg, setEmailStatusMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOrderDetails, setShowOrderDetails] = useState(false);

  const isLowSavings = summary.tierBanner === "low_savings";
  const isHighSavings = summary.tierBanner === "high_savings";

  async function handleSaveReport(e: React.FormEvent, alertOnly: boolean) {
    e.preventDefault();
    setSaveError(null);
    setEmailStatusMsg(null);
    setSaving(true);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || undefined,
          role: role || undefined,
          monthlySpendBand: alertOnly ? undefined : monthlySpendBand,
          alertOnly,
          workloads,
        }),
      });

      const json = (await res.json()) as {
        error?: string;
        shareUrl?: string;
        emailDetail?: string;
      };

      if (!res.ok || !json.shareUrl) {
        setSaveError(json.error ?? "Unable to save report right now.");
        return;
      }

      setSavedShareUrl(json.shareUrl);
      setEmailStatusMsg(json.emailDetail ?? "Report saved successfully.");
    } catch {
      setSaveError("Network error while saving report. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyShareLink() {
    if (!savedShareUrl) return;
    const absoluteUrl = savedShareUrl.startsWith("http")
      ? savedShareUrl
      : `${window.location.origin}${savedShareUrl}`;
    await navigator.clipboard.writeText(absoluteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <section
      aria-label="Optimization results"
      className="space-y-6"
    >
      {/* Headline Metric Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Current Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-4xl">
            {fmtUsd(summary.totals.baselineMonthlyCost)}
            <span className="text-base font-normal text-slate-500">/mo</span>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Standard uncached, synchronous list rates across {workloads.length}{" "}
            {workloads.length === 1 ? "workload" : "workloads"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Optimised Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-4xl">
            {fmtUsd(summary.totals.optimizedMonthlyCost)}
            <span className="text-base font-normal text-slate-500">/mo</span>
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Includes model right-sizing, caching, batch, routing &amp; Meterline 20%
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-950 p-6 text-white shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold tracking-wider text-emerald-300 uppercase">
              Potential Annual Savings
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-xs font-semibold text-emerald-200">
              <TrendingDown className="h-3.5 w-3.5" />
              {summary.totals.savingsPercent.toFixed(0)}% cut
            </span>
          </div>
          <p className="mt-2 font-mono text-3xl font-bold tracking-tight tabular-nums text-white sm:text-4xl">
            {fmtUsd(summary.totals.totalAnnualSavings)}
            <span className="text-base font-normal text-emerald-300">/yr</span>
          </p>
          <p className="mt-1 font-mono text-xs text-emerald-200 tabular-nums">
            {fmtUsd(summary.totals.totalMonthlySavings)} saved every month
          </p>
        </div>
      </div>

      {/* Conditional Tier Banner: High Savings (>$1k/mo) vs Honest Low Savings (<$50/mo) */}
      {isHighSavings && (
        <div className="rounded-2xl border border-emerald-300 bg-gradient-to-r from-emerald-50 via-teal-50 to-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-xs font-semibold text-white">
                <Sparkles className="h-3.5 w-3.5" />
                High-Impact Stack (&gt;$1,000/mo savings)
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Capture {fmtUsd(summary.totals.leverBreakdown.committedCapacity)}/mo
                more automatically with Meterline
              </h3>
              <p className="max-w-2xl text-sm text-slate-700">
                At your volume, Meterline&apos;s drop-in routing gateway handles
                model downgrades, easy-turn routing, and 20% committed-use
                capacity in one OpenAI-compatible endpoint—without refactoring
                each provider SDK.
              </p>
            </div>
            <a
              href="#save-report"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <PhoneCall className="h-4 w-4 text-emerald-400" />
              Save Report &amp; Book Meterline Call
            </a>
          </div>
        </div>
      )}

      {isLowSavings && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Honest verdict: your stack is already lean (&lt;$50/mo savings)
              </h3>
              <p className="mt-1 text-sm text-slate-700">
                You are already close to the efficiency frontier—we won&apos;t
                invent fake savings to sell you a gateway. Migration engineering
                would cost more than the{" "}
                <span className="font-mono font-semibold">
                  {fmtUsd(summary.totals.totalMonthlySavings)}/mo
                </span>{" "}
                gain. Leave your email below if you&apos;d like us to ping you
                only when provider prices drop for your stack.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Sequential Waterfall Chart */}
      <LeverWaterfallChart
        baselineMonthlyCost={summary.totals.baselineMonthlyCost}
        optimizedMonthlyCost={summary.totals.optimizedMonthlyCost}
        leverBreakdown={summary.totals.leverBreakdown}
      />

      {/* Methodology Order Accordion */}
      <div className="rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <button
          type="button"
          onClick={() => setShowOrderDetails((prev) => !prev)}
          className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-800"
          aria-expanded={showOrderDetails}
        >
          <span>How we prevent double-counting (5-step sequential order)</span>
          <span className="font-mono text-xs text-emerald-700">
            {showOrderDetails ? "Hide" : "Inspect math"}
          </span>
        </button>
        {showOrderDetails && (
          <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {summary.leverOrderExplanation.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Per-Line Breakdown & Top 3 Models */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-900">
          Per-Workload Breakdown &amp; Top 3 Model Options
        </h3>

        {summary.lines.map((item) => (
          <div
            key={item.line.id}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-slate-900">
                    {item.line.label}
                  </h4>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {TASK_TYPE_LABELS[item.line.taskType]}
                  </span>
                  <span className="font-mono text-xs text-slate-500">
                    {item.line.requestsPerMonth.toLocaleString()} req/mo
                  </span>
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
                  <span className="font-medium">{item.currentModel.name}</span>
                  <span className="font-mono text-slate-500">
                    ({fmtUsd(item.baselineMonthlyCost)}/mo)
                  </span>
                  <ArrowRight className="h-4 w-4 text-emerald-600" />
                  <span className="font-semibold text-emerald-700">
                    {item.recommendedModel.name}
                  </span>
                  <span className="font-mono font-semibold text-emerald-700">
                    ({fmtUsd(item.optimizedMonthlyCost)}/mo)
                  </span>
                </p>
                <p className="mt-1.5 text-sm text-slate-600">
                  {item.oneSentenceReason}
                </p>
              </div>

              <div className="text-right">
                <span className="text-xs font-medium text-slate-500 uppercase">
                  Line Savings
                </span>
                <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                  -{fmtUsd(item.totalMonthlySavings)}/mo
                </p>
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  -{fmtUsd(item.totalAnnualSavings)}/yr
                </p>
              </div>
            </div>

            {/* Subtle warnings / routing transparency */}
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              {item.cachingSkippedReason && (
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 text-amber-800 border border-amber-200">
                  Caching skipped: {item.cachingSkippedReason}
                </span>
              )}
              {item.routingModel && (
                <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-800 border border-indigo-200">
                  Routing ({Math.round(item.routingAssumedSplit * 100)}% →{" "}
                  {item.routingModel.name}): {item.routingReason}
                </span>
              )}
            </div>

            {/* Top 3 Model Options Comparison Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                    <th className="py-2 pr-3">Model Option</th>
                    <th className="py-2 px-3">Task Quality Tier</th>
                    <th className="py-2 px-3">Est. Monthly (Post-Cache/Batch)</th>
                    <th className="py-2 pl-3">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {item.topOptions.map((opt) => (
                    <tr
                      key={opt.model.id}
                      className={
                        opt.isRecommended ? "bg-emerald-50/50" : undefined
                      }
                    >
                      <td className="py-2.5 pr-3 font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{opt.model.name}</span>
                          {opt.isRecommended && (
                            <span className="rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white">
                              Recommended
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-normal text-slate-500">
                          <span>{opt.model.providerLabel}</span>
                          <span>•</span>
                          <a
                            href={opt.model.pricingUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 whitespace-nowrap font-medium text-emerald-700 hover:underline"
                          >
                            Verify rate
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs capitalize text-slate-700">
                          {opt.qualityTier}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold tabular-nums text-slate-900">
                        {fmtUsd(opt.monthlyCostBeforeCommitted)}/mo
                        <span className="block text-[11px] font-normal text-emerald-700">
                          {fmtUsd(opt.monthlyCostWithCommitted)} w/ Meterline 20%
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-slate-600">
                        {opt.tradeoffNote}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Post-Result Lead Capture & Shareable URL */}
      {showSaveForm && (
        <div
          id="save-report"
          className="rounded-2xl border border-slate-300 bg-white p-6 shadow-sm"
        >
          <div className="max-w-2xl">
            <h3 className="text-lg font-bold text-slate-900">
              {isLowSavings
                ? "Get alerted when model prices drop for your stack"
                : "Save & share this cost audit"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {isLowSavings
                ? "Enter your email to generate a shareable snapshot and receive alerts only if provider pricing drops meaningfully for your current models."
                : "We'll email you a permanent snapshot and generate a public link with your email and company name stripped out."}
            </p>
          </div>

          {!savedShareUrl ? (
            <form
              onSubmit={(e) => handleSaveReport(e, isLowSavings)}
              className="mt-5 grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label
                  htmlFor="lead-email"
                  className="block text-xs font-semibold text-slate-700 uppercase"
                >
                  Work or Personal Email *
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                />
              </div>

              {!isLowSavings && (
                <>
                  <div>
                    <label
                      htmlFor="lead-company"
                      className="block text-xs font-semibold text-slate-700 uppercase"
                    >
                      Company (Optional — stripped from public URL)
                    </label>
                    <input
                      id="lead-company"
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme AI"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="lead-role"
                      className="block text-xs font-semibold text-slate-700 uppercase"
                    >
                      Role (Optional)
                    </label>
                    <input
                      id="lead-role"
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="CTO / Staff Engineer"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="lead-spend-band"
                      className="block text-xs font-semibold text-slate-700 uppercase"
                    >
                      Approximate Monthly LLM Spend (Optional)
                    </label>
                    <select
                      id="lead-spend-band"
                      value={monthlySpendBand}
                      onChange={(e) => setMonthlySpendBand(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
                    >
                      <option value="<$500/mo">&lt; $500 / month</option>
                      <option value="$500 – $1k/mo">$500 – $1,000 / month</option>
                      <option value="$1k – $5k/mo">$1,000 – $5,000 / month</option>
                      <option value="$5k – $25k/mo">$5,000 – $25,000 / month</option>
                      <option value="$25k+/mo">$25,000+ / month</option>
                    </select>
                  </div>
                </>
              )}

              {saveError && (
                <p className="sm:col-span-2 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 border border-rose-200">
                  {saveError}
                </p>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  {isLowSavings ? (
                    <Bell className="h-4 w-4" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  {saving
                    ? "Saving report..."
                    : isLowSavings
                    ? "Notify me when prices drop"
                    : "Email Report & Generate Public Link"}
                </button>
                <span className="text-xs text-slate-500">
                  Public links strip email and company name automatically.
                </span>
              </div>
            </form>
          ) : (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <Check className="h-4 w-4 text-emerald-700" />
                <span>{emailStatusMsg ?? "Public share link ready!"}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <code className="flex-1 truncate rounded-lg border border-emerald-200 bg-white px-3 py-2 font-mono text-xs text-slate-800">
                  {savedShareUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? "Copied" : "Copy link"}
                </button>
                <a
                  href={savedShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Open public card
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
