import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { calculateAudit, WorkloadLineInput } from "@/lib/cost-engine";
import { saveAuditReport, toPublicReport } from "@/lib/db";
import { sendReportEmail } from "@/lib/email";
import { MODEL_CATALOG } from "@/lib/models";
import {
  QUALITY_REQUIREMENT_VALUES,
  TASK_TYPE_VALUES,
} from "@/lib/intake-schema";
import { checkRateLimit, extractClientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";

const VALID_MODEL_IDS = MODEL_CATALOG.map((m) => m.id) as [string, ...string[]];

const WorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(80),
  currentModelId: z.enum(VALID_MODEL_IDS),
  requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
  avgInputTokens: z.number().finite().min(1).max(1_000_000),
  avgOutputTokens: z.number().finite().min(1).max(200_000),
  taskType: z.enum(TASK_TYPE_VALUES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENT_VALUES),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  batchEligibleShare: z.number().finite().min(0).max(1),
});

const SaveReportSchema = z.object({
  email: z.string().trim().email("Please enter a valid work or personal email.").max(160),
  companyName: z.string().trim().max(120).optional(),
  role: z.string().trim().max(80).optional(),
  monthlySpendBand: z.string().trim().max(60).optional(),
  alertOnly: z.boolean().optional().default(false),
  workloads: z.array(WorkloadLineSchema).min(1).max(12),
});

export async function POST(req: NextRequest) {
  const ip = extractClientIp(req.headers);

  // Abuse protection on lead capture: max 10 submissions per IP per hour
  const rate = checkRateLimit(`reports:${ip}`, 10, 60 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many report saves from this IP. Please wait ${rate.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SaveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid report submission.",
      },
      { status: 400 }
    );
  }

  // Always recompute deterministically on the server so clients cannot forge savings
  const workloads: WorkloadLineInput[] = parsed.data.workloads;
  const summary = calculateAudit(workloads);

  const { report, storageMode } = await saveAuditReport({
    email: parsed.data.email,
    companyName: parsed.data.companyName || undefined,
    role: parsed.data.role || undefined,
    monthlySpendBand: parsed.data.monthlySpendBand || undefined,
    alertOnly: parsed.data.alertOnly,
    workloads,
    summary,
  });

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    req.nextUrl.origin;
  const shareUrl = `${origin}/r/${report.id}`;

  const emailResult = await sendReportEmail({
    to: parsed.data.email,
    reportUrl: shareUrl,
    summary,
    alertOnly: parsed.data.alertOnly,
  });

  return NextResponse.json(
    {
      id: report.id,
      shareUrl,
      storageMode,
      emailStatus: emailResult.status,
      emailDetail: emailResult.detail,
      publicReport: toPublicReport(report),
    },
    { status: 201 }
  );
}
