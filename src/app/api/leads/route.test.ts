import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PRICING_CHECKED_DATE } from "@/data/models";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import { LEADS_RATE_LIMIT_MAX_REQUESTS, POST } from "./route";

const VALID_LINE = {
  id: "line-1",
  label: "Support bot",
  modelId: "gpt-6.3-astra",
  requestsPerMonth: 40_000,
  avgInputTokens: 1_800,
  avgOutputTokens: 350,
  taskType: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixShare: 65,
  deferrableShare: 0,
};

function makeLeadRequest(
  body: unknown,
  options?: { ip?: string; contentType?: string },
): Request {
  const headers: Record<string, string> = {
    "x-forwarded-for": options?.ip ?? "198.51.100.200",
    "content-type": options?.contentType ?? "application/json",
  };
  return new Request("http://localhost:3000/api/leads", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/leads route handler", () => {
  beforeEach(() => {
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://neondb_owner:secret-db-pass@ep-mock.us-east-1.aws.neon.tech/neondb?sslmode=require",
    );
    vi.stubEnv("IP_HASH_SECRET", "test-lead-ip-salt");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim.example.com");
    vi.stubEnv("EMAIL_DELIVERY_ENABLED", "true");
    vi.stubEnv("RESEND_API_KEY", "re_test_secret_key");
    vi.stubEnv("RESEND_FROM_EMAIL", "TokenTrim <onboarding@resend.dev>");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("creates snapshot, saves lead with server-computed savings, and emails via Resend on valid workload submit (201)", async () => {
    const capturedQueries: Array<{ query: string; params: unknown[] }> = [];
    const ipCounts = new Map<string, number>();

    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      const urlStr = String(url);
      if (urlStr.includes("api.resend.com")) {
        return new Response(JSON.stringify({ id: "re_msg_001" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }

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
                "2026-12-20 09:20:00.000+00",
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

      if (parsed.query.includes("INSERT INTO leads")) {
        return new Response(
          JSON.stringify({ rows: [], fields: [] }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      throw new Error(`Unexpected fetch URL/query: ${urlStr} ${parsed.query}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const expectedCost = calculateWorkloadCost([VALID_LINE]);

    const res = await POST(
      makeLeadRequest(
        {
          email: "  Alex@Acme.COM ",
          name: "Alex",
          company: "Acme Corp",
          workload: { lines: [VALID_LINE], totalSavings: 999_999 },
        },
        { ip: "203.0.113.100" },
      ),
    );

    expect(res.status).toBe(201);
    const payload = await res.json();
    expect(payload).toMatchObject({
      ok: true,
      emailSent: true,
      emailStatus: "sent",
    });
    expect(payload.reportId).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(payload.shareUrl).toBe(
      `https://tokentrim.example.com/r/${payload.reportId}`,
    );

    const leadInsert = capturedQueries.find((q) =>
      q.query.includes("INSERT INTO leads"),
    );
    expect(leadInsert).toBeDefined();
    expect(leadInsert!.params[1]).toBe(payload.reportId);
    expect(leadInsert!.params[2]).toBe("alex@acme.com");
    expect(leadInsert!.params[5]).toBe(expectedCost.ctaTier);
    expect(Number(leadInsert!.params[6])).toBe(
      Number(expectedCost.totalSavings.toFixed(2)),
    );
    expect(leadInsert!.params[7]).toBe("sent");
  });

  it("reuses an existing report snapshot when reportId is provided and handles Resend failure gracefully", async () => {
    const existingReportId = "ExistingReportId_123456";
    const workload = { lines: [VALID_LINE] };
    const computedResult = calculateWorkloadCost(workload.lines);
    const capturedQueries: Array<{ query: string; params: unknown[] }> = [];

    const fetchMock = vi.fn<typeof fetch>(async (url, init) => {
      const urlStr = String(url);
      if (urlStr.includes("api.resend.com")) {
        return new Response(
          JSON.stringify({
            statusCode: 403,
            message: "Domain not verified",
            name: "validation_error",
          }),
          { status: 403, headers: { "content-type": "application/json" } },
        );
      }

      const parsed = JSON.parse(String(init?.body)) as {
        query: string;
        params: unknown[];
      };
      capturedQueries.push(parsed);

      if (parsed.query.includes("INSERT INTO api_rate_limits")) {
        return new Response(
          JSON.stringify({
            rows: [["1"]],
            fields: [{ name: "request_count", dataTypeID: 23 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (parsed.query.includes("FROM audit_reports")) {
        return new Response(
          JSON.stringify({
            rows: [
              [
                existingReportId,
                "2026-12-20 09:20:00.000+00",
                PRICING_CHECKED_DATE,
                JSON.stringify(workload),
                JSON.stringify(computedResult),
              ],
            ],
            fields: [
              { name: "id", dataTypeID: 25 },
              { name: "created_at", dataTypeID: 1184 },
              { name: "pricing_checked_at", dataTypeID: 25 },
              { name: "workload_json", dataTypeID: 3802 },
              { name: "result_json", dataTypeID: 3802 },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      if (parsed.query.includes("INSERT INTO leads")) {
        return new Response(
          JSON.stringify({ rows: [], fields: [] }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }

      throw new Error(`Unexpected query: ${parsed.query}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      makeLeadRequest(
        {
          email: "founder@example.com",
          reportId: existingReportId,
        },
        { ip: "203.0.113.101" },
      ),
    );

    expect(res.status).toBe(201);
    const payload = await res.json();
    expect(payload).toMatchObject({
      ok: true,
      reportId: existingReportId,
      shareUrl: `https://tokentrim.example.com/r/${existingReportId}`,
      emailSent: false,
      emailStatus: "failed",
    });

    // Must NOT create a duplicate audit_reports row
    expect(
      capturedQueries.some((q) => q.query.includes("INSERT INTO audit_reports")),
    ).toBe(false);
    const leadInsert = capturedQueries.find((q) =>
      q.query.includes("INSERT INTO leads"),
    );
    expect(leadInsert?.params[7]).toBe("failed");
  });

  it("silently short-circuits honeypot submissions without touching DB or Resend, and validates 400 / 413 / 429 / 503", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    // 1. Honeypot
    const botRes = await POST(
      makeLeadRequest(
        {
          email: "bot@spam.example",
          website: "https://spam-link.example",
          workload: { lines: [VALID_LINE] },
        },
        { ip: "203.0.113.102" },
      ),
    );
    expect(botRes.status).toBe(200);
    expect(await botRes.json()).toMatchObject({
      ok: true,
      emailSent: false,
      emailStatus: "skipped",
    });
    expect(fetchMock).not.toHaveBeenCalled();

    // 2. Invalid email -> 400
    const badEmailRes = await POST(
      makeLeadRequest(
        { email: "not-an-email", workload: { lines: [VALID_LINE] } },
        { ip: "203.0.113.102" },
      ),
    );
    expect(badEmailRes.status).toBe(400);
    expect(await badEmailRes.json()).toMatchObject({
      ok: false,
      code: "INVALID_LEAD_INPUT",
    });

    // 3. Oversize >32KB UTF-8 body -> 413
    const hugeRes = await POST(
      makeLeadRequest(
        {
          email: "user@example.com",
          name: "€".repeat(12000),
          workload: { lines: [VALID_LINE] },
        },
        { ip: "203.0.113.102" },
      ),
    );
    expect(hugeRes.status).toBe(413);
    expect(await hugeRes.json()).toMatchObject({
      ok: false,
      code: "PAYLOAD_TOO_LARGE",
    });

    // 4. Rate limit -> 429
    let count = 0;
    let resendCallsWhileTesting = 0;
    let reportInsertCallsDuringRateLimit = 0;
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).includes("api.resend.com")) {
        resendCallsWhileTesting += 1;
        return new Response(JSON.stringify({ id: "re_msg_rl" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      const parsed = JSON.parse(String(init?.body)) as {
        query: string;
        params: unknown[];
      };
      if (parsed.query.includes("INSERT INTO api_rate_limits")) {
        count += 1;
        return new Response(
          JSON.stringify({
            rows: count <= LEADS_RATE_LIMIT_MAX_REQUESTS ? [[String(count)]] : [],
            fields: [{ name: "request_count", dataTypeID: 23 }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (parsed.query.includes("INSERT INTO audit_reports")) {
        if (count > LEADS_RATE_LIMIT_MAX_REQUESTS) {
          reportInsertCallsDuringRateLimit += 1;
        }
        return new Response(
          JSON.stringify({
            rows: [
              [
                String(parsed.params[0]),
                "2026-12-20 09:20:00.000+00",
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
      return new Response(
        JSON.stringify({ rows: [], fields: [] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    for (let i = 0; i < LEADS_RATE_LIMIT_MAX_REQUESTS; i += 1) {
      const okRes = await POST(
        makeLeadRequest(
          { email: "user@example.com", workload: { lines: [VALID_LINE] } },
          { ip: "203.0.113.103" },
        ),
      );
      expect(okRes.status).toBe(201);
    }

    const resendBeforeLimit = resendCallsWhileTesting;
    const limitedRes = await POST(
      makeLeadRequest(
        { email: "user@example.com", workload: { lines: [VALID_LINE] } },
        { ip: "203.0.113.103" },
      ),
    );
    expect(limitedRes.status).toBe(429);
    expect(Number(limitedRes.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await limitedRes.json()).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
    });
    expect(resendCallsWhileTesting).toBe(resendBeforeLimit);
    expect(reportInsertCallsDuringRateLimit).toBe(0);

    // 5. Missing DATABASE_URL -> 503
    vi.stubEnv("DATABASE_URL", "");
    const noDbRes = await POST(
      makeLeadRequest(
        { email: "user@example.com", workload: { lines: [VALID_LINE] } },
        { ip: "203.0.113.104" },
      ),
    );
    expect(noDbRes.status).toBe(503);
    expect(await noDbRes.json()).toMatchObject({
      ok: false,
      code: "DATABASE_UNAVAILABLE",
    });
  });

  it("blocks Host / X-Forwarded-Host phishing injection in Resend emails and fails closed without canonical origin in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "");

    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    // Untrusted request URL + missing NEXT_PUBLIC_APP_URL in production -> 503 before DB/Resend
    const untrustedHostReq = new Request("https://evil-phishing.example/api/leads", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": "203.0.113.105",
        host: "evil-phishing.example",
        "x-forwarded-host": "evil-phishing.example",
      },
      body: JSON.stringify({
        email: "victim@example.com",
        workload: { lines: [VALID_LINE] },
      }),
    });
    const blockedRes = await POST(untrustedHostReq);
    expect(blockedRes.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();

    // With NEXT_PUBLIC_APP_URL configured (even with trailing slash), spoofed Host/X-Forwarded-Host are ignored
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tokentrim.example.com/");
    let capturedEmailHtml = "";
    let capturedEmailText = "";
    fetchMock.mockImplementation(async (url, init) => {
      if (String(url).includes("api.resend.com")) {
        const emailBody = JSON.parse(String(init?.body)) as {
          html: string;
          text: string;
        };
        capturedEmailHtml = emailBody.html;
        capturedEmailText = emailBody.text;
        return new Response(JSON.stringify({ id: "re_msg_safe" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      const parsed = JSON.parse(String(init?.body)) as {
        query: string;
        params: unknown[];
      };
      if (parsed.query.includes("INSERT INTO api_rate_limits")) {
        return new Response(
          JSON.stringify({
            rows: [["1"]],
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
                "2026-12-20 09:20:00.000+00",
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
      return new Response(
        JSON.stringify({ rows: [], fields: [] }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    });

    const safeRes = await POST(
      new Request("https://evil-phishing.example/api/leads", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.106",
          host: "evil-phishing.example",
          "x-forwarded-host": "evil-phishing.example",
        },
        body: JSON.stringify({
          email: "victim@example.com",
          workload: { lines: [VALID_LINE] },
        }),
      }),
    );
    expect(safeRes.status).toBe(201);
    const safePayload = await safeRes.json();
    expect(safePayload.shareUrl).toBe(
      `https://tokentrim.example.com/r/${safePayload.reportId}`,
    );
    expect(capturedEmailHtml).toContain(safePayload.shareUrl);
    expect(capturedEmailText).toContain(safePayload.shareUrl);
    expect(capturedEmailHtml).not.toContain("evil-phishing.example");
    expect(capturedEmailText).not.toContain("evil-phishing.example");
  });
});
