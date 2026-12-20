import { describe, expect, it, vi } from "vitest";
import { checkAndConsumeApiRateLimit, type SqlExecutor, type SqlRow } from "@/lib/db";
import {
  DAILY_GLOBAL_REQUEST_CAP,
  DAILY_LLM_SPEND_CAP_MICRODOLLARS,
  INTAKE_RATE_LIMIT_MAX_REQUESTS,
  INTAKE_RATE_LIMIT_WINDOW_MS,
  PostgresIntakeGuardStore,
  WORST_CASE_RESERVE_MICRODOLLARS,
  hashVisitorIp,
  processWorkloadIntake,
  type GeminiIntakeClient,
} from "./index";

interface MockDatabaseState {
  intakeRateLimits: Map<string, number>;
  apiRateLimits: Map<string, number>;
  dailyUsage: Map<string, { request_count: number; estimated_cost_usd: number }>;
  queries: string[];
}

function createMockSqlExecutor(initial?: {
  dailyUsage?: Record<string, { request_count: number; estimated_cost_usd: number }>;
}): { sql: SqlExecutor; state: MockDatabaseState } {
  const state: MockDatabaseState = {
    intakeRateLimits: new Map(),
    apiRateLimits: new Map(),
    dailyUsage: new Map(Object.entries(initial?.dailyUsage ?? {})),
    queries: [],
  };

  const sql: SqlExecutor = async (strings, ...params) => {
    const queryText = strings.join("?").replace(/\s+/g, " ").trim();
    state.queries.push(queryText);

    if (queryText.includes("INSERT INTO intake_rate_limits")) {
      const ipHash = String(params[0]);
      const windowStartIso = String(params[1]);
      const maxRequests = Number(params[2]);
      const key = `${ipHash}::${windowStartIso}`;
      const existing = state.intakeRateLimits.get(key);

      if (existing === undefined) {
        state.intakeRateLimits.set(key, 1);
        return [{ request_count: 1 }];
      }

      if (existing < maxRequests) {
        const next = existing + 1;
        state.intakeRateLimits.set(key, next);
        return [{ request_count: next }];
      }

      return [];
    }

    if (queryText.includes("INSERT INTO api_rate_limits")) {
      const scope = String(params[0]);
      const ipHash = String(params[1]);
      const windowStartIso = String(params[2]);
      const maxRequests = Number(params[3]);
      const key = `${scope}::${ipHash}::${windowStartIso}`;
      const existing = state.apiRateLimits.get(key);

      if (existing === undefined) {
        state.apiRateLimits.set(key, 1);
        return [{ request_count: 1 }];
      }

      if (existing < maxRequests) {
        const next = existing + 1;
        state.apiRateLimits.set(key, next);
        return [{ request_count: next }];
      }

      return [];
    }

    if (queryText.includes("INSERT INTO intake_daily_usage")) {
      const utcDate = String(params[0]);
      const reservedUsd = Number(params[1]);
      const maxDailyRequests = Number(params[3]);
      const maxDailyUsd = Number(params[5]);
      const existing = state.dailyUsage.get(utcDate);

      if (!existing) {
        const created = {
          request_count: 1,
          estimated_cost_usd: Number(reservedUsd.toFixed(6)),
        };
        state.dailyUsage.set(utcDate, created);
        return [created];
      }

      const nextCount = existing.request_count + 1;
      const nextUsd = Number((existing.estimated_cost_usd + reservedUsd).toFixed(6));

      if (nextCount <= maxDailyRequests && nextUsd <= Number(maxDailyUsd.toFixed(6))) {
        const updated = {
          request_count: nextCount,
          estimated_cost_usd: nextUsd,
        };
        state.dailyUsage.set(utcDate, updated);
        return [updated];
      }

      return [];
    }

    if (queryText.includes("FROM intake_daily_usage WHERE usage_date")) {
      const utcDate = String(params[0]);
      const existing = state.dailyUsage.get(utcDate);
      return existing ? [existing as unknown as SqlRow] : [];
    }

    if (queryText.includes("UPDATE intake_daily_usage SET estimated_cost_usd")) {
      const deltaUsd = Number(params[0]);
      const utcDate = String(params[1]);
      const existing = state.dailyUsage.get(utcDate);
      if (existing) {
        existing.estimated_cost_usd = Math.max(
          0,
          Number((existing.estimated_cost_usd + deltaUsd).toFixed(6)),
        );
      }
      return [];
    }

    throw new Error(`Unexpected SQL query in mock: ${queryText}`);
  };

  return { sql, state };
}

