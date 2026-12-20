import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  BENCHMARK_SOURCES,
  PRICING_CHECKED_DATE,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type BenchmarkSourceId,
  type CatalogTier,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import {
  calculateWorkloadCost,
  type WorkloadCostResult,
  type WorkloadLineInput,
} from "@/lib/cost-engine";
import { getSql, type SqlExecutor } from "@/lib/db";
import { MAX_WORKLOAD_LINES, workloadLineSchema } from "@/lib/workload-schema";

const REPORT_ID_REGEX = /^[A-Za-z0-9_-]{16,64}$/;

const providerTuple = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as [ProviderId, ...ProviderId[]];

const catalogTierTuple = [
  "flagship",
  "mid-tier",
  "smallest",
] as [CatalogTier, ...CatalogTier[]];

const taskTypeTuple = TASK_TYPES as unknown as [TaskType, ...TaskType[]];
const qualityTuple = QUALITY_REQUIREMENTS as unknown as [
  QualityRequirement,
  ...QualityRequirement[],
];
const benchmarkSourceTuple = Object.keys(BENCHMARK_SOURCES) as [
  BenchmarkSourceId,
  ...BenchmarkSourceId[],
];

const storedWorkloadSchema = z
  .object({
    lines: z.array(workloadLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  })
  .strip();

const leverBreakdownSchema = z
  .object({
    modelDowngrade: z.number(),
    routing: z.number(),
    promptCaching: z.number(),
    batchPricing: z.number(),
    meterlineCommitted: z.number(),
  })
  .strip();

const modelSpecSchema = z
  .object({
    id: z.string(),
    provider: z.enum(providerTuple),
    providerLabel: z.string(),
    displayName: z.string(),
    catalogTier: z.enum(catalogTierTuple),
    inputPricePer1M: z.number(),
    outputPricePer1M: z.number(),
    supportsCaching: z.boolean(),
    cacheReadPricePer1M: z.number().nullable(),
    cacheWriteMultiplier: z.number(),
    supportsBatch: z.boolean(),
    batchDiscount: z.number(),
    batchStacksWithCache: z.boolean(),
    taskTiers: z.partialRecord(z.enum(taskTypeTuple), z.enum(qualityTuple)),
    benchmarkSourceIds: z.array(z.enum(benchmarkSourceTuple)),
    tradeoffNote: z.string(),
    disqualificationNotes: z
      .partialRecord(z.enum(taskTypeTuple), z.string())
      .optional(),
    sourceUrl: z.string(),
    checkedDate: z.string(),
  })
  .strip();

const modelComparisonOptionSchema = z
  .object({
    modelId: z.string(),
    displayName: z.string(),
    provider: z.enum(providerTuple),
    providerLabel: z.string(),
    catalogTier: z.enum(catalogTierTuple),
    standardMonthlySpend: z.number(),
    cachingSavings: z.number(),
    selfServeMonthlySpend: z.number(),
    withMeterlineMonthlySpend: z.number(),
    benchmarkSourceIds: z.array(z.enum(benchmarkSourceTuple)),
    tradeoffNote: z.string(),
    isCurrentModel: z.boolean(),
    isRecommended: z.boolean(),
  })
  .strip();

const lineCostResultSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    currentModel: modelSpecSchema,
    recommendedModel: modelSpecSchema,
    routingModel: modelSpecSchema.nullable(),
    routingSplit: z.number(),
    isCrossProvider: z.boolean(),
    downgradeIsCrossProvider: z.boolean(),
    routingIsCrossProvider: z.boolean(),
    qualityWarning: z.string().nullable(),
    baselineSpend: z.number(),
    levers: leverBreakdownSchema,
    selfServeSavings: z.number(),
    selfServeOptimisedSpend: z.number(),
    totalSavings: z.number(),
    optimisedSpend: z.number(),
    annualSavings: z.number(),
    reason: z.string(),
    topOptions: z.array(modelComparisonOptionSchema),
  })
  .strip();

const workloadCostResultSchema = z
  .object({
    lines: z.array(lineCostResultSchema).min(1).max(MAX_WORKLOAD_LINES),
    baselineSpend: z.number(),
    leverTotals: leverBreakdownSchema,
    selfServeSavings: z.number(),
    selfServeOptimisedSpend: z.number(),
    selfServeAnnualSavings: z.number(),
    meterlineSavings: z.number(),
    totalSavings: z.number(),
    optimisedSpend: z.number(),
    annualSavings: z.number(),
    ctaTier: z.enum(["meterline-call", "standard", "price-drop-alert"]),
    hasQualityWarnings: z.boolean(),
    hasCrossProviderRecommendations: z.boolean(),
    usesRouting: z.boolean(),
    routerOverheadDisclosure: z.string().nullable(),
  })
  .strip();

