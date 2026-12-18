import { z } from "zod";
import {
  MODELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import type { WorkloadLineInput } from "@/lib/cost-engine";

export const WORKLOAD_DRAFT_SCHEMA_VERSION = 1 as const;
export const MAX_WORKLOAD_LINES = 20;
export const WORKLOAD_STORAGE_KEY = "tokentrim.workload.draft.v1";

const DRAFT_NUMERIC_STRING_MAX_LENGTH = 200;

const taskTypeTuple = TASK_TYPES as unknown as [TaskType, ...TaskType[]];
const qualityTuple = QUALITY_REQUIREMENTS as unknown as [
  QualityRequirement,
  ...QualityRequirement[],
];

function parseStrictNumberInput(value: unknown): unknown {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return undefined;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : value;
  }
  return value;
}

export const workloadLineSchema = z.strictObject({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().max(80).optional().default(""),
  modelId: z
    .string()
    .trim()
    .refine((id) => getModelById(id) !== undefined, {
      message: "Select a verified model from the catalog.",
    }),
  requestsPerMonth: z.preprocess(
    parseStrictNumberInput,
    z
      .number({ error: "Enter monthly requests as a number." })
      .int("Monthly requests must be a whole number.")
      .min(1, "Monthly requests must be at least 1.")
      .max(1_000_000_000, "Monthly requests cannot exceed 1,000,000,000."),
  ),
  avgInputTokens: z.preprocess(
    parseStrictNumberInput,
    z
      .number({ error: "Enter average input tokens as a number." })
      .int("Average input tokens must be a whole number.")
      .min(1, "Average input tokens must be at least 1.")
      .max(2_000_000, "Average input tokens cannot exceed 2,000,000."),
  ),
  avgOutputTokens: z.preprocess(
    parseStrictNumberInput,
    z
      .number({ error: "Enter average output tokens as a number." })
      .int("Average output tokens must be a whole number.")
      .min(1, "Average output tokens must be at least 1.")
      .max(1_000_000, "Average output tokens cannot exceed 1,000,000."),
  ),
  taskType: z.enum(taskTypeTuple, {
    error: "Select one of the 6 canonical task types.",
  }),
  qualityRequirement: z.enum(qualityTuple, {
    error: "Select a quality requirement.",
  }),
  repeatedPrefixShare: z.preprocess(
    parseStrictNumberInput,
    z
      .number({ error: "Enter repeated prefix share (0–100%)." })
      .min(0, "Repeated prefix share must be between 0% and 100%.")
      .max(100, "Repeated prefix share must be between 0% and 100%."),
  ),
  deferrableShare: z.preprocess(
    parseStrictNumberInput,
    z
      .number({ error: "Enter 24h-deferrable share (0–100%)." })
      .min(0, "Deferrable share must be between 0% and 100%.")
      .max(100, "Deferrable share must be between 0% and 100%."),
  ),
});

/**
 * Permissive draft representation stored in localStorage so partial edits
 * (e.g. clearing a numeric field while typing) still persist safely across reloads
 * with zero lead PII.
 */
export interface DraftWorkloadLine {
  id: string;
  label: string;
  modelId: string;
  requestsPerMonth: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  repeatedPrefixShare: string;
  deferrableShare: string;
}

export interface WorkloadDraftPayload {
  schemaVersion: typeof WORKLOAD_DRAFT_SCHEMA_VERSION;
  lines: DraftWorkloadLine[];
}

const draftLineSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    label: z.string().max(80).default(""),
    modelId: z
      .string()
      .refine((id) => getModelById(id) !== undefined, {
        message: "Unknown model",
      }),
    requestsPerMonth: z.string().max(DRAFT_NUMERIC_STRING_MAX_LENGTH),
    avgInputTokens: z.string().max(DRAFT_NUMERIC_STRING_MAX_LENGTH),
    avgOutputTokens: z.string().max(DRAFT_NUMERIC_STRING_MAX_LENGTH),
    taskType: z.enum(taskTypeTuple),
    qualityRequirement: z.enum(qualityTuple),
    repeatedPrefixShare: z.string().max(DRAFT_NUMERIC_STRING_MAX_LENGTH),
    deferrableShare: z.string().max(DRAFT_NUMERIC_STRING_MAX_LENGTH),
  })
  .strip();

export const workloadDraftSchema = z
  .object({
    schemaVersion: z.literal(WORKLOAD_DRAFT_SCHEMA_VERSION),
    lines: z.array(draftLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  })
  .strip();

export function createBlankDraftLine(): DraftWorkloadLine {
  const defaultModelId = MODELS[0]?.id ?? "gpt-6.3-astra";
  return {
    id: `line-${crypto.randomUUID()}`,
    label: "",
    modelId: defaultModelId,
    requestsPerMonth: "40000",
    avgInputTokens: "1200",
    avgOutputTokens: "350",
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: "50",
    deferrableShare: "0",
  };
}

function coerceDraftNumericString(value: unknown): string {
  if (typeof value === "string") {
    return value.slice(0, DRAFT_NUMERIC_STRING_MAX_LENGTH);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value).slice(0, DRAFT_NUMERIC_STRING_MAX_LENGTH);
  }
  return "";
}

