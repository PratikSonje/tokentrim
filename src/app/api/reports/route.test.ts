import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import { POST, REPORTS_RATE_LIMIT_MAX_REQUESTS } from "./route";

const VALID_LINE = {
  id: "line-1",
  label: "Customer support bot",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40000,
  avgInputTokens: 1800,
  avgOutputTokens: 350,
  taskType: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixShare: 65,
  deferrableShare: 0,
};

function makeReportRequest(
  body: unknown,
  options?: { ip?: string; contentType?: string },
): Request {
  const headers: Record<string, string> = {
    "x-forwarded-for": options?.ip ?? "198.51.100.120",
  };
  if (options?.contentType !== undefined) {
    headers["content-type"] = options.contentType;
  } else {
    headers["content-type"] = "application/json";
  }

  return new Request("http://localhost:3000/api/reports", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/reports route handler", () => {
  beforeEach(() => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://neondb_owner:secret-db-pass@ep-mock.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    vi.stubEnv("IP_HASH_SECRET", "test-report-ip-salt");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim.example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("recomputes savings server-side, ignores tampered client totals, and returns 201 with shareUrl", async () => {
    const capturedQueries: Array<{ query: string; params: unknown[] }> = [];
    const ipCounts = new Map<string, number>();

    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      const parsed = JSON.parse(String(init?.body)) as {
        query: string;
        params: unknown[];
      };
      capturedQueries.push(parsed);

      if (parsed.query.includes("INSERT INTO api_rate_limits")) {
        const key = `${parsed.params[0]}::${parsed.params[1]}::${parsed.params[2]}`;
        const next = (ipCounts.get(key) ?? 0) + 1;
        ipCounts.set(key, next);
        return new Response(
          JSON.stringify({
            rows: [[String(next)]],
            fields: [{ name: "request_count", dataTypeID: 23 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (parsed.query.includes("INSERT INTO audit_reports")) {
        return new Response(
          JSON.stringify({
            rows: [
              [
                String(parsed.params[0]),
                "2026-12-20 09:10:00.000+00",
                String(parsed.params[1]),
              ],
            ],
            fields: [
              { name: "id", dataTypeID: 25 },
              { name: "created_at", dataTypeID: 1184 },
              { name: "pricing_checked_at", dataTypeID: 25 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      throw new Error(`Unexpected query: ${parsed.query}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      makeReportRequest(
        {
          workload: { lines: [VALID_LINE] },
          totalSavings: 999_999,
          baselineSpend: 1_000_000,
          result: { totalSavings: 999_999 },
        },
        { ip: "203.0.113.10" },
      ),
    );

    expect(res.status).toBe(201);
    const payload = await res.json();
    expect(payload.ok).toBe(true);
    expect(payload.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.shareUrl).toBe(
      `https://tokentrim.example.com/r/${payload.id}`,
    );

    // Verify server-computed result_json matches deterministic cost engine and ignores tampered totals
    const insertQuery = capturedQueries.find((q) =>
      q.query.includes("INSERT INTO audit_reports"),
    );
    expect(insertQuery).toBeDefined();
    const persistedResult = JSON.parse(String(insertQuery!.params[3]));
    const expectedResult = calculateWorkloadCost([VALID_LINE]);
    expect(persistedResult.totalSavings).toBeCloseTo(expectedResult.totalSavings, 6);
    expect(persistedResult.totalSavings).not.toBe(999_999);
  });

  it("returns 400 on invalid workload or non-JSON content type and 413 on >32KB UTF-8 payloads", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => {
      return new Response(
        JSON.stringify({
          rows: [["1"]],
          fields: [{ name: "request_count", dataTypeID: 23 }],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    const wrongTypeRes = await POST(
      makeReportRequest(
        { lines: [VALID_LINE] },
        { ip: "203.0.113.11", contentType: "text/plain" },
      ),
    );
    expect(wrongTypeRes.status).toBe(400);
    expect(await wrongTypeRes.json()).toMatchObject({
      ok: false,
      code: "INVALID_CONTENT_TYPE",
    });

    // 12,000 3-byte UTF-8 chars = 36,000 bytes (> 32,768 bytes)
    const oversizedRes = await POST(
      makeReportRequest(
        { lines: [{ ...VALID_LINE, label: "€".repeat(12000) }] },
        { ip: "203.0.113.11" },
      ),
    );
    expect(oversizedRes.status).toBe(413);
    expect(await oversizedRes.json()).toMatchObject({
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
    });

    const invalidWorkloadRes = await POST(
      makeReportRequest(
        { lines: [{ ...VALID_LINE, modelId: "not-a-real-model" }] },
        { ip: "203.0.113.11" },
      ),
    );
    expect(invalidWorkloadRes.status).toBe(400);
    expect(await invalidWorkloadRes.json()).toMatchObject({
      ok: false,
      code: "INVALID_WORKLOAD",
    });
  });

  it("enforces hourly IP rate limit (429) and fails closed (503) when DATABASE_URL is missing or DB errors", async () => {
    const ipCounts = new Map<string, number>();

    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      const parsed = JSON.parse(String(init?.body)) as {
        query: string;
        params: unknown[];
      };
      if (parsed.query.includes("INSERT INTO api_rate_limits")) {
        const key = `${parsed.params[0]}::${parsed.params[1]}::${parsed.params[2]}`;
        const existing = ipCounts.get(key) ?? 0;
        if (existing < REPORTS_RATE_LIMIT_MAX_REQUESTS) {
          ipCounts.set(key, existing + 1);
          return new Response(
            JSON.stringify({
              rows: [[String(existing + 1)]],
              fields: [{ name: "request_count", dataTypeID: 23 }],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            rows: [],
            fields: [{ name: "request_count", dataTypeID: 23 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      return new Response(
        JSON.stringify({
          rows: [
            [
              String(parsed.params[0]),
              "2026-12-20 09:10:00.000+00",
              String(parsed.params[1]),
            ],
          ],
          fields: [
            { name: "id", dataTypeID: 25 },
            { name: "created_at", dataTypeID: 1184 },
            { name: "pricing_checked_at", dataTypeID: 25 },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });
    vi.stubGlobal("fetch", fetchMock);

    for (let i = 0; i < REPORTS_RATE_LIMIT_MAX_REQUESTS; i += 1) {
      const okRes = await POST(
        makeReportRequest({ lines: [VALID_LINE] }, { ip: "203.0.113.12" }),
      );
      expect(okRes.status).toBe(201);
    }

    const limitedRes = await POST(
      makeReportRequest({ lines: [VALID_LINE] }, { ip: "203.0.113.12" }),
    );
    expect(limitedRes.status).toBe(429);
    expect(Number(limitedRes.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await limitedRes.json()).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
    });

    // DB outage fails closed with 503 and leaks zero secrets
    fetchMock.mockRejectedValueOnce(
      new Error("connection failed for secret-db-pass"),
    );
    const dbErrorRes = await POST(
      makeReportRequest({ lines: [VALID_LINE] }, { ip: "203.0.113.13" }),
    );
    expect(dbErrorRes.status).toBe(503);
    const dbErrorText = await dbErrorRes.text();
    expect(dbErrorText).not.toContain("secret-db-pass");
    expect(JSON.parse(dbErrorText)).toMatchObject({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
    });

    // Missing DATABASE_URL fails closed with 503
    vi.stubEnv("DATABASE_URL", "");
    const unconfiguredRes = await POST(
      makeReportRequest({ lines: [VALID_LINE] }, { ip: "203.0.113.14" }),
    );
    expect(unconfiguredRes.status).toBe(503);
    expect(await unconfiguredRes.json()).toMatchObject({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
    });
  });

  it("fails closed in production when NEXT_PUBLIC_APP_URL is unset and request host is untrusted", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new Request("https://evil-phishing.example/api/reports", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.15",
          host: "evil-phishing.example",
          "x-forwarded-host": "evil-phishing.example",
        },
        body: JSON.stringify({ lines: [VALID_LINE] }),
      }),
    );

    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
