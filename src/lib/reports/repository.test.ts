import { describe, expect, it, vi } from "vitest";
import { PRICING_CHECKED_DATE } from "@/data/models";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import type { SqlExecutor, SqlRow } from "@/lib/db";
import {
  ReportValidationError,
  createReportSnapshot,
  getReportSnapshot,
  isValidReportId,
} from "./repository";

const VALID_WORKLOAD = {
  lines: [
    {
      id: "line-1",
      label: "Support assistant",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40000,
      avgInputTokens: 1800,
      avgOutputTokens: 350,
      taskType: "chat" as const,
      qualityRequirement: "good enough is fine" as const,
      repeatedPrefixShare: 65,
      deferrableShare: 0,
    },
  ],
};

function createInMemoryReportSql(): {
  sql: SqlExecutor;
  rows: Map<string, SqlRow>;
  queries: string[];
} {
  const rows = new Map<string, SqlRow>();
  const queries: string[] = [];

  const sql: SqlExecutor = async (strings, ...params) => {
    const queryText = strings.join("?").replace(/\s+/g, " ").trim();
    queries.push(queryText);

    if (queryText.includes("INSERT INTO audit_reports")) {
      const id = String(params[0]);
      const pricingCheckedAt = String(params[1]);
      const workloadJson = JSON.parse(String(params[2]));
      const resultJson = JSON.parse(String(params[3]));
      const createdAt = "2026-12-20T09:00:00.000Z";

      const record: SqlRow = {
        id,
        created_at: createdAt,
        pricing_checked_at: pricingCheckedAt,
        workload_json: workloadJson,
        result_json: resultJson,
      };
      rows.set(id, record);
      return [
        {
          id,
          created_at: createdAt,
          pricing_checked_at: pricingCheckedAt,
        },
      ];
    }

    if (queryText.includes("FROM audit_reports WHERE id")) {
      const id = String(params[0]);
      const found = rows.get(id);
      return found ? [found] : [];
    }

    throw new Error(`Unexpected SQL query in mock: ${queryText}`);
  };

  return { sql, rows, queries };
}

describe("Report snapshot repository", () => {
  it("recomputes savings deterministically server-side, ignores tampered client totals, and generates a high-entropy ID", async () => {
    const { sql, rows, queries } = createInMemoryReportSql();
    const expectedResult = calculateWorkloadCost(VALID_WORKLOAD.lines);

    const snapshot = await createReportSnapshot({
      workload: {
        ...VALID_WORKLOAD,
        baselineSpend: 999_999,
        totalSavings: 999_999,
        result: { totalSavings: 999_999 },
      },
      sql,
    });

    expect(isValidReportId(snapshot.id)).toBe(true);
    expect(snapshot.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(snapshot.pricingCheckedAt).toBe(PRICING_CHECKED_DATE);
    expect(snapshot.result.baselineSpend).toBeCloseTo(expectedResult.baselineSpend, 6);
    expect(snapshot.result.totalSavings).toBeCloseTo(expectedResult.totalSavings, 6);
    expect(snapshot.result.totalSavings).not.toBe(999_999);
    expect(rows.size).toBe(1);
    expect(queries[0]).toContain("INSERT INTO audit_reports");
    expect(queries[0]).not.toContain("leads");
  });

  it("rejects invalid workloads without touching Postgres", async () => {
    const sql = vi.fn<SqlExecutor>();

    await expect(
      createReportSnapshot({
        workload: {
          lines: [
            {
              ...VALID_WORKLOAD.lines[0],
              modelId: "invented-model-99",
            },
          ],
        },
        sql,
      }),
    ).rejects.toBeInstanceOf(ReportValidationError);

    expect(sql).not.toHaveBeenCalled();
  });

  it("rejects malformed IDs in getReportSnapshot without querying Postgres, returns null when missing, and parses valid snapshots", async () => {
    const { sql, rows } = createInMemoryReportSql();
    const sqlSpy = vi.fn<SqlExecutor>(sql);

    for (const badId of [
      "",
      "short",
      "../etc/passwd",
      "invalid id with spaces!",
      "'; DROP TABLE audit_reports; --",
      "a".repeat(65),
    ]) {
      expect(await getReportSnapshot(badId, sqlSpy)).toBeNull();
    }
    expect(sqlSpy).not.toHaveBeenCalled();

    const missing = await getReportSnapshot("ValidLookingId_1234567", sqlSpy);
    expect(missing).toBeNull();
    expect(sqlSpy).toHaveBeenCalledTimes(1);

    const created = await createReportSnapshot({
      workload: VALID_WORKLOAD,
      sql,
    });

    // Inject an unexpected PII key in stored JSON to prove Zod .strip() removes it
    const stored = rows.get(created.id)!;
    (stored.workload_json as Record<string, unknown>).email = "leak@example.com";

    const fetched = await getReportSnapshot(created.id, sql);
    expect(fetched).not.toBeNull();
    expect(fetched?.id).toBe(created.id);
    expect(fetched?.pricingCheckedAt).toBe(PRICING_CHECKED_DATE);
    expect(fetched?.result.totalSavings).toBeCloseTo(created.result.totalSavings, 6);
    expect("email" in (fetched?.workload ?? {})).toBe(false);
  });
});
