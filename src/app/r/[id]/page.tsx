import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { getPublicReportById } from "@/lib/db";
import { ResultsDashboard } from "@/components/ResultsDashboard";

export const dynamic = "force-dynamic";

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report Not Found — TokenTrim",
    };
  }

  const annual = fmtUsd(report.summary.totals.totalAnnualSavings);
  const monthly = fmtUsd(report.summary.totals.totalMonthlySavings);
  const pct = Math.round(report.summary.totals.savingsPercent);

  const title = `Save ${annual}/yr (${pct}% cut) — TokenTrim LLM Audit`;
  const description = `Audited ${report.workloads.length} LLM workload(s): cutting monthly spend by ${monthly}/mo via model right-sizing, prompt caching, batch pricing, routing, and Meterline.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-slate-900">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 hover:text-emerald-700"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-700 font-mono text-sm font-bold text-white">
              T
            </span>
            <span>TokenTrim</span>
            <span className="text-xs font-normal text-slate-500">
              by Meterline
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Audit your own stack
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
              <Shield className="h-3.5 w-3.5 text-emerald-700" />
              Public Snapshot • Email &amp; Company Stripped
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Shared LLM Cost Optimization Audit
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Generated {new Date(report.createdAt).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}{" "}
              • Report ID <span className="font-mono">{report.id}</span>
            </p>
          </div>
        </div>

        <ResultsDashboard
          summary={report.summary}
          workloads={report.workloads}
          showSaveForm={false}
          reportId={report.id}
        />
      </main>
    </div>
  );
}
