import { AuditCostSummary } from "./cost-engine";

export type EmailDeliveryStatus =
  | "sent"
  | "skipped_unconfigured"
  | "failed";

export interface SendReportEmailResult {
  status: EmailDeliveryStatus;
  detail: string;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  summary: AuditCostSummary;
  alertOnly: boolean;
}): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return {
      status: "skipped_unconfigured",
      detail: "RESEND_API_KEY not configured; report saved with shareable URL.",
    };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "TokenTrim <onboarding@resend.dev>";

  const monthlySavings = formatUsd(params.summary.totals.totalMonthlySavings);
  const annualSavings = formatUsd(params.summary.totals.totalAnnualSavings);
  const baseline = formatUsd(params.summary.totals.baselineMonthlyCost);
  const optimized = formatUsd(params.summary.totals.optimizedMonthlyCost);

  const subject = params.alertOnly
    ? "Price-drop alerts enabled for your LLM stack — TokenTrim"
    : `Your TokenTrim LLM Audit: Save ${monthlySavings}/mo (${annualSavings}/yr)`;

  const meterlineNote =
    params.summary.tierBanner === "high_savings"
      ? `<p style="padding:12px 16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;color:#065f46;">
          <strong>High-savings stack detected (&gt;$1,000/mo):</strong> Meterline's routing gateway + 20% committed capacity can capture these savings automatically without rewriting model adapters.
         </p>`
      : "";

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;line-height:1.55;">
      <p style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#059669;font-weight:700;">TokenTrim by Meterline</p>
      <h1 style="font-size:22px;margin:8px 0 12px;">Your LLM Cost Optimization Report</h1>
      <p>Here is the saved snapshot of your audit:</p>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;background:#f8fafc;border-radius:8px;">
        <tr>
          <td style="padding:12px;border-bottom:1px solid #e2e8f0;color:#475569;">Current monthly spend</td>
          <td style="padding:12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${baseline}/mo</td>
        </tr>
        <tr>
          <td style="padding:12px;border-bottom:1px solid #e2e8f0;color:#475569;">Optimised monthly spend</td>
          <td style="padding:12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${optimized}/mo</td>
        </tr>
        <tr>
          <td style="padding:12px;color:#065f46;font-weight:600;">Potential annual savings</td>
          <td style="padding:12px;text-align:right;color:#059669;font-weight:700;font-size:18px;">${annualSavings}/yr</td>
        </tr>
      </table>
      ${meterlineNote}
      <p style="margin:20px 0;">
        <a href="${params.reportUrl}" style="display:inline-block;padding:12px 20px;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600;">
          Open Shareable Report &rarr;
        </a>
      </p>
      <p style="font-size:12px;color:#64748b;">
        Your email and company details are stripped from the public link above.
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        from: fromEmail,
        to: [params.to],
        subject,
        html,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        status: "failed",
        detail: `Resend rejected delivery (${res.status}): ${errText.slice(0, 140)}`,
      };
    }

    return {
      status: "sent",
      detail: `Report link emailed to ${params.to}.`,
    };
  } catch {
    return {
      status: "failed",
      detail: "Email delivery timed out; shareable report link is ready.",
    };
  }
}
