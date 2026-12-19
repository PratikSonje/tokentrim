import { describe, expect, it } from "vitest";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import {
  buildWaterfallSteps,
  formatUsd,
  getCtaShellCopy,
  hasQualifyingUpgradeAlternativesOnly,
  shouldShowCachingAssumption,
} from "./results-helpers";

describe("Results presentation & waterfall helpers", () => {
  it("builds a sequential 7-step waterfall without double-counting and handles $0 baseline safely", () => {
    const costResult = calculateWorkloadCost([
      {
        id: "l1",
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

    const steps = buildWaterfallSteps(costResult);
    expect(steps).toHaveLength(7);
    expect(steps[0]?.label).toBe("Baseline Monthly Spend");
    expect(steps[0]?.amount).toBeCloseTo(2800, 6);
    expect(steps[0]?.barWidthPct).toBe(100);

    // Final step equals optimisedSpend
    const finalStep = steps[6]!;
    expect(finalStep.label).toBe("Optimised Monthly Spend");
    expect(finalStep.amount).toBeCloseTo(costResult.optimisedSpend, 6);

    // Sequential invariant: each lever subtracts cleanly from the previous remaining balance
    expect(steps[1]!.remainingAfter).toBeCloseTo(
      costResult.baselineSpend - costResult.leverTotals.modelDowngrade,
      6,
    );
    expect(steps[4]!.remainingAfter).toBeCloseTo(
      costResult.selfServeOptimisedSpend,
      6,
    );
    expect(steps[5]!.remainingAfter).toBeCloseTo(
      costResult.optimisedSpend,
      6,
    );

    const zeroResult = calculateWorkloadCost([
      {
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 0,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);
    const zeroSteps = buildWaterfallSteps(zeroResult);
    expect(zeroSteps.every((s) => Number.isFinite(s.barWidthPct))).toBe(true);
    expect(zeroSteps.every((s) => Number.isFinite(s.barStartPct))).toBe(true);
  });

  it("flags qualifying upgrade alternatives when current model fails quality bar and none of topOptions isRecommended", () => {
    const frontierWarnResult = calculateWorkloadCost([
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

    expect(
      hasQualifyingUpgradeAlternativesOnly(frontierWarnResult.lines[0]!),
    ).toBe(true);

    const normalResult = calculateWorkloadCost([
      {
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 20_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0,
        deferrableShare: 0,
      },
    ]);

    expect(hasQualifyingUpgradeAlternativesOnly(normalResult.lines[0]!)).toBe(
      false,
    );
  });

  it("detects caching disclosure eligibility (including top-option caching like deepseek-flash) and formats CTA bands", () => {
    const deepseekTopOptResult = calculateWorkloadCost([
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

    expect(deepseekTopOptResult.leverTotals.promptCaching).toBe(0);
    expect(shouldShowCachingAssumption(deepseekTopOptResult, true)).toBe(true);
    expect(shouldShowCachingAssumption(deepseekTopOptResult, false)).toBe(true);

    expect(formatUsd(1234.56)).toBe("$1,234.56");
    expect(formatUsd(4.5)).toBe("$4.50");

    const highBand = getCtaShellCopy("meterline-call", 1500, 1200);
    expect(highBand.badge).toMatch(/1,000/);
    expect(highBand.title).toMatch(/Meterline/i);

    const midBand = getCtaShellCopy("standard", 250, 200);
    expect(midBand.title).toMatch(/save/i);

    const lowBand = getCtaShellCopy("price-drop-alert", 12, 8);
    expect(lowBand.title).toMatch(/price/i);
  });

  it("does not trigger caching disclosure on a batch-only workload when repeatedPrefixShare is 0", () => {
    const batchOnlyResult = calculateWorkloadCost([
      {
        modelId: "gpt-6.2-sol",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 0,
        deferrableShare: 50,
      },
    ]);

    expect(batchOnlyResult.leverTotals.promptCaching).toBe(0);
    expect(batchOnlyResult.leverTotals.batchPricing).toBeGreaterThan(0);
    expect(
      batchOnlyResult.lines[0]!.topOptions.some(
        (opt) => opt.selfServeMonthlySpend < opt.standardMonthlySpend - 1e-6,
      ),
    ).toBe(true);
    expect(
      batchOnlyResult.lines[0]!.topOptions.every(
        (opt) => opt.cachingSavings === 0,
      ),
    ).toBe(true);
    expect(shouldShowCachingAssumption(batchOnlyResult, false)).toBe(false);
  });
});
