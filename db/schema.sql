-- TokenTrim Neon Postgres Schema (idempotent)
-- Strictly separates zero-PII audit_reports from PII-bearing leads.

CREATE TABLE IF NOT EXISTS intake_rate_limits (
  ip_hash TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (ip_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_intake_rate_limits_window_start
  ON intake_rate_limits (window_start);

CREATE TABLE IF NOT EXISTS api_rate_limits (
  scope TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (scope, ip_hash, window_start)
);

CREATE INDEX IF NOT EXISTS idx_api_rate_limits_window_start
  ON api_rate_limits (window_start);

CREATE TABLE IF NOT EXISTS intake_daily_usage (
  usage_date DATE PRIMARY KEY,
  request_count INT NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0
);

-- Strictly zero PII columns: never store email, name, company, or raw intake text here.
CREATE TABLE IF NOT EXISTS audit_reports (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  pricing_checked_at TEXT NOT NULL,
  workload_json JSONB NOT NULL,
  result_json JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  report_id TEXT NOT NULL REFERENCES audit_reports(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  company TEXT,
  savings_band TEXT NOT NULL,
  monthly_savings_usd DOUBLE PRECISION NOT NULL,
  email_status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_report_id
  ON leads (report_id);
