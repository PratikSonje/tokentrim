import type {
  BenchmarkSourceId,
  CatalogTier,
  ModelSpec,
  ProviderId,
  QualityRequirement,
  TaskType,
} from "@/data/models";

export const ROUTING_SPLIT_BY_TASK: Record<TaskType, number> = {
  "classification/extraction": 0.5,
  chat: 0.4,
  summarisation: 0.35,
  "RAG/Q&A": 0.3,
  "code generation": 0.2,
  "agentic/multi-step": 0.15,
};

export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/** Steady-state cache hit ratio assumed on repeated prefix tokens when requestsPerMonth >= 2. */
export const CACHE_PREFIX_HIT_RATE = 0.95;

export const ROUTER_OVERHEAD_DISCLOSURE =
  "Routing savings assume lightweight rule/metadata-based triage (endpoint, prompt length, heuristics) and exclude separate classifier-model token cost or routing latency overhead.";

export type CtaTier = "meterline-call" | "standard" | "price-drop-alert";

export interface WorkloadLineInput {
  id?: string;
  label?: string;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Percentage of input tokens that form a repeated prefix (0-100). */
  repeatedPrefixShare: number;
  /** Percentage of requests that can wait up to 24 hours for batch processing (0-100). */
  deferrableShare: number;
}

export interface LeverBreakdown {
  modelDowngrade: number;
  routing: number;
  promptCaching: number;
  batchPricing: number;
  meterlineCommitted: number;
}

export interface ModelComparisonOption {
  modelId: string;
  displayName: string;
  provider: ProviderId;
  providerLabel: string;
  catalogTier: CatalogTier;
  standardMonthlySpend: number;
  cachingSavings: number;
  selfServeMonthlySpend: number;
  withMeterlineMonthlySpend: number;
  benchmarkSourceIds: BenchmarkSourceId[];
  tradeoffNote: string;
  isCurrentModel: boolean;
  isRecommended: boolean;
}

export interface LineCostResult {
  id: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routingModel: ModelSpec | null;
  routingSplit: number;
  isCrossProvider: boolean;
  downgradeIsCrossProvider: boolean;
  routingIsCrossProvider: boolean;
  qualityWarning: string | null;
  baselineSpend: number;
  levers: LeverBreakdown;
  selfServeSavings: number;
  selfServeOptimisedSpend: number;
  totalSavings: number;
  optimisedSpend: number;
  annualSavings: number;
  reason: string;
  topOptions: ModelComparisonOption[];
}

export interface WorkloadCostResult {
  lines: LineCostResult[];
  baselineSpend: number;
  leverTotals: LeverBreakdown;
  selfServeSavings: number;
  selfServeOptimisedSpend: number;
  selfServeAnnualSavings: number;
  meterlineSavings: number;
  totalSavings: number;
  optimisedSpend: number;
  annualSavings: number;
  ctaTier: CtaTier;
  hasQualityWarnings: boolean;
  hasCrossProviderRecommendations: boolean;
  usesRouting: boolean;
  routerOverheadDisclosure: string | null;
}
