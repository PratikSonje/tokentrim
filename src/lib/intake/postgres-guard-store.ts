import { computeFixedRateLimitWindow, type SqlExecutor } from "@/lib/db";
import type {
  BudgetReconcileInput,
  BudgetReserveInput,
  BudgetReserveResult,
  IntakeGuardStore,
  RateLimitCheckInput,
  RateLimitCheckResult,
} from "./guard-store";

const MICRODOLLARS_PER_USD = 1_000_000;

/**
 * Atomic Postgres-backed implementation of `IntakeGuardStore` using single-statement
 * `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` so concurrent serverless invocations
 * cannot race past the hourly IP limit, daily request cap, or $5/day USD budget cap.
 */
export class PostgresIntakeGuardStore implements IntakeGuardStore {
  private readonly sql: SqlExecutor;

  constructor(sql: SqlExecutor) {
    this.sql = sql;
  }

  async checkAndConsumeIpRateLimit({
    ipHash,
    nowMs,
    windowMs,
    maxRequests,
  }: RateLimitCheckInput): Promise<RateLimitCheckResult> {
    if (windowMs <= 0 || maxRequests <= 0) {
      const { retryAfterSeconds } = computeFixedRateLimitWindow(nowMs, windowMs);
      return { allowed: false, retryAfterSeconds };
    }

    const { windowStartIso, retryAfterSeconds } = computeFixedRateLimitWindow(
      nowMs,
      windowMs,
    );

    const rows = await this.sql`
      INSERT INTO intake_rate_limits (ip_hash, window_start, request_count)
      VALUES (${ipHash}, ${windowStartIso}::timestamptz, 1)
      ON CONFLICT (ip_hash, window_start) DO UPDATE
      SET request_count = intake_rate_limits.request_count + 1
      WHERE intake_rate_limits.request_count < ${maxRequests}
      RETURNING request_count
    `;

    if (!Array.isArray(rows)) {
      throw new Error("Unexpected SQL response from intake_rate_limits.");
    }

    if (rows.length === 0) {
      return { allowed: false, retryAfterSeconds };
    }

    const count = rows[0]?.request_count;
    if (count === undefined || count === null || !Number.isFinite(Number(count))) {
      throw new Error("Invalid request_count returned from intake_rate_limits.");
    }

    return { allowed: true };
  }

  async reserveDailyBudget({
    utcDate,
    worstCaseMicrodollars,
    maxDailyMicrodollars,
    maxDailyRequests,
  }: BudgetReserveInput): Promise<BudgetReserveResult> {
    if (maxDailyRequests < 1) {
      return { allowed: false, reason: "request_cap" };
    }

    if (worstCaseMicrodollars < 0 || maxDailyMicrodollars < 0) {
      throw new Error("Daily budget microdollar inputs must be non-negative.");
    }

    if (worstCaseMicrodollars > maxDailyMicrodollars) {
      return { allowed: false, reason: "spend_cap" };
    }

    const reservedUsd = worstCaseMicrodollars / MICRODOLLARS_PER_USD;
    const maxDailyUsd = maxDailyMicrodollars / MICRODOLLARS_PER_USD;

    const rows = await this.sql`
      INSERT INTO intake_daily_usage (usage_date, request_count, estimated_cost_usd)
      VALUES (${utcDate}::date, 1, ${reservedUsd})
      ON CONFLICT (usage_date) DO UPDATE
      SET
        request_count = intake_daily_usage.request_count + 1,
        estimated_cost_usd = ROUND(((intake_daily_usage.estimated_cost_usd)::numeric + (${reservedUsd})::numeric), 6)::double precision
      WHERE
        intake_daily_usage.request_count + 1 <= ${maxDailyRequests}
        AND ROUND(((intake_daily_usage.estimated_cost_usd)::numeric + (${reservedUsd})::numeric), 6) <= ROUND((${maxDailyUsd})::numeric, 6)
      RETURNING request_count, estimated_cost_usd
    `;

    if (!Array.isArray(rows)) {
      throw new Error("Unexpected SQL response from intake_daily_usage.");
    }

    if (rows.length > 0) {
      const count = rows[0]?.request_count;
      const cost = rows[0]?.estimated_cost_usd;
      if (!Number.isFinite(Number(count)) || !Number.isFinite(Number(cost))) {
        throw new Error("Invalid reservation row returned from intake_daily_usage.");
      }
      return { allowed: true };
    }

    const existing = await this.sql`
      SELECT request_count, estimated_cost_usd
      FROM intake_daily_usage
      WHERE usage_date = ${utcDate}::date
    `;

    if (!Array.isArray(existing) || existing.length === 0) {
      throw new Error("Missing intake_daily_usage row after capped reservation.");
    }

    const currentCount = Number(existing[0]?.request_count);
    if (!Number.isFinite(currentCount)) {
      throw new Error("Invalid request_count in intake_daily_usage.");
    }

    return {
      allowed: false,
      reason: currentCount + 1 > maxDailyRequests ? "request_cap" : "spend_cap",
    };
  }

  async reconcileDailySpend({
    utcDate,
    reservedMicrodollars,
    actualMicrodollars,
  }: BudgetReconcileInput): Promise<void> {
    const deltaUsd =
      (actualMicrodollars - reservedMicrodollars) / MICRODOLLARS_PER_USD;
    if (deltaUsd === 0) return;

    await this.sql`
      UPDATE intake_daily_usage
      SET estimated_cost_usd = GREATEST(
        0,
        ROUND(((estimated_cost_usd)::numeric + (${deltaUsd})::numeric), 6)::double precision
      )
      WHERE usage_date = ${utcDate}::date
    `;
  }
}

export function createPostgresIntakeGuardStore(
  sql: SqlExecutor,
): PostgresIntakeGuardStore {
  return new PostgresIntakeGuardStore(sql);
}