describe("PostgresIntakeGuardStore", () => {
  it("enforces the 10/hr per-IP limit using atomic upserts and SHA-256 hashed IPs", async () => {
    const { sql, state } = createMockSqlExecutor();
    const store = new PostgresIntakeGuardStore(sql);

    const rawIp = "198.51.100.42";
    const ipHash = hashVisitorIp(rawIp, "test-secret");
    const deterministicNoSaltHash = hashVisitorIp(rawIp);

    expect(ipHash).toMatch(/^[a-f0-9]{64}$/);
    expect(deterministicNoSaltHash).toMatch(/^[a-f0-9]{64}$/);
    expect(deterministicNoSaltHash).toBe(hashVisitorIp(rawIp));
    expect(ipHash).not.toContain(rawIp);

    const windowStart = Date.UTC(2026, 11, 20, 14, 0, 0);
    const results = await Promise.all(
      Array.from({ length: INTAKE_RATE_LIMIT_MAX_REQUESTS + 2 }, (_, idx) =>
        store.checkAndConsumeIpRateLimit({
          ipHash,
          nowMs: windowStart + idx * 1000,
          windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
          maxRequests: INTAKE_RATE_LIMIT_MAX_REQUESTS,
        }),
      ),
    );

    const allowedCount = results.filter((r) => r.allowed).length;
    const denied = results.filter((r) => !r.allowed);

    expect(allowedCount).toBe(INTAKE_RATE_LIMIT_MAX_REQUESTS);
    expect(denied).toHaveLength(2);
    expect(denied[0]?.retryAfterSeconds).toBeGreaterThan(0);

    // Next hourly window resets cleanly
    const nextWindowResult = await store.checkAndConsumeIpRateLimit({
      ipHash,
      nowMs: windowStart + INTAKE_RATE_LIMIT_WINDOW_MS + 1000,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: INTAKE_RATE_LIMIT_MAX_REQUESTS,
    });
    expect(nextWindowResult.allowed).toBe(true);

    expect(state.queries.some((q) => q.includes("ON CONFLICT (ip_hash, window_start) DO UPDATE"))).toBe(true);
  });

  it("enforces the 500/day request cap atomically without exceeding maxDailyRequests", async () => {
    const utcDate = "2026-12-20";
    const { sql, state } = createMockSqlExecutor({
      dailyUsage: {
        [utcDate]: {
          request_count: DAILY_GLOBAL_REQUEST_CAP - 2,
          estimated_cost_usd: 1.5,
        },
      },
    });
    const store = new PostgresIntakeGuardStore(sql);

    const reservations = await Promise.all(
      Array.from({ length: 5 }, () =>
        store.reserveDailyBudget({
          utcDate,
          worstCaseMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
          maxDailyMicrodollars: DAILY_LLM_SPEND_CAP_MICRODOLLARS,
          maxDailyRequests: DAILY_GLOBAL_REQUEST_CAP,
        }),
      ),
    );

    expect(reservations.filter((r) => r.allowed)).toHaveLength(2);
    const rejected = reservations.filter((r) => !r.allowed);
    expect(rejected).toHaveLength(3);
    for (const item of rejected) {
      expect(item.reason).toBe("request_cap");
    }

    expect(state.dailyUsage.get(utcDate)?.request_count).toBe(DAILY_GLOBAL_REQUEST_CAP);
  });

  it("enforces the $5/day USD budget cap and reconciles actual spend post-call", async () => {
    const utcDate = "2026-12-20";
    const { sql, state } = createMockSqlExecutor();
    const store = new PostgresIntakeGuardStore(sql);

    const first = await store.reserveDailyBudget({
      utcDate,
      worstCaseMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
      maxDailyMicrodollars: DAILY_LLM_SPEND_CAP_MICRODOLLARS,
      maxDailyRequests: DAILY_GLOBAL_REQUEST_CAP,
    });
    expect(first).toEqual({ allowed: true });
    expect(state.dailyUsage.get(utcDate)?.estimated_cost_usd).toBeCloseTo(0.00602, 6);

    await store.reconcileDailySpend({
      utcDate,
      reservedMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
      actualMicrodollars: 1_200,
    });
    expect(state.dailyUsage.get(utcDate)?.estimated_cost_usd).toBeCloseTo(0.0012, 6);

    // Move spend just under $5.00 so next worst-case reservation ($0.00602) exceeds $5.00
    state.dailyUsage.set(utcDate, {
      request_count: 100,
      estimated_cost_usd: 4.996,
    });

    const capped = await store.reserveDailyBudget({
      utcDate,
      worstCaseMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
      maxDailyMicrodollars: DAILY_LLM_SPEND_CAP_MICRODOLLARS,
      maxDailyRequests: DAILY_GLOBAL_REQUEST_CAP,
    });
    expect(capped).toEqual({ allowed: false, reason: "spend_cap" });
    expect(state.dailyUsage.get(utcDate)?.request_count).toBe(100);
    expect(state.dailyUsage.get(utcDate)?.estimated_cost_usd).toBe(4.996);
  });

  it("fails closed on DB errors and malformed query results so Gemini is never called", async () => {
    const failingSql: SqlExecutor = async () => {
      throw new Error("ECONNREFUSED postgres://secret-user:secret-pass@neon.tech/db");
    };
    const failingStore = new PostgresIntakeGuardStore(failingSql);

    await expect(
      failingStore.checkAndConsumeIpRateLimit({
        ipHash: "abc",
        nowMs: Date.UTC(2026, 11, 20, 14, 0, 0),
        windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
        maxRequests: INTAKE_RATE_LIMIT_MAX_REQUESTS,
      }),
    ).rejects.toThrow("ECONNREFUSED");

    await expect(
      failingStore.reserveDailyBudget({
        utcDate: "2026-12-20",
        worstCaseMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
        maxDailyMicrodollars: DAILY_LLM_SPEND_CAP_MICRODOLLARS,
        maxDailyRequests: DAILY_GLOBAL_REQUEST_CAP,
      }),
    ).rejects.toThrow("ECONNREFUSED");

    const malformedSql: SqlExecutor = async () => [{ unexpected_column: 1 }];
    const malformedStore = new PostgresIntakeGuardStore(malformedSql);
    await expect(
      malformedStore.checkAndConsumeIpRateLimit({
        ipHash: "abc",
        nowMs: Date.UTC(2026, 11, 20, 14, 0, 0),
        windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
        maxRequests: INTAKE_RATE_LIMIT_MAX_REQUESTS,
      }),
    ).rejects.toThrow("Invalid request_count");

    const neverCalledGemini: GeminiIntakeClient = {
      generateWorkloadJson: vi.fn(),
    };

    const intakeResult = await processWorkloadIntake(
      {
        body: { text: "40k chats on gpt-6.3-astra" },
        clientIp: "198.51.100.55",
      },
      {
        env: {
          AI_INTAKE_ENABLED: "true",
          GEMINI_API_KEY: "test-key",
          IP_HASH_SECRET: "test-salt",
        },
        geminiClient: neverCalledGemini,
        guardStore: failingStore,
      },
    );

    expect(intakeResult).toMatchObject({
      ok: false,
      fallbackToManual: true,
      code: "GUARD_UNAVAILABLE",
    });
    if (!intakeResult.ok) {
      expect(intakeResult.message).not.toContain("secret-pass");
      expect(intakeResult.message).not.toContain("ECONNREFUSED");
    }
    expect(neverCalledGemini.generateWorkloadJson).not.toHaveBeenCalled();
  });

  it("supports scoped api_rate_limits for reports and leads", async () => {
    const { sql } = createMockSqlExecutor();
    const ipHash = hashVisitorIp("203.0.113.88", "salt");
    const nowMs = Date.UTC(2026, 11, 20, 14, 15, 0);

    const r1 = await checkAndConsumeApiRateLimit(sql, {
      scope: "reports",
      ipHash,
      nowMs,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: 2,
    });
    const r2 = await checkAndConsumeApiRateLimit(sql, {
      scope: "reports",
      ipHash,
      nowMs: nowMs + 1000,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: 2,
    });
    const r3 = await checkAndConsumeApiRateLimit(sql, {
      scope: "reports",
      ipHash,
      nowMs: nowMs + 2000,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: 2,
    });
    const lead1 = await checkAndConsumeApiRateLimit(sql, {
      scope: "leads",
      ipHash,
      nowMs: nowMs + 2000,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: 2,
    });

    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(lead1.allowed).toBe(true);
  });
});
