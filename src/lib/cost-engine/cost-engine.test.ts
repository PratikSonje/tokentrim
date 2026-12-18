import { describe, expect, it } from "vitest";
import { calculateWorkloadCost } from "./index";

describe("Deterministic 5-lever cost engine", () => {
  it("applies the 5-lever sequential waterfall without double-counting and separates self-serve vs Meterline totals", () => {
    const result = calculateWorkloadCost([
      {
        id: "line-1",
        label: "Support chat",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 50,
        deferrableShare: 40,
      },
    ]);

    expect(result.baselineSpend).toBeCloseTo(2800, 6);
    expect(result.leverTotals.modelDowngrade).toBeCloseTo(2450, 6);
    expect(result.leverTotals.routing).toBeCloseTo(126, 6);
    expect(result.leverTotals.promptCaching).toBeCloseTo(28.385, 6);
    expect(result.leverTotals.batchPricing).toBeCloseTo(39.123, 6);
    expect(result.selfServeSavings).toBeCloseTo(2643.508, 6);
    expect(result.selfServeOptimisedSpend).toBeCloseTo(156.492, 6);
    expect(result.leverTotals.meterlineCommitted).toBeCloseTo(31.2984, 6);
    expect(result.totalSavings).toBeCloseTo(2674.8064, 6);
    expect(result.optimisedSpend).toBeCloseTo(125.1936, 6);

    const sumOfLevers =
      result.leverTotals.modelDowngrade +
      result.leverTotals.routing +
      result.leverTotals.promptCaching +
      result.leverTotals.batchPricing +
      result.leverTotals.meterlineCommitted;
    expect(result.baselineSpend - sumOfLevers).toBeCloseTo(result.optimisedSpend, 8);
    expect(result.ctaTier).toBe("meterline-call");
    expect(result.usesRouting).toBe(true);
    expect(result.routerOverheadDisclosure).toMatch(/rule\/metadata/i);
  });

  it("sets routing to $0 for must stay frontier and stacks Anthropic batch with prompt caching", () => {
    const result = calculateWorkloadCost([
      {
        id: "frontier-anthropic",
        modelId: "claude-fable-5-2",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "code generation",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 80,
        deferrableShare: 50,
      },
    ]);

    const line = result.lines[0]!;
    expect(line.recommendedModel.id).toBe("claude-opus-5-5");
    expect(line.routingModel).toBeNull();
    expect(line.routingSplit).toBe(0);
    expect(line.levers.routing).toBe(0);
    expect(result.usesRouting).toBe(false);
    expect(result.routerOverheadDisclosure).toBeNull();

    expect(result.baselineSpend).toBeCloseTo(2800, 6);
    expect(line.levers.modelDowngrade).toBeCloseTo(1400, 6);
    expect(line.levers.promptCaching).toBeCloseTo(284.8, 6);
    expect(line.levers.batchPricing).toBeCloseTo(278.8, 6);
    expect(result.selfServeOptimisedSpend).toBeCloseTo(836.4, 6);
    expect(line.levers.meterlineCommitted).toBeCloseTo(167.28, 6);
    expect(result.optimisedSpend).toBeCloseTo(669.12, 6);
  });

  it("enforces supportsBatch: false on DeepSeek and Together AI text models and respects batchStacksWithCache: false on Mistral", () => {
    const deepseek = calculateWorkloadCost([
      {
        modelId: "deepseek-v4-pro",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 50,
        deferrableShare: 100,
      },
    ]);
    expect(deepseek.baselineSpend).toBeCloseTo(330, 6);
    expect(deepseek.leverTotals.promptCaching).toBeCloseTo(60.61, 6);
    expect(deepseek.leverTotals.batchPricing).toBe(0);
    expect(deepseek.selfServeOptimisedSpend).toBeCloseTo(269.39, 6);
    expect(deepseek.optimisedSpend).toBeCloseTo(215.512, 6);

    const together = calculateWorkloadCost([
      {
        modelId: "zai-org/GLM-5.3-Flash",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "code generation",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 50,
        deferrableShare: 100,
      },
    ]);
    expect(together.lines[0]!.recommendedModel.id).toBe("zai-org/GLM-5.3-Flash");
    expect(together.leverTotals.batchPricing).toBe(0);
    expect(together.leverTotals.promptCaching).toBeGreaterThan(0);

    const mistral = calculateWorkloadCost([
      {
        modelId: "mistral-large-4-0",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 50,
        deferrableShare: 100,
      },
    ]);
    expect(mistral.baselineSpend).toBeCloseTo(175, 6);
    expect(mistral.leverTotals.promptCaching).toBeCloseTo(29.925, 6);
    // Uncached input ($35 * 0.5) + output ($105 * 0.5) = $70; cached prefix ($5.075) gets $0 batch because batchStacksWithCache is false
    expect(mistral.leverTotals.batchPricing).toBeCloseTo(70, 6);

    const deepseekRouted = calculateWorkloadCost([
      {
        modelId: "deepseek-flash",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "classification/extraction",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 100,
      },
    ]);
    const routedLine = deepseekRouted.lines[0]!;
    expect(routedLine.recommendedModel.id).toBe("deepseek-flash");
    expect(routedLine.routingModel?.id).toBe("ministral-3-3b-25-12");
    expect(routedLine.routingSplit).toBe(0.5);
    expect(routedLine.routingIsCrossProvider).toBe(true);
    expect(routedLine.isCrossProvider).toBe(true);
    expect(deepseekRouted.hasCrossProviderRecommendations).toBe(true);
  });

  it("never picks an unqualified model for code generation or agentic/multi-step under cheapest that works and escalates deterministically", () => {
    const codeResult = calculateWorkloadCost([
      {
        modelId: "mistral-large-4-0",
        requestsPerMonth: 50_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 1_000,
        taskType: "code generation",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    const codeLine = codeResult.lines[0]!;
    // ministral-3-3b-25-12 ($0.10/$0.10) is cheapest overall but disqualified for code generation,
    // so Mistral falls back cross-provider to a qualified smallest model (gpt-6-luna / claude-haiku-5-5).
    expect(codeLine.recommendedModel.id).not.toBe("ministral-3-3b-25-12");
    expect(codeLine.recommendedModel.id).not.toBe("Qwen/Qwen3.5-9B");
    expect(codeLine.recommendedModel.taskTiers["code generation"]).toBe(
      "cheapest that works",
    );
    expect(codeLine.downgradeIsCrossProvider).toBe(true);
    expect(codeLine.levers.routing).toBe(0);
    expect(
      codeLine.topOptions.every(
        (opt) =>
          opt.modelId !== "ministral-3-3b-25-12" &&
          opt.modelId !== "Qwen/Qwen3.5-9B",
      ),
    ).toBe(true);

    const agenticResult = calculateWorkloadCost([
      {
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 50_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 1_000,
        taskType: "agentic/multi-step",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    const agenticLine = agenticResult.lines[0]!;
    // Zero smallest models qualify for agentic/multi-step -> escalates smallest -> mid-tier.
    expect(agenticLine.recommendedModel.id).toBe("gpt-6.1-terra");
    expect(agenticLine.recommendedModel.catalogTier).toBe("mid-tier");
    expect(agenticLine.recommendedModel.taskTiers["agentic/multi-step"]).toBe(
      "good enough is fine",
    );
    expect(agenticLine.levers.routing).toBe(0);
    expect(
      agenticLine.topOptions.every(
        (opt) =>
          opt.catalogTier === "mid-tier" &&
          opt.modelId !== "ministral-3-14b-25-12" &&
          opt.modelId !== "meta-models/Muse-Glimmer-30B",
      ),
    ).toBe(true);
  });

  it("enforces current-model cost guard (already-smallest gets $0 routing) and surfaces quality warnings for unqualified current models", () => {
    const alreadySmallest = calculateWorkloadCost([
      {
        modelId: "gpt-6-luna",
        requestsPerMonth: 20_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    const smallestLine = alreadySmallest.lines[0]!;
    expect(smallestLine.recommendedModel.id).toBe("gpt-6-luna");
    expect(smallestLine.levers.modelDowngrade).toBe(0);
    expect(smallestLine.levers.routing).toBe(0);
    expect(smallestLine.routingSplit).toBe(0);
    expect(alreadySmallest.hasQualityWarnings).toBe(false);
    expect(alreadySmallest.ctaTier).toBe("price-drop-alert");
    expect(alreadySmallest.totalSavings).toBeLessThan(50);

    const unqualified = calculateWorkloadCost([
      {
        modelId: "ministral-3-3b-25-12",
        requestsPerMonth: 50_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "code generation",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    const warnLine = unqualified.lines[0]!;
    expect(warnLine.recommendedModel.id).toBe("ministral-3-3b-25-12");
    expect(warnLine.levers.modelDowngrade).toBe(0);
    expect(warnLine.levers.routing).toBe(0);
    expect(warnLine.qualityWarning).toMatch(/code generation/i);
    expect(unqualified.hasQualityWarnings).toBe(true);
    expect(warnLine.reason).toMatch(/unqualified/i);
  });

  it("aggregates multi-line workloads, applies per-task ROUTING_SPLIT_BY_TASK ratios, and returns top-3 benchmark-backed options", () => {
    const result = calculateWorkloadCost([
      {
        label: "Docs RAG",
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 40_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: "RAG/Q&A",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 40,
        deferrableShare: 0,
      },
      {
        label: "Nightly summary",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 20_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "summarisation",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 100,
      },
    ]);

    expect(result.lines).toHaveLength(2);
    expect(result.lines[0]!.routingSplit).toBe(0.3);
    expect(result.lines[1]!.routingSplit).toBe(0.35);

    for (const line of result.lines) {
      expect(line.topOptions).toHaveLength(3);
      expect(line.topOptions[0]!.standardMonthlySpend).toBeLessThanOrEqual(
        line.topOptions[1]!.standardMonthlySpend,
      );
      expect(line.topOptions[1]!.standardMonthlySpend).toBeLessThanOrEqual(
        line.topOptions[2]!.standardMonthlySpend,
      );
      for (const opt of line.topOptions) {
        expect(opt.benchmarkSourceIds.length).toBeGreaterThan(0);
        expect(opt.tradeoffNote.length).toBeGreaterThan(0);
      }
      expect(line.levers.modelDowngrade).toBeGreaterThanOrEqual(0);
      expect(line.levers.routing).toBeGreaterThanOrEqual(0);
      expect(line.levers.promptCaching).toBeGreaterThanOrEqual(0);
      expect(line.levers.batchPricing).toBeGreaterThanOrEqual(0);
      expect(line.levers.meterlineCommitted).toBeGreaterThanOrEqual(0);
    }

    const sumOfLevers =
      result.leverTotals.modelDowngrade +
      result.leverTotals.routing +
      result.leverTotals.promptCaching +
      result.leverTotals.batchPricing +
      result.leverTotals.meterlineCommitted;
    expect(result.baselineSpend - sumOfLevers).toBeCloseTo(result.optimisedSpend, 8);
    expect(result.totalSavings).toBeGreaterThanOrEqual(50);
    expect(result.totalSavings).toBeLessThanOrEqual(1000);
    expect(result.ctaTier).toBe("standard");
    expect(result.annualSavings).toBeCloseTo(result.totalSavings * 12, 8);
    expect(result.selfServeAnnualSavings).toBeCloseTo(result.selfServeSavings * 12, 8);
  });

  it("handles zero/single-request edge cases safely and throws on unknown model IDs", () => {
    const singleReq = calculateWorkloadCost([
      {
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 1,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 100,
        deferrableShare: 0,
      },
    ]);
    // A single monthly request only writes the cache and never reads from it
    expect(singleReq.leverTotals.promptCaching).toBe(0);
    expect(singleReq.optimisedSpend).toBeGreaterThanOrEqual(0);

    const zeroReq = calculateWorkloadCost([
      {
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 0,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 50,
        deferrableShare: 50,
      },
    ]);
    expect(zeroReq.baselineSpend).toBe(0);
    expect(zeroReq.totalSavings).toBe(0);
    expect(zeroReq.optimisedSpend).toBe(0);

    expect(() =>
      calculateWorkloadCost([
        {
          modelId: "non-existent-model",
          requestsPerMonth: 100,
          avgInputTokens: 100,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 0,
          deferrableShare: 0,
        },
      ]),
    ).toThrow(/Unknown model ID/i);
  });
});
