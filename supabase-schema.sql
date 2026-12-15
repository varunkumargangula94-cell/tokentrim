-- TokenTrim Postgres Schema (compatible with Supabase, Neon, and standard Postgres)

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

CREATE INDEX IF NOT EXISTS idx_audit_reports_created_at
  ON audit_reports (created_at DESC);

CREATE TABLE IF NOT EXISTS llm_daily_spend (
  date_key TEXT PRIMARY KEY,
  spent_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  call_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
