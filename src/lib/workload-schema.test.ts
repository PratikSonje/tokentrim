import { describe, expect, it } from "vitest";
import {
  EXAMPLE_WORKLOAD_DRAFT,
  MAX_WORKLOAD_LINES,
  WORKLOAD_DRAFT_SCHEMA_VERSION,
  createBlankDraftLine,
  validateDraftWorkload,
  workloadDraftSchema,
  workloadLineSchema,
} from "./workload-schema";

describe("Workload form Zod schema & draft sanitizer", () => {
  it("validates the example multi-line workload cleanly", () => {
    const result = validateDraftWorkload(EXAMPLE_WORKLOAD_DRAFT.lines);
    expect(result.valid).toBe(true);
    expect(result.formError).toBeNull();
    expect(result.lines).toHaveLength(3);
  });

  it("reports inline field errors for invalid counts, percentages, and unknown model IDs", () => {
    const badLine = {
      ...createBlankDraftLine(),
      id: "bad-1",
      modelId: "not-a-real-model",
      requestsPerMonth: "0",
      avgInputTokens: "",
      repeatedPrefixShare: "150",
      deferrableShare: "-5",
    };

    const result = validateDraftWorkload([badLine]);
    expect(result.valid).toBe(false);
    expect(result.formError).not.toBeNull();
    expect(result.lineErrors["bad-1"]?.modelId).toMatch(/verified model/i);
    expect(result.lineErrors["bad-1"]?.requestsPerMonth).toMatch(/at least 1/i);
    expect(result.lineErrors["bad-1"]?.avgInputTokens).toBeDefined();
    expect(result.lineErrors["bad-1"]?.repeatedPrefixShare).toMatch(/0% and 100%/i);
    expect(result.lineErrors["bad-1"]?.deferrableShare).toMatch(/0% and 100%/i);
  });

  it("enforces the 20-line cap and strips any accidental PII from localStorage drafts", () => {
    const twentyOneLines = Array.from({ length: MAX_WORKLOAD_LINES + 1 }, () =>
      createBlankDraftLine(),
    );
    const overLimit = validateDraftWorkload(twentyOneLines);
    expect(overLimit.valid).toBe(false);
    expect(overLimit.formError).toMatch(/20/);

    const dirtyDraft = {
      schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
      email: "founder@example.com",
      companyName: "Secret Corp",
      lines: [
        {
          ...EXAMPLE_WORKLOAD_DRAFT.lines[0]!,
          email: "nested@example.com",
        },
      ],
    };

    const parsed = workloadDraftSchema.safeParse(dirtyDraft);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const serialized = JSON.stringify(parsed.data);
      expect(serialized).not.toContain("founder@example.com");
      expect(serialized).not.toContain("Secret Corp");
      expect(serialized).not.toContain("nested@example.com");
    }
  });

  it("rejects unknown keys on workloadLineSchema and refuses to coerce empty/null/boolean/array shares to 0", () => {
    const validLine = { ...EXAMPLE_WORKLOAD_DRAFT.lines[0]! };

    const extraKey = workloadLineSchema.safeParse({
      ...validLine,
      unexpectedField: "should-fail",
    });
    expect(extraKey.success).toBe(false);

    for (const invalidShare of ["", "   ", null, false, []]) {
      const prefixResult = workloadLineSchema.safeParse({
        ...validLine,
        repeatedPrefixShare: invalidShare,
      });
      expect(prefixResult.success).toBe(false);

      const deferrableResult = workloadLineSchema.safeParse({
        ...validLine,
        deferrableShare: invalidShare,
      });
      expect(deferrableResult.success).toBe(false);
    }

    const firstId = createBlankDraftLine().id;
    const secondId = createBlankDraftLine().id;
    expect(firstId).not.toBe(secondId);
  });
});
