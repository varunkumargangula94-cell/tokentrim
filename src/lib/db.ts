import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import { Pool } from "pg";
import { AuditCostSummary, WorkloadLineInput } from "./cost-engine";

export interface StoredAuditReport {
  id: string;
  createdAt: string;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  alertOnly: boolean;
  workloads: WorkloadLineInput[];
  summary: AuditCostSummary;
}

/**
 * Public report projection: PII (email, companyName, role, monthlySpendBand)
 * is strictly stripped before any public API or SSR rendering.
 */
export interface PublicAuditReport {
  id: string;
  createdAt: string;
  workloads: WorkloadLineInput[];
  summary: AuditCostSummary;
}

export function toPublicReport(report: StoredAuditReport): PublicAuditReport {
  return {
    id: report.id,
    createdAt: report.createdAt,
    workloads: report.workloads,
    summary: report.summary,
  };
}

let pool: Pool | null = null;
let schemaInitialized = false;

function getPool(): Pool | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!pool) {
    const needsSsl =
      !url.includes("localhost") && !url.includes("127.0.0.1");
    pool = new Pool({
      connectionString: url,
      max: 5,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return pool;
}

async function ensureSchema(db: Pool): Promise<void> {
  if (schemaInitialized) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS audit_reports (
      id TEXT PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      email TEXT NOT NULL,
      company_name TEXT,
      role TEXT,
      monthly_spend_band TEXT,
      alert_only BOOLEAN NOT NULL DEFAULT FALSE,
      workloads_json JSONB NOT NULL,
      summary_json JSONB NOT NULL,
      baseline_monthly_usd DOUBLE PRECISION NOT NULL,
      optimized_monthly_usd DOUBLE PRECISION NOT NULL,
      monthly_savings_usd DOUBLE PRECISION NOT NULL,
      annual_savings_usd DOUBLE PRECISION NOT NULL
    );
    CREATE TABLE IF NOT EXISTS llm_daily_spend (
      date_key TEXT PRIMARY KEY,
      spent_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
      call_count INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  schemaInitialized = true;
}

const LOCAL_FALLBACK_FILE = path.join(os.tmpdir(), "tokentrim-reports-dev.json");

function readLocalReports(): Record<string, StoredAuditReport> {
  try {
    if (!fs.existsSync(LOCAL_FALLBACK_FILE)) return {};
    const raw = fs.readFileSync(LOCAL_FALLBACK_FILE, "utf8");
    return JSON.parse(raw) as Record<string, StoredAuditReport>;
  } catch {
    return {};
  }
}

function writeLocalReports(data: Record<string, StoredAuditReport>): void {
  try {
    fs.writeFileSync(LOCAL_FALLBACK_FILE, JSON.stringify(data), "utf8");
  } catch {
    // Ignore filesystem failures in read-only runtimes
  }
}

export function generateReportId(): string {
  return crypto.randomBytes(7).toString("base64url");
}

export async function saveAuditReport(
  input: Omit<StoredAuditReport, "id" | "createdAt">
): Promise<{ report: StoredAuditReport; storageMode: "postgres" | "local-dev" }> {
  const id = generateReportId();
  const createdAt = new Date().toISOString();
  const report: StoredAuditReport = {
    id,
    createdAt,
    ...input,
  };

  const db = getPool();
  if (db) {
    await ensureSchema(db);
    await db.query(
      `INSERT INTO audit_reports (
        id, created_at, email, company_name, role, monthly_spend_band,
        alert_only, workloads_json, summary_json,
        baseline_monthly_usd, optimized_monthly_usd, monthly_savings_usd, annual_savings_usd
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10,$11,$12,$13)`,
      [
        report.id,
        report.createdAt,
        report.email,
        report.companyName ?? null,
        report.role ?? null,
        report.monthlySpendBand ?? null,
        report.alertOnly,
        JSON.stringify(report.workloads),
        JSON.stringify(report.summary),
        report.summary.totals.baselineMonthlyCost,
        report.summary.totals.optimizedMonthlyCost,
        report.summary.totals.totalMonthlySavings,
        report.summary.totals.totalAnnualSavings,
      ]
    );
    return { report, storageMode: "postgres" };
  }

  const store = readLocalReports();
  store[id] = report;
  writeLocalReports(store);
  return { report, storageMode: "local-dev" };
}

export async function getPublicReportById(
  id: string
): Promise<PublicAuditReport | null> {
  const safeId = id.trim();
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(safeId)) return null;

  const db = getPool();
  if (db) {
    await ensureSchema(db);
    const res = await db.query<{
      id: string;
      created_at: Date | string;
      workloads_json: WorkloadLineInput[];
      summary_json: AuditCostSummary;
    }>(
      `SELECT id, created_at, workloads_json, summary_json
       FROM audit_reports
       WHERE id = $1
       LIMIT 1`,
      [safeId]
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at),
      workloads: row.workloads_json,
      summary: row.summary_json,
    };
  }

  const store = readLocalReports();
  const found = store[safeId];
  return found ? toPublicReport(found) : null;
}

export async function checkDbLlmSpendBudget(
  estimatedMaxCallCostUsd: number,
  capUsd: number
): Promise<{ allowed: boolean; spentUsd: number }> {
  const db = getPool();
  if (!db) return { allowed: true, spentUsd: 0 };
  await ensureSchema(db);
  const dateKey = new Date().toISOString().slice(0, 10);
  const res = await db.query<{ spent_usd: number }>(
    `SELECT spent_usd FROM llm_daily_spend WHERE date_key = $1`,
    [dateKey]
  );
  const spentUsd = res.rows[0]?.spent_usd ?? 0;
  return {
    allowed: spentUsd + estimatedMaxCallCostUsd <= capUsd,
    spentUsd,
  };
}

export async function recordDbLlmSpend(actualCostUsd: number): Promise<void> {
  const db = getPool();
  if (!db) return;
  await ensureSchema(db);
  const dateKey = new Date().toISOString().slice(0, 10);
  await db.query(
    `INSERT INTO llm_daily_spend (date_key, spent_usd, call_count, updated_at)
     VALUES ($1, $2, 1, NOW())
     ON CONFLICT (date_key) DO UPDATE SET
       spent_usd = llm_daily_spend.spent_usd + EXCLUDED.spent_usd,
       call_count = llm_daily_spend.call_count + 1,
       updated_at = NOW()`,
    [dateKey, Math.max(0, actualCostUsd)]
  );
}
