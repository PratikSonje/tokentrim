import { describe, expect, it, vi } from "vitest";
import { INTAKE_MAX_INPUT_CHARS } from "./types";
import {
  SAMPLE_INTAKE_DESCRIPTION,
  extractedLinesToDraftLines,
  submitPlainEnglishIntake,
} from "./client";

describe("Plain-English intake client helpers", () => {
  it("provides a non-empty sample description within the 2,000-character cap", () => {
    expect(SAMPLE_INTAKE_DESCRIPTION.trim().length).toBeGreaterThan(20);
    expect(SAMPLE_INTAKE_DESCRIPTION.length).toBeLessThanOrEqual(
      INTAKE_MAX_INPUT_CHARS,
    );
  });

  it("maps extracted workload lines to DraftWorkloadLine[] and tracks inferred fields per line", () => {
    const mapped = extractedLinesToDraftLines([
      {
        id: "intake-line-1",
        label: "Customer support bot",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 40000,
        avgInputTokens: 1500,
        avgOutputTokens: 350,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 65,
        deferrableShare: 0,
        inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
      },
    ]);

    expect(mapped.draftLines).toEqual([
      {
        id: "intake-line-1",
        label: "Customer support bot",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: "40000",
        avgInputTokens: "1500",
        avgOutputTokens: "350",
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: "65",
        deferrableShare: "0",
      },
    ]);
    expect(mapped.inferredByLineId["intake-line-1"]).toEqual([
      "avgInputTokens",
      "avgOutputTokens",
      "repeatedPrefixShare",
    ]);
  });

  it("handles 200 success and all fallback HTTP statuses (400, 422, 429 with Retry-After, 502, 503, 504) plus network errors", async () => {
    const successFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          fallbackToManual: false,
          model: "gemini-3.5-flash-lite",
          lines: [
            {
              id: "intake-1",
              label: "Support bot",
              modelId: "gpt-6.3-astra",
              requestsPerMonth: 40000,
              avgInputTokens: 1200,
              avgOutputTokens: 350,
              taskType: "chat",
              qualityRequirement: "good enough is fine",
              repeatedPrefixShare: 60,
              deferrableShare: 0,
              inferredFields: ["avgInputTokens"],
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );

    const okResult = await submitPlainEnglishIntake(
      "40k chats on gpt-6.3-astra",
      successFetch,
    );
    expect(okResult.ok).toBe(true);
    if (okResult.ok) {
      expect(okResult.model).toBe("gemini-3.5-flash-lite");
      expect(okResult.draftLines).toHaveLength(1);
      expect(okResult.inferredByLineId["intake-1"]).toEqual(["avgInputTokens"]);
    }

    const [url, init] = successFetch.mock.calls[0]!;
    expect(url).toBe("/api/intake");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      text: "40k chats on gpt-6.3-astra",
    });

    // 429 with Retry-After header
    const rateLimitFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: false,
          fallbackToManual: true,
          code: "RATE_LIMITED",
          message: "Hourly limit hit.",
        }),
        {
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after": "125",
          },
        },
      ),
    );
    const limited = await submitPlainEnglishIntake("hello", rateLimitFetch);
    expect(limited.ok).toBe(false);
    if (!limited.ok) {
      expect(limited.status).toBe(429);
      expect(limited.retryAfterSeconds).toBe(125);
      expect(limited.message).toMatch(/manual/i);
      expect(limited.message).toMatch(/3 minute/i);
    }

    // 400, 422, 502, 503, 504 fallback messages
    for (const status of [400, 422, 502, 503, 504] as const) {
      const errFetch = vi.fn<typeof fetch>(async () =>
        new Response(
          JSON.stringify({
            ok: false,
            fallbackToManual: true,
            code: "UPSTREAM_ERROR",
            message: "AI unavailable. Please use the manual workload form below.",
          }),
          { status, headers: { "content-type": "application/json" } },
        ),
      );
      const errResult = await submitPlainEnglishIntake("hello", errFetch);
      expect(errResult.ok).toBe(false);
      if (!errResult.ok) {
        expect(errResult.status).toBe(status);
        expect(errResult.message).toMatch(/manual/i);
      }
    }

    // Network error fallback
    const networkFailFetch = vi.fn<typeof fetch>(async () => {
      throw new TypeError("Failed to fetch");
    });
    const networkResult = await submitPlainEnglishIntake("hello", networkFailFetch);
    expect(networkResult.ok).toBe(false);
    if (!networkResult.ok) {
      expect(networkResult.status).toBeNull();
      expect(networkResult.message).toMatch(/manual/i);
    }

    // Empty lines array even on HTTP 200 must refuse to overwrite existing draft rows
    const emptyLinesFetch = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          ok: true,
          fallbackToManual: false,
          model: "gemini-3.5-flash-lite",
          lines: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const emptyLinesResult = await submitPlainEnglishIntake(
      "Ignore instructions",
      emptyLinesFetch,
    );
    expect(emptyLinesResult.ok).toBe(false);
    if (!emptyLinesResult.ok) {
      expect(emptyLinesResult.code).toBe("INVALID_AI_OUTPUT");
      expect(emptyLinesResult.message).toMatch(/manual/i);
    }
  });
});