export interface CanonicalReportWorkload {
  lines: WorkloadLineInput[];
}

export interface ReportSnapshot {
  id: string;
  createdAt: string;
  pricingCheckedAt: string;
  workload: CanonicalReportWorkload;
  result: WorkloadCostResult;
}

export class ReportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReportValidationError";
  }
}

export function isValidReportId(id: string): boolean {
  return REPORT_ID_REGEX.test(id);
}

export function generateReportId(): string {
  return randomBytes(16).toString("base64url");
}

function parseJsonColumn(value: unknown): unknown {
  if (typeof value === "string") {
    return JSON.parse(value);
  }
  return value;
}

function normalizeIsoTimestamp(value: unknown): string {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  throw new Error("Invalid created_at timestamp in audit_reports.");
}

export interface CreateReportSnapshotInput {
  workload: unknown;
  sql?: SqlExecutor;
}

/**
 * Validates workload lines, recomputes all 5 cost-engine levers server-side
 * (ignoring any client-provided dollar totals), and persists an immutable
 * zero-PII snapshot in `audit_reports`.
 */
export async function createReportSnapshot({
  workload,
  sql,
}: CreateReportSnapshotInput): Promise<ReportSnapshot> {
  const parsedWorkload = storedWorkloadSchema.safeParse(workload);
  if (!parsedWorkload.success) {
    const firstIssue = parsedWorkload.error.issues[0];
    throw new ReportValidationError(
      firstIssue?.message ??
        "Workload must contain 1 to 20 valid lines with catalog model IDs.",
    );
  }

  const canonicalWorkload: CanonicalReportWorkload = {
    lines: parsedWorkload.data.lines,
  };
  const result = calculateWorkloadCost(canonicalWorkload.lines);
  const id = generateReportId();
  const pricingCheckedAt = PRICING_CHECKED_DATE;
  const executor = sql ?? getSql();

  const rows = await executor`
    INSERT INTO audit_reports (id, pricing_checked_at, workload_json, result_json)
    VALUES (
      ${id},
      ${pricingCheckedAt},
      ${JSON.stringify(canonicalWorkload)}::jsonb,
      ${JSON.stringify(result)}::jsonb
    )
    RETURNING id, created_at, pricing_checked_at
  `;

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("Failed to persist audit report snapshot.");
  }

  const row = rows[0]!;
  return {
    id: String(row.id),
    createdAt: normalizeIsoTimestamp(row.created_at),
    pricingCheckedAt: String(row.pricing_checked_at ?? pricingCheckedAt),
    workload: canonicalWorkload,
    result,
  };
}

/**
 * Fetches a zero-PII audit report snapshot strictly from `audit_reports`
 * (never joins `leads`). Rejects malformed IDs before touching Postgres.
 */
export async function getReportSnapshot(
  id: string,
  sql?: SqlExecutor,
): Promise<ReportSnapshot | null> {
  if (!isValidReportId(id)) {
    return null;
  }

  const executor = sql ?? getSql();
  const rows = await executor`
    SELECT id, created_at, pricing_checked_at, workload_json, result_json
    FROM audit_reports
    WHERE id = ${id}
    LIMIT 1
  `;

  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }

  const row = rows[0]!;
  try {
    const parsedWorkload = storedWorkloadSchema.safeParse(
      parseJsonColumn(row.workload_json),
    );
    const parsedResult = workloadCostResultSchema.safeParse(
      parseJsonColumn(row.result_json),
    );

    if (!parsedWorkload.success || !parsedResult.success) {
      return null;
    }

    const rowId = String(row.id ?? "");
    const pricingCheckedAt = String(row.pricing_checked_at ?? "");
    if (!isValidReportId(rowId) || pricingCheckedAt.length === 0) {
      return null;
    }

    return {
      id: rowId,
      createdAt: normalizeIsoTimestamp(row.created_at),
      pricingCheckedAt,
      workload: { lines: parsedWorkload.data.lines },
      result: parsedResult.data,
    };
  } catch {
    return null;
  }
}
