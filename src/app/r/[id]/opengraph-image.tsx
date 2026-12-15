import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/db";

export const runtime = "nodejs";
export const alt = "TokenTrim LLM Cost Audit Savings Report";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function fmtUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export default async function OgImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  const baseline = report
    ? fmtUsd(report.summary.totals.baselineMonthlyCost)
    : "$0";
  const optimized = report
    ? fmtUsd(report.summary.totals.optimizedMonthlyCost)
    : "$0";
  const annualSavings = report
    ? fmtUsd(report.summary.totals.totalAnnualSavings)
    : "$0";
  const monthlySavings = report
    ? fmtUsd(report.summary.totals.totalMonthlySavings)
    : "$0";
  const pct = report
    ? Math.round(report.summary.totals.savingsPercent)
    : 0;
  const lineCount = report ? report.workloads.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "10px",
                backgroundColor: "#10b981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 800,
                color: "#022c22",
              }}
            >
              T
            </div>
            <span style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              TokenTrim
            </span>
            <span style={{ fontSize: "20px", color: "#94a3b8" }}>
              by Meterline
            </span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: "999px",
              backgroundColor: "#064e3b",
              border: "1px solid #10b981",
              color: "#6ee7b7",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            {`${lineCount} ${lineCount === 1 ? "Workload" : "Workloads"} Audited`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <span
            style={{
              fontSize: "22px",
              textTransform: "uppercase",
              letterSpacing: "0.1em",
              color: "#34d399",
              fontWeight: 700,
            }}
          >
            Potential Annual LLM Savings
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
            <span
              style={{
                fontSize: "88px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                color: "#ffffff",
                lineHeight: 1,
              }}
            >
              {`${annualSavings}/yr`}
            </span>
            <span
              style={{
                fontSize: "32px",
                fontWeight: 700,
                color: "#34d399",
              }}
            >
              {`(${pct}% cut)`}
            </span>
          </div>
          <span style={{ fontSize: "26px", color: "#cbd5e1" }}>
            {`${monthlySavings}/mo saved — down from ${baseline}/mo to ${optimized}/mo`}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #334155",
            paddingTop: "24px",
            fontSize: "20px",
            color: "#94a3b8",
          }}
        >
          <span>Model Downgrade • Prompt Caching • Batch • Routing • Meterline</span>
          <span style={{ color: "#e2e8f0", fontWeight: 600 }}>
            Audit your stack free →
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
