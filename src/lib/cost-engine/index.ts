import {
  MODELS,
  getModelById,
  type ModelSpec,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import {
  CACHE_PREFIX_HIT_RATE,
  METERLINE_COMMITTED_DISCOUNT,
  ROUTER_OVERHEAD_DISCLOSURE,
  ROUTING_SPLIT_BY_TASK,
  type CtaTier,
  type LeverBreakdown,
  type LineCostResult,
  type ModelComparisonOption,
  type WorkloadCostResult,
  type WorkloadLineInput,
} from "./types";

export * from "./types";

const ESCALATION_LADDER: readonly QualityRequirement[] = [
  "cheapest that works",
  "good enough is fine",
  "must stay frontier",
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function nonNegative(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

function standardMonthlySpend(
  model: ModelSpec,
  totalInputTokens: number,
  totalOutputTokens: number,
): number {
  return (
    (totalInputTokens / 1_000_000) * model.inputPricePer1M +
    (totalOutputTokens / 1_000_000) * model.outputPricePer1M
  );
}

function pickCheapestCandidate(
  candidates: readonly ModelSpec[],
  totalInputTokens: number,
  totalOutputTokens: number,
  preferredProvider: ProviderId,
): ModelSpec | null {
  if (candidates.length === 0) return null;

  let best = candidates[0]!;
  let bestCost = standardMonthlySpend(best, totalInputTokens, totalOutputTokens);

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i]!;
    const cost = standardMonthlySpend(candidate, totalInputTokens, totalOutputTokens);
    const isCheaper = cost < bestCost - 1e-12;
    const isTieSameProvider =
      Math.abs(cost - bestCost) <= 1e-12 &&
      candidate.provider === preferredProvider &&
      best.provider !== preferredProvider;

    if (isCheaper || isTieSameProvider) {
      best = candidate;
      bestCost = cost;
    }
  }

  return best;
}

function resolveTierWithEscalation(
  requestedTier: QualityRequirement,
  taskType: TaskType,
): { effectiveTier: QualityRequirement; qualifyingModels: ModelSpec[] } {
  const startIndex = ESCALATION_LADDER.indexOf(requestedTier);
  for (let i = startIndex; i < ESCALATION_LADDER.length; i += 1) {
    const tier = ESCALATION_LADDER[i]!;
    const qualifying = MODELS.filter((m) => m.taskTiers[taskType] === tier);
    if (qualifying.length > 0) {
      return { effectiveTier: tier, qualifyingModels: qualifying };
    }
  }
  return { effectiveTier: requestedTier, qualifyingModels: [] };
}

function selectTargetWithProviderPreference(
  qualifyingModels: readonly ModelSpec[],
  preferredProvider: ProviderId,
  totalInputTokens: number,
  totalOutputTokens: number,
): { model: ModelSpec | null; isCrossProvider: boolean } {
  const sameProvider = qualifyingModels.filter(
    (m) => m.provider === preferredProvider,
  );
  if (sameProvider.length > 0) {
    return {
      model: pickCheapestCandidate(
        sameProvider,
        totalInputTokens,
        totalOutputTokens,
        preferredProvider,
      ),
      isCrossProvider: false,
    };
  }

  return {
    model: pickCheapestCandidate(
      qualifyingModels,
      totalInputTokens,
      totalOutputTokens,
      preferredProvider,
    ),
    isCrossProvider: qualifyingModels.length > 0,
  };
}

interface SegmentPricingResult {
  cachingSavings: number;
  batchSavings: number;
}

function computeSegmentCachingAndBatch(
  model: ModelSpec,
  requests: number,
  inputTokens: number,
  outputTokens: number,
  prefixFraction: number,
  deferrableFraction: number,
): SegmentPricingResult {
  const standardInputCost = (inputTokens / 1_000_000) * model.inputPricePer1M;
  const standardOutputCost = (outputTokens / 1_000_000) * model.outputPricePer1M;

  const standardPrefixCost = standardInputCost * prefixFraction;
  const uncachedInputCost = standardInputCost * (1 - prefixFraction);

  let cachingSavings = 0;
  let postCachePrefixCost = standardPrefixCost;

  const canCache =
    model.supportsCaching &&
    model.cacheReadPricePer1M !== null &&
    prefixFraction > 0 &&
    requests >= 2;

  if (canCache) {
    const prefixTokens = inputTokens * prefixFraction;
    const effectivePer1M =
      CACHE_PREFIX_HIT_RATE * model.cacheReadPricePer1M! +
      (1 - CACHE_PREFIX_HIT_RATE) *
        model.inputPricePer1M *
        model.cacheWriteMultiplier;
    const cachedCost = (prefixTokens / 1_000_000) * effectivePer1M;
    cachingSavings = Math.max(0, standardPrefixCost - cachedCost);
    postCachePrefixCost = standardPrefixCost - cachingSavings;
  }

  let batchSavings = 0;
  if (model.supportsBatch && model.batchDiscount > 0 && deferrableFraction > 0) {
    const outputBatchSavings =
      standardOutputCost * deferrableFraction * model.batchDiscount;
    const uncachedInputBatchSavings =
      uncachedInputCost * deferrableFraction * model.batchDiscount;

    const prefixBatchSavings = model.batchStacksWithCache
      ? postCachePrefixCost * deferrableFraction * model.batchDiscount
      : Math.max(
          0,
          (postCachePrefixCost -
            standardPrefixCost * (1 - model.batchDiscount)) *
            deferrableFraction,
        );

    batchSavings =
      outputBatchSavings + uncachedInputBatchSavings + prefixBatchSavings;
  }

  return { cachingSavings, batchSavings };
}

function buildTopOptions(
  qualifyingModels: readonly ModelSpec[],
  currentModel: ModelSpec,
  recommendedModel: ModelSpec,
  includeRecommended: boolean,
  requestsPerMonth: number,
  totalInputTokens: number,
  totalOutputTokens: number,
  prefixFraction: number,
  deferrableFraction: number,
): ModelComparisonOption[] {
  const sorted = [...qualifyingModels].sort((a, b) => {
    const costA = standardMonthlySpend(a, totalInputTokens, totalOutputTokens);
    const costB = standardMonthlySpend(b, totalInputTokens, totalOutputTokens);
    if (Math.abs(costA - costB) > 1e-12) return costA - costB;
    if (a.provider === currentModel.provider && b.provider !== currentModel.provider) {
      return -1;
    }
    if (b.provider === currentModel.provider && a.provider !== currentModel.provider) {
      return 1;
    }
    return 0;
  });

  let topModels = sorted.slice(0, 3);
  if (
    includeRecommended &&
    !topModels.some((model) => model.id === recommendedModel.id)
  ) {
    topModels = [
      recommendedModel,
      ...sorted.filter((model) => model.id !== recommendedModel.id).slice(0, 2),
    ].sort(
      (a, b) =>
        standardMonthlySpend(a, totalInputTokens, totalOutputTokens) -
        standardMonthlySpend(b, totalInputTokens, totalOutputTokens),
    );
  }

  return topModels.map((model) => {
    const stdSpend = standardMonthlySpend(model, totalInputTokens, totalOutputTokens);
    const { cachingSavings, batchSavings } = computeSegmentCachingAndBatch(
      model,
      requestsPerMonth,
      totalInputTokens,
      totalOutputTokens,
      prefixFraction,
      deferrableFraction,
    );
    const selfServeMonthlySpend = Math.max(0, stdSpend - cachingSavings - batchSavings);
    const withMeterlineMonthlySpend =
      selfServeMonthlySpend * (1 - METERLINE_COMMITTED_DISCOUNT);

    return {
      modelId: model.id,
      displayName: model.displayName,
      provider: model.provider,
      providerLabel: model.providerLabel,
      catalogTier: model.catalogTier,
      standardMonthlySpend: stdSpend,
      cachingSavings,
      selfServeMonthlySpend,
      withMeterlineMonthlySpend,
      benchmarkSourceIds: model.benchmarkSourceIds,
      tradeoffNote: model.tradeoffNote,
      isCurrentModel: model.id === currentModel.id,
      isRecommended: model.id === recommendedModel.id,
    };
  });
}

function formatDiscountPhrase(
  cachingSavings: number,
  batchSavings: number,
): string | null {
  if (cachingSavings > 0 && batchSavings > 0) {
    return "prompt caching and batch";
  }
  if (cachingSavings > 0) {
    return "prompt caching";
  }
  if (batchSavings > 0) {
    return "batch pricing";
  }
  return null;
}

function buildLineReason(params: {
  taskType: TaskType;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routingModel: ModelSpec | null;
  routingSplit: number;
  isTaskQualified: boolean;
  qualityWarning: string | null;
  cachingSavings: number;
  batchSavings: number;
  downgradeIsCrossProvider: boolean;
  routingIsCrossProvider: boolean;
}): string {
  const {
    taskType,
    currentModel,
    recommendedModel,
    routingModel,
    routingSplit,
    isTaskQualified,
    qualityWarning,
    cachingSavings,
    batchSavings,
    downgradeIsCrossProvider,
    routingIsCrossProvider,
  } = params;

  if (qualityWarning) {
    if (!isTaskQualified) {
      return `${currentModel.displayName} is unqualified for ${taskType}, so no downgrade savings are claimed while retaining current-tier baseline pricing.`;
    }
    return `${currentModel.displayName} (${currentModel.catalogTier}) does not meet the "must stay frontier" quality requirement, so no downgrade savings are claimed.`;
  }

  const discountPhrase = formatDiscountPhrase(cachingSavings, batchSavings);

  if (recommendedModel.id === currentModel.id && !routingModel) {
    return discountPhrase
      ? `Keeping ${currentModel.displayName} as the lowest-cost qualifying option while capturing ${discountPhrase} discounts.`
      : `${currentModel.displayName} is already the lowest-cost qualifying choice for this workload.`;
  }

  const downgradeCrossNote = downgradeIsCrossProvider ? " (cross-provider)" : "";
  const routingCrossNote = routingIsCrossProvider
    ? " (cross-provider fallback)"
    : "";
  if (routingModel && routingSplit > 0) {
    const pct = Math.round(routingSplit * 100);
    const afterClause = discountPhrase ? ` before applying ${discountPhrase}` : "";
    if (recommendedModel.id === currentModel.id) {
      return `Keep ${currentModel.displayName} for primary traffic and route ${pct}% of routine requests to ${routingModel.displayName}${routingCrossNote}${afterClause}.`;
    }
    return `Move primary traffic to ${recommendedModel.displayName}${downgradeCrossNote} and route ${pct}% of routine requests to ${routingModel.displayName}${routingCrossNote}${afterClause}.`;
  }

  const discountClause = discountPhrase
    ? ` and capture ${discountPhrase} discounts`
    : "";
  return `Switch to ${recommendedModel.displayName}${downgradeCrossNote} to cut token rates${discountClause} while meeting your quality requirement.`;
}

function determineCtaTier(totalSavings: number): CtaTier {
  if (totalSavings > 1000) return "meterline-call";
  if (totalSavings < 50) return "price-drop-alert";
  return "standard";
}

export function calculateLineCost(
  input: WorkloadLineInput,
  index = 0,
): LineCostResult {
  const currentModel = getModelById(input.modelId);
  if (!currentModel) {
    throw new Error(`Unknown model ID: "${input.modelId}"`);
  }

  const requestsPerMonth = nonNegative(input.requestsPerMonth);
  const avgInputTokens = nonNegative(input.avgInputTokens);
  const avgOutputTokens = nonNegative(input.avgOutputTokens);
  const prefixFraction = clamp(input.repeatedPrefixShare, 0, 100) / 100;
  const deferrableFraction = clamp(input.deferrableShare, 0, 100) / 100;

  const totalInputTokens = requestsPerMonth * avgInputTokens;
  const totalOutputTokens = requestsPerMonth * avgOutputTokens;
  const baselineSpend = standardMonthlySpend(
    currentModel,
    totalInputTokens,
    totalOutputTokens,
  );

  const currentTaskTier = currentModel.taskTiers[input.taskType];
  const isTaskQualified = currentTaskTier !== undefined;
  const meetsRequestedQuality =
    isTaskQualified &&
    (input.qualityRequirement !== "must stay frontier" ||
      currentTaskTier === "must stay frontier");

  const qualityWarning = !isTaskQualified
    ? currentModel.disqualificationNotes?.[input.taskType] ??
      `${currentModel.displayName} is not qualified for ${input.taskType} tasks.`
    : !meetsRequestedQuality
      ? `${currentModel.displayName} (${currentModel.catalogTier}) does not meet the "must stay frontier" quality requirement.`
      : null;

  const { qualifyingModels } = resolveTierWithEscalation(
    input.qualityRequirement,
    input.taskType,
  );

  // Step 1: Model Downgrade (globally cheapest qualifying model in target tier; break exact ties on current provider)
  let recommendedModel = currentModel;
  let downgradeIsCrossProvider = false;

  if (meetsRequestedQuality) {
    const candidateModel = pickCheapestCandidate(
      qualifyingModels,
      totalInputTokens,
      totalOutputTokens,
      currentModel.provider,
    );
    if (candidateModel) {
      const candidateSpend = standardMonthlySpend(
        candidateModel,
        totalInputTokens,
        totalOutputTokens,
      );
      // Current-model cost guard: never upgrade cost
      if (candidateSpend < baselineSpend - 1e-12) {
        recommendedModel = candidateModel;
        downgradeIsCrossProvider =
          candidateModel.provider !== currentModel.provider;
      }
    }
  }

  const afterDowngradeSpend = standardMonthlySpend(
    recommendedModel,
    totalInputTokens,
    totalOutputTokens,
  );
  const downgradeSavings = Math.max(0, baselineSpend - afterDowngradeSpend);

  // Step 2: Routing
  let routingModel: ModelSpec | null = null;
  let routingSplit = 0;
  let routingIsCrossProvider = false;

  if (
    meetsRequestedQuality &&
    input.qualityRequirement === "good enough is fine" &&
    recommendedModel.catalogTier !== "smallest"
  ) {
    const smallestQualifying = MODELS.filter(
      (m) =>
        m.catalogTier === "smallest" &&
        m.taskTiers[input.taskType] !== undefined,
    );
    const routeSelection = selectTargetWithProviderPreference(
      smallestQualifying,
      recommendedModel.provider,
      totalInputTokens,
      totalOutputTokens,
    );
    if (routeSelection.model) {
      const routeFullSpend = standardMonthlySpend(
        routeSelection.model,
        totalInputTokens,
        totalOutputTokens,
      );
      if (routeFullSpend < afterDowngradeSpend - 1e-12) {
        routingModel = routeSelection.model;
        routingSplit = ROUTING_SPLIT_BY_TASK[input.taskType];
        routingIsCrossProvider = routeSelection.isCrossProvider;
      }
    }
  }

  const primaryShare = 1 - routingSplit;
  const routedShare = routingSplit;

  const afterRoutingSpend = routingModel
    ? primaryShare *
        standardMonthlySpend(recommendedModel, totalInputTokens, totalOutputTokens) +
      routedShare *
        standardMonthlySpend(routingModel, totalInputTokens, totalOutputTokens)
    : afterDowngradeSpend;
  const routingSavings = Math.max(0, afterDowngradeSpend - afterRoutingSpend);

  // Step 3 (Prompt Caching) & Step 4 (Batch Pricing) per active segment
  const primaryPricing = computeSegmentCachingAndBatch(
    recommendedModel,
    requestsPerMonth * primaryShare,
    totalInputTokens * primaryShare,
    totalOutputTokens * primaryShare,
    prefixFraction,
    deferrableFraction,
  );

  const routedPricing = routingModel
    ? computeSegmentCachingAndBatch(
        routingModel,
        requestsPerMonth * routedShare,
        totalInputTokens * routedShare,
        totalOutputTokens * routedShare,
        prefixFraction,
        deferrableFraction,
      )
    : { cachingSavings: 0, batchSavings: 0 };

  const cachingSavings =
    primaryPricing.cachingSavings + routedPricing.cachingSavings;
  const batchSavings = primaryPricing.batchSavings + routedPricing.batchSavings;

  const selfServeSavings =
    downgradeSavings + routingSavings + cachingSavings + batchSavings;
  const selfServeOptimisedSpend = Math.max(0, baselineSpend - selfServeSavings);

  // Step 5: Meterline Committed Capacity (20% off remaining list-price spend)
  const meterlineSavings =
    selfServeOptimisedSpend * METERLINE_COMMITTED_DISCOUNT;
  const totalSavings = selfServeSavings + meterlineSavings;
  const optimisedSpend = Math.max(0, baselineSpend - totalSavings);

  const levers: LeverBreakdown = {
    modelDowngrade: downgradeSavings,
    routing: routingSavings,
    promptCaching: cachingSavings,
    batchPricing: batchSavings,
    meterlineCommitted: meterlineSavings,
  };

  const isCrossProvider = downgradeIsCrossProvider || routingIsCrossProvider;

  return {
    id: input.id ?? `line-${index + 1}`,
    label: input.label?.trim() || `${currentModel.displayName} (${input.taskType})`,
    currentModel,
    recommendedModel,
    routingModel,
    routingSplit,
    isCrossProvider,
    downgradeIsCrossProvider,
    routingIsCrossProvider,
    qualityWarning,
    baselineSpend,
    levers,
    selfServeSavings,
    selfServeOptimisedSpend,
    totalSavings,
    optimisedSpend,
    annualSavings: totalSavings * 12,
    reason: buildLineReason({
      taskType: input.taskType,
      currentModel,
      recommendedModel,
      routingModel,
      routingSplit,
      isTaskQualified,
      qualityWarning,
      cachingSavings,
      batchSavings,
      downgradeIsCrossProvider,
      routingIsCrossProvider,
    }),
    topOptions: buildTopOptions(
      qualifyingModels,
      currentModel,
      recommendedModel,
      meetsRequestedQuality,
      requestsPerMonth,
      totalInputTokens,
      totalOutputTokens,
      prefixFraction,
      deferrableFraction,
    ),
  };
}

export function calculateWorkloadCost(
  lines: readonly WorkloadLineInput[],
): WorkloadCostResult {
  const lineResults = lines.map((line, index) => calculateLineCost(line, index));

  const leverTotals: LeverBreakdown = {
    modelDowngrade: 0,
    routing: 0,
    promptCaching: 0,
    batchPricing: 0,
    meterlineCommitted: 0,
  };

  let baselineSpend = 0;
  let selfServeSavings = 0;
  let selfServeOptimisedSpend = 0;
  let totalSavings = 0;
  let optimisedSpend = 0;

  for (const line of lineResults) {
    baselineSpend += line.baselineSpend;
    leverTotals.modelDowngrade += line.levers.modelDowngrade;
    leverTotals.routing += line.levers.routing;
    leverTotals.promptCaching += line.levers.promptCaching;
    leverTotals.batchPricing += line.levers.batchPricing;
    leverTotals.meterlineCommitted += line.levers.meterlineCommitted;
    selfServeSavings += line.selfServeSavings;
    selfServeOptimisedSpend += line.selfServeOptimisedSpend;
    totalSavings += line.totalSavings;
    optimisedSpend += line.optimisedSpend;
  }

  const usesRouting = lineResults.some((line) => line.routingSplit > 0);

  return {
    lines: lineResults,
    baselineSpend,
    leverTotals,
    selfServeSavings,
    selfServeOptimisedSpend,
    selfServeAnnualSavings: selfServeSavings * 12,
    meterlineSavings: leverTotals.meterlineCommitted,
    totalSavings,
    optimisedSpend,
    annualSavings: totalSavings * 12,
    ctaTier: determineCtaTier(totalSavings),
    hasQualityWarnings: lineResults.some((line) => line.qualityWarning !== null),
    hasCrossProviderRecommendations: lineResults.some(
      (line) => line.isCrossProvider,
    ),
    usesRouting,
    routerOverheadDisclosure: usesRouting ? ROUTER_OVERHEAD_DISCLOSURE : null,
  };
}
