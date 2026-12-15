"use client";

import React from "react";

interface LeverWaterfallChartProps {
  baselineMonthlyCost: number;
  optimizedMonthlyCost: number;
  leverBreakdown: {
    downgrade: number;
    caching: number;
    batch: number;
    routing: number;
    committedCapacity: number;
  };
}

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function LeverWaterfallChart({
  baselineMonthlyCost,
  optimizedMonthlyCost,
  leverBreakdown,
}: LeverWaterfallChartProps) {
  const items = [
    {
      key: "downgrade",
      label: "Model Downgrade",
      value: leverBreakdown.downgrade,
      color: "#059669",
      bg: "bg-emerald-50",
      dot: "bg-emerald-600",
    },
    {
      key: "caching",
      label: "Prompt Caching",
      value: leverBreakdown.caching,
      color: "#0d9488",
      bg: "bg-teal-50",
      dot: "bg-teal-600",
    },
    {
      key: "batch",
      label: "Batch / Off-Peak",
      value: leverBreakdown.batch,
      color: "#0284c7",
      bg: "bg-sky-50",
      dot: "bg-sky-600",
    },
    {
      key: "routing",
      label: "Easy-Turn Routing",
      value: leverBreakdown.routing,
      color: "#6366f1",
      bg: "bg-indigo-50",
      dot: "bg-indigo-500",
    },
    {
      key: "committed",
      label: "Meterline 20% Cap",
      value: leverBreakdown.committedCapacity,
      color: "#0f172a",
      bg: "bg-slate-100",
      dot: "bg-slate-900",
    },
  ];

  const totalBase = Math.max(baselineMonthlyCost, 0.01);
  const optimizedPct = Math.max(0, (optimizedMonthlyCost / totalBase) * 100);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Savings Contribution by Optimization Lever
          </h3>
          <p className="mt-0.5 text-sm text-slate-600">
            Applied sequentially so no two discounts ever double-count the same token.
          </p>
        </div>
        <span className="font-mono text-xs font-medium text-slate-500">
          Baseline {fmtUsd(baselineMonthlyCost)}/mo → {fmtUsd(optimizedMonthlyCost)}/mo
        </span>
      </div>

      {/* Stacked Proportional Bar */}
      <div
        className="mt-5 h-9 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex"
        role="img"
        aria-label={`Cost breakdown chart showing remaining spend ${fmtUsd(
          optimizedMonthlyCost
        )} and savings across five levers`}
      >
        <div
          style={{ width: `${Math.max(optimizedPct, optimizedMonthlyCost > 0 ? 3 : 0)}%` }}
          className="h-full bg-slate-300 transition-all duration-500"
          title={`Remaining Optimised Spend: ${fmtUsd(optimizedMonthlyCost)}/mo`}
        />
        {items.map((item) => {
          const pct = (item.value / totalBase) * 100;
          if (pct <= 0.2) return null;
          return (
            <div
              key={item.key}
              style={{ width: `${pct}%`, backgroundColor: item.color }}
              className="h-full border-l border-white/40 transition-all duration-500"
              title={`${item.label}: -${fmtUsd(item.value)}/mo (${pct.toFixed(1)}%)`}
            />
          );
        })}
      </div>

      {/* Individual Lever Bars */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {items.map((item) => {
          const pctOfBaseline =
            baselineMonthlyCost > 0
              ? (item.value / baselineMonthlyCost) * 100
              : 0;
          return (
            <div
              key={item.key}
              className={`rounded-xl border border-slate-200/80 p-3.5 ${item.bg}`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                <span className="text-xs font-medium text-slate-700">
                  {item.label}
                </span>
              </div>
              <div className="mt-2 font-mono text-lg font-bold tabular-nums text-slate-900">
                -{fmtUsd(item.value)}
                <span className="text-xs font-normal text-slate-500">/mo</span>
              </div>
              <div className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
                {pctOfBaseline.toFixed(1)}% of baseline
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