function sanitizeDraftLine(rawLine: unknown): DraftWorkloadLine | null {
  const parsed = draftLineSchema.safeParse(rawLine);
  if (parsed.success) {
    return parsed.data;
  }
  if (!rawLine || typeof rawLine !== "object" || Array.isArray(rawLine)) {
    return null;
  }

  const record = rawLine as Record<string, unknown>;
  const fallbackModelId = MODELS[0]?.id ?? "gpt-6.3-astra";
  const candidate: DraftWorkloadLine = {
    id:
      typeof record.id === "string" && record.id.trim().length > 0
        ? record.id.trim().slice(0, 64)
        : `line-${crypto.randomUUID()}`,
    label: typeof record.label === "string" ? record.label.slice(0, 80) : "",
    modelId:
      typeof record.modelId === "string" && getModelById(record.modelId)
        ? record.modelId
        : fallbackModelId,
    requestsPerMonth: coerceDraftNumericString(record.requestsPerMonth),
    avgInputTokens: coerceDraftNumericString(record.avgInputTokens),
    avgOutputTokens: coerceDraftNumericString(record.avgOutputTokens),
    taskType: TASK_TYPES.includes(record.taskType as TaskType)
      ? (record.taskType as TaskType)
      : "chat",
    qualityRequirement: QUALITY_REQUIREMENTS.includes(
      record.qualityRequirement as QualityRequirement,
    )
      ? (record.qualityRequirement as QualityRequirement)
      : "good enough is fine",
    repeatedPrefixShare: coerceDraftNumericString(record.repeatedPrefixShare),
    deferrableShare: coerceDraftNumericString(record.deferrableShare),
  };

  const repaired = draftLineSchema.safeParse(candidate);
  return repaired.success ? repaired.data : null;
}

export function sanitizeWorkloadDraft(
  raw: unknown,
  options?: { requireSchemaVersion?: boolean },
): WorkloadDraftPayload {
  const parsed = workloadDraftSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return INITIAL_DEFAULT_DRAFT;
  }

  const record = raw as Record<string, unknown>;
  if (
    options?.requireSchemaVersion &&
    record.schemaVersion !== WORKLOAD_DRAFT_SCHEMA_VERSION
  ) {
    return INITIAL_DEFAULT_DRAFT;
  }

  if (!Array.isArray(record.lines)) {
    return INITIAL_DEFAULT_DRAFT;
  }

  const sanitizedLines: DraftWorkloadLine[] = [];
  for (const entry of record.lines.slice(0, MAX_WORKLOAD_LINES)) {
    const cleanLine = sanitizeDraftLine(entry);
    if (cleanLine) {
      sanitizedLines.push(cleanLine);
    }
  }

  if (sanitizedLines.length === 0) {
    return INITIAL_DEFAULT_DRAFT;
  }

  return {
    schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
    lines: sanitizedLines,
  };
}

export const INITIAL_DEFAULT_DRAFT: WorkloadDraftPayload = {
  schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
  lines: [
    {
      id: "line-default-1",
      label: "Primary LLM workload",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: "40000",
      avgInputTokens: "1200",
      avgOutputTokens: "350",
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: "50",
      deferrableShare: "0",
    },
  ],
};

export const EXAMPLE_WORKLOAD_DRAFT: WorkloadDraftPayload = {
  schemaVersion: WORKLOAD_DRAFT_SCHEMA_VERSION,
  lines: [
    {
      id: "example-support-bot",
      label: "Customer support assistant",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: "40000",
      avgInputTokens: "1800",
      avgOutputTokens: "350",
      taskType: "chat",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: "65",
      deferrableShare: "0",
    },
    {
      id: "example-ticket-tagger",
      label: "Nightly ticket classifier",
      modelId: "claude-opus-5-5",
      requestsPerMonth: "200000",
      avgInputTokens: "600",
      avgOutputTokens: "80",
      taskType: "classification/extraction",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: "40",
      deferrableShare: "100",
    },
    {
      id: "example-code-agent",
      label: "Autonomous PR fixer",
      modelId: "claude-fable-5-2",
      requestsPerMonth: "12000",
      avgInputTokens: "3200",
      avgOutputTokens: "900",
      taskType: "agentic/multi-step",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: "50",
      deferrableShare: "20",
    },
  ],
};

export type LineFieldErrors = Partial<Record<keyof WorkloadLineInput, string>>;

export interface WorkloadValidationResult {
  valid: boolean;
  lines: WorkloadLineInput[];
  lineErrors: Record<string, LineFieldErrors>;
  formError: string | null;
}

export function validateDraftWorkload(
  draftLines: readonly DraftWorkloadLine[],
): WorkloadValidationResult {
  if (draftLines.length === 0) {
    return {
      valid: false,
      lines: [],
      lineErrors: {},
      formError: "Add at least 1 workload line before calculating.",
    };
  }
  if (draftLines.length > MAX_WORKLOAD_LINES) {
    return {
      valid: false,
      lines: [],
      lineErrors: {},
      formError: `Workloads cannot exceed ${MAX_WORKLOAD_LINES} lines.`,
    };
  }

  const parsedLines: WorkloadLineInput[] = [];
  const lineErrors: Record<string, LineFieldErrors> = {};
  let hasErrors = false;

  for (const draft of draftLines) {
    const result = workloadLineSchema.safeParse(draft);
    if (result.success) {
      parsedLines.push(result.data);
    } else {
      hasErrors = true;
      const errs: LineFieldErrors = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof LineFieldErrors | undefined;
        if (field && !errs[field]) {
          errs[field] = issue.message;
        }
      }
      lineErrors[draft.id] = errs;
    }
  }

  return {
    valid: !hasErrors,
    lines: parsedLines,
    lineErrors,
    formError: hasErrors
      ? "Please fix the highlighted fields before calculating."
      : null,
  };
}
