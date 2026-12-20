import { createHash, createHmac } from "node:crypto";

export interface DailySpendState {
  spentMicrodollars: number;
  requestCount: number;
}

export interface RateLimitCheckInput {
  ipHash: string;
  nowMs: number;
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

export interface BudgetReserveInput {
  utcDate: string;
  worstCaseMicrodollars: number;
  maxDailyMicrodollars: number;
  maxDailyRequests: number;
}

export interface BudgetReserveResult {
  allowed: boolean;
  reason?: "spend_cap" | "request_cap";
}

export interface BudgetReconcileInput {
  utcDate: string;
  reservedMicrodollars: number;
  actualMicrodollars: number;
}

/**
 * Persistence boundary for per-IP rate limiting and the daily LLM spend/request cap.
 * Supports Neon Postgres in production and an in-memory store for tests/local fallback.
 */
export interface IntakeGuardStore {
  checkAndConsumeIpRateLimit(
    input: RateLimitCheckInput,
  ): Promise<RateLimitCheckResult>;
  reserveDailyBudget(input: BudgetReserveInput): Promise<BudgetReserveResult>;
  reconcileDailySpend(input: BudgetReconcileInput): Promise<void>;
}

/**
 * Hashes visitor IPs with HMAC-SHA256 when `secret` is configured, or plain SHA-256
 * otherwise so raw IPs are never stored while remaining consistent across serverless invocations.
 */
export function hashVisitorIp(ip: string, secret?: string): string {
  const normalizedIp = ip.trim() || "unknown";
  const key = secret?.trim() ?? "";
  if (key.length > 0) {
    return createHmac("sha256", key).update(normalizedIp).digest("hex");
  }
  return createHash("sha256").update(normalizedIp).digest("hex");
}

export function getUtcDateKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export interface InMemoryGuardInitialState {
  dailyByDate?: Record<string, DailySpendState>;
}

export interface InMemoryIntakeGuardStore extends IntakeGuardStore {
  inspectStateForTest(): {
    trackedIpHashes: string[];
    dailyByDate: Record<string, DailySpendState>;
  };
}

export function createInMemoryIntakeGuardStore(
  initial?: InMemoryGuardInitialState,
): InMemoryIntakeGuardStore {
  const ipTimestamps = new Map<string, number[]>();
  const dailyByDate = new Map<string, DailySpendState>();

  if (initial?.dailyByDate) {
    for (const [date, state] of Object.entries(initial.dailyByDate)) {
      dailyByDate.set(date, { ...state });
    }
  }

  return {
    async checkAndConsumeIpRateLimit({
      ipHash,
      nowMs,
      windowMs,
      maxRequests,
    }): Promise<RateLimitCheckResult> {
      const cutoff = nowMs - windowMs;
      const existing = ipTimestamps.get(ipHash) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= maxRequests) {
        const oldestActive = active[0] ?? nowMs;
        const retryAfterSeconds = Math.max(
          1,
          Math.ceil((oldestActive + windowMs - nowMs) / 1000),
        );
        ipTimestamps.set(ipHash, active);
        return { allowed: false, retryAfterSeconds };
      }

      active.push(nowMs);
      ipTimestamps.set(ipHash, active);
      return { allowed: true };
    },

    async reserveDailyBudget({
      utcDate,
      worstCaseMicrodollars,
      maxDailyMicrodollars,
      maxDailyRequests,
    }): Promise<BudgetReserveResult> {
      const current = dailyByDate.get(utcDate) ?? {
        spentMicrodollars: 0,
        requestCount: 0,
      };

      if (current.requestCount + 1 > maxDailyRequests) {
        return { allowed: false, reason: "request_cap" };
      }

      if (current.spentMicrodollars + worstCaseMicrodollars > maxDailyMicrodollars) {
        return { allowed: false, reason: "spend_cap" };
      }

      dailyByDate.set(utcDate, {
        spentMicrodollars: current.spentMicrodollars + worstCaseMicrodollars,
        requestCount: current.requestCount + 1,
      });

      return { allowed: true };
    },

    async reconcileDailySpend({
      utcDate,
      reservedMicrodollars,
      actualMicrodollars,
    }): Promise<void> {
      const current = dailyByDate.get(utcDate);
      if (!current) return;

      const delta = actualMicrodollars - reservedMicrodollars;
      dailyByDate.set(utcDate, {
        spentMicrodollars: Math.max(0, current.spentMicrodollars + delta),
        requestCount: current.requestCount,
      });
    },

    inspectStateForTest() {
      const snapshot: Record<string, DailySpendState> = {};
      for (const [date, state] of dailyByDate.entries()) {
        snapshot[date] = { ...state };
      }
      return {
        trackedIpHashes: Array.from(ipTimestamps.keys()),
        dailyByDate: snapshot,
      };
    },
  };
}

let defaultGuardStore: InMemoryIntakeGuardStore | null = null;

export function getDefaultIntakeGuardStore(): InMemoryIntakeGuardStore {
  if (!defaultGuardStore) {
    defaultGuardStore = createInMemoryIntakeGuardStore();
  }
  return defaultGuardStore;
}
