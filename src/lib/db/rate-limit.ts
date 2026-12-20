import type { SqlExecutor } from "./client";

export type RateLimitScope = "intake" | "reports" | "leads";

export interface ScopedRateLimitInput {
  scope: RateLimitScope;
  ipHash: string;
  nowMs: number;
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export interface FixedRateLimitWindow {
  windowStartIso: string;
  retryAfterSeconds: number;
}

export function computeFixedRateLimitWindow(
  nowMs: number,
  windowMs: number,
): FixedRateLimitWindow {
  const safeWindowMs = Math.max(windowMs, 1000);
  const windowStartMs = Math.floor(nowMs / safeWindowMs) * safeWindowMs;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((windowStartMs + safeWindowMs - nowMs) / 1000),
  );
  return {
    windowStartIso: new Date(windowStartMs).toISOString(),
    retryAfterSeconds,
  };
}

/**
 * Atomic fixed-window rate limiter backed by `api_rate_limits` for shared use
 * across intake, report snapshot creation, and lead capture routes.
 */
export async function checkAndConsumeApiRateLimit(
  sql: SqlExecutor,
  { scope, ipHash, nowMs, windowMs, maxRequests }: ScopedRateLimitInput,
): Promise<RateLimitDecision> {
  if (windowMs <= 0 || maxRequests <= 0) {
    const { retryAfterSeconds } = computeFixedRateLimitWindow(nowMs, windowMs);
    return { allowed: false, retryAfterSeconds };
  }

  const { windowStartIso, retryAfterSeconds } = computeFixedRateLimitWindow(
    nowMs,
    windowMs,
  );

  const rows = await sql`
    INSERT INTO api_rate_limits (scope, ip_hash, window_start, request_count)
    VALUES (${scope}, ${ipHash}, ${windowStartIso}::timestamptz, 1)
    ON CONFLICT (scope, ip_hash, window_start) DO UPDATE
    SET request_count = api_rate_limits.request_count + 1
    WHERE api_rate_limits.request_count < ${maxRequests}
    RETURNING request_count
  `;

  if (!Array.isArray(rows)) {
    throw new Error("Invalid SQL result from api_rate_limits.");
  }

  if (rows.length === 0) {
    return { allowed: false, retryAfterSeconds };
  }

  if (rows[0]?.request_count === undefined || rows[0]?.request_count === null) {
    throw new Error("Missing request_count from api_rate_limits.");
  }

  return { allowed: true };
}
