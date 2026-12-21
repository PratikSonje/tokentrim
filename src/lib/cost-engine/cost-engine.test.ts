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
    expect(result.lines[0]!.recommendedModel.id).toBe("ministral-3-14b-25-12");
    expect(result.lines[0]!.downgradeIsCrossProvider).toBe(true);
    expect(result.lines[0]!.routingModel?.id).toBe("ministral-3-3b-25-12");
    expect(result.lines[0]!.routingIsCrossProvider).toBe(false);
    expect(result.lines[0]!.topOptions[0]?.isRecommended).toBe(true);
    expect(result.lines[0]!.topOptions[0]?.modelId).toBe("ministral-3-14b-25-12");
    expect(result.leverTotals.modelDowngrade).toBeCloseTo(2770, 6);
    expect(result.leverTotals.routing).toBeCloseTo(6, 6);
    expect(result.leverTotals.promptCaching).toBe(0);
    expect(result.leverTotals.batchPricing).toBeCloseTo(4.8, 6);
    expect(result.selfServeSavings).toBeCloseTo(2780.8, 6);
    expect(result.selfServeOptimisedSpend).toBeCloseTo(19.2, 6);
    expect(result.leverTotals.meterlineCommitted).toBeCloseTo(3.84, 6);
    expect(result.totalSavings).toBeCloseTo(2784.64, 6);
    expect(result.optimisedSpend).toBeCloseTo(15.36, 6);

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
    expect(result.lines[0]!.reason).toMatch(/Ministral 3 \(14B\) \(cross-provider\)/);
    expect(result.lines[0]!.reason).not.toMatch(/Ministral 3 \(3B\) \(cross-provider/);
  });

  it("sets routing to $0 for must stay frontier (global downgrade) and stacks Anthropic batch with prompt caching", () => {
    const frontierResult = calculateWorkloadCost([
      {
        id: "frontier-global",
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

    const frontierLine = frontierResult.lines[0]!;
    expect(frontierLine.recommendedModel.id).toBe("mistral-large-4-0");
    expect(frontierLine.downgradeIsCrossProvider).toBe(true);
    expect(frontierLine.topOptions[0]?.modelId).toBe("mistral-large-4-0");
    expect(frontierLine.topOptions[0]?.isRecommended).toBe(true);
    expect(frontierLine.routingModel).toBeNull();
    expect(frontierLine.routingSplit).toBe(0);
    expect(frontierLine.levers.routing).toBe(0);
    expect(frontierResult.usesRouting).toBe(false);
    expect(frontierResult.routerOverheadDisclosure).toBeNull();

    const anthropicResult = calculateWorkloadCost([
      {
        id: "anthropic-stacking",
        modelId: "claude-haiku-5-5",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "code generation",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 80,
        deferrableShare: 50,
      },
    ]);

    const line = anthropicResult.lines[0]!;
    expect(line.recommendedModel.id).toBe("claude-haiku-5-5");
    expect(line.topOptions.some((opt) => opt.modelId === "claude-haiku-5-5" && opt.isRecommended)).toBe(true);
    expect(line.levers.routing).toBe(0);
    expect(anthropicResult.baselineSpend).toBeCloseTo(35, 6);
    expect(line.levers.promptCaching).toBeCloseTo(6.74, 6);
    expect(line.levers.batchPricing).toBeCloseTo(7.065, 6);
    expect(anthropicResult.selfServeOptimisedSpend).toBeCloseTo(21.195, 6);
    expect(line.levers.meterlineCommitted).toBeCloseTo(4.239, 6);
    expect(anthropicResult.optimisedSpend).toBeCloseTo(16.956, 6);
    expect(line.reason).toMatch(/prompt caching and batch/i);
  });

  it("enforces supportsBatch: false on DeepSeek and Together AI text models and respects batchStacksWithCache: false on Mistral", () => {
    const deepseekAgentic = calculateWorkloadCost([
      {
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "agentic/multi-step",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 50,
        deferrableShare: 100,
      },
    ]);
    const deepseekOpt = deepseekAgentic.lines[0]!.topOptions.find(
      (opt) => opt.modelId === "deepseek-flash",
    );
    expect(deepseekOpt).toBeDefined();
    // deepseek-flash ($30 in + $60 out = $90 std): caching saves $13.965 -> $76.035; supportsBatch: false -> $0 batch discount
    expect(deepseekOpt!.standardMonthlySpend).toBeCloseTo(90, 6);
    expect(deepseekOpt!.selfServeMonthlySpend).toBeCloseTo(76.035, 6);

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
    const togetherOpt = together.lines[0]!.topOptions.find(
      (opt) => opt.modelId === "zai-org/GLM-5.3-Flash",
    );
    expect(togetherOpt).toBeDefined();
    // zai-org/GLM-5.3-Flash ($15 in + $25 out = $40 std): caching saves $5.70 -> $34.30; supportsBatch: false -> $0 batch discount
    expect(togetherOpt!.standardMonthlySpend).toBeCloseTo(40, 6);
    expect(togetherOpt!.selfServeMonthlySpend).toBeCloseTo(34.3, 6);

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

    const crossProviderRouted = calculateWorkloadCost([
      {
        modelId: "mistral-small-4-0-26-03",
        requestsPerMonth: 100_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "code generation",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);
    const routedLine = crossProviderRouted.lines[0]!;
    // ministral-3-3b-25-12 is disqualified for code generation -> routing falls back cross-provider to gpt-6-luna
    expect(routedLine.recommendedModel.id).toBe("mistral-small-4-0-26-03");
    expect(routedLine.routingModel?.id).toBe("gpt-6-luna");
    expect(routedLine.routingSplit).toBe(0.2);
    expect(routedLine.routingIsCrossProvider).toBe(true);
    expect(routedLine.isCrossProvider).toBe(true);
    expect(crossProviderRouted.hasCrossProviderRecommendations).toBe(true);
    expect(routedLine.reason).toMatch(/^Keep Mistral Small 4/i);
    expect(routedLine.reason).not.toMatch(/Move primary traffic/i);

    const noCachingMistral = calculateWorkloadCost([
      {
        modelId: "mistral-small-4-0-26-03",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "agentic/multi-step",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 80,
        deferrableShare: 50,
      },
    ]);
    const noCacheLine = noCachingMistral.lines[0]!;
    expect(noCacheLine.recommendedModel.id).toBe("mistral-small-4-0-26-03");
    expect(noCacheLine.levers.promptCaching).toBe(0);
    expect(noCacheLine.levers.batchPricing).toBeGreaterThan(0);
    expect(noCacheLine.reason).toMatch(/batch pricing/i);
    expect(noCacheLine.reason).not.toMatch(/prompt caching/i);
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
    // Zero smallest models qualify for agentic/multi-step -> escalates smallest -> mid-tier (globally cheapest: mistral-small-4-0-26-03).
    expect(agenticLine.recommendedModel.id).toBe("mistral-small-4-0-26-03");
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
        avgInputTokens: 2_000,
        avgOutputTokens: 100,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    const smallestLine = alreadySmallest.lines[0]!;
    expect(smallestLine.recommendedModel.id).toBe("gpt-6-luna");
    expect(
      smallestLine.topOptions.some(
        (opt) => opt.modelId === "gpt-6-luna" && opt.isRecommended,
      ),
    ).toBe(true);
    expect(smallestLine.levers.modelDowngrade).toBe(0);
    expect(smallestLine.levers.routing).toBe(0);
    expect(smallestLine.routingSplit).toBe(0);
    expect(alreadySmallest.hasQualityWarnings).toBe(false);
    expect(alreadySmallest.ctaTier).toBe("price-drop-alert");
    expect(alreadySmallest.totalSavings).toBeLessThan(50);

    const smallestOnFrontier = calculateWorkloadCost([
      {
        modelId: "gpt-6-luna",
        requestsPerMonth: 20_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);
    const frontierWarnLine = smallestOnFrontier.lines[0]!;
    expect(frontierWarnLine.recommendedModel.id).toBe("gpt-6-luna");
    expect(frontierWarnLine.levers.modelDowngrade).toBe(0);
    expect(frontierWarnLine.qualityWarning).toMatch(/must stay frontier/i);
    expect(smallestOnFrontier.hasQualityWarnings).toBe(true);
    expect(frontierWarnLine.reason).toMatch(/must stay frontier/i);
    expect(frontierWarnLine.reason).not.toMatch(/lowest-cost qualifying choice/i);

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
      expect(line.topOptions.some((opt) => opt.isRecommended)).toBe(true);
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
