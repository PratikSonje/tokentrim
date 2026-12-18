import { z } from "zod";
import {
  MODELS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  getModelById,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/data/models";
import type { WorkloadLineInput } from "@/lib/cost-engine";

export const WORKLOAD_DRAFT_SCHEMA_VERSION = 1 as const;
export const MAX_WORKLOAD_LINES = 20;
export const WORKLOAD_STORAGE_KEY = "tokentrim.workload.draft.v1";

export const PROVIDER_OPTIONS: ReadonlyArray<{
  id: ProviderId;
  label: string;
}> = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "together", label: "Together AI" },
];

const taskTypeTuple = TASK_TYPES as unknown as [TaskType, ...TaskType[]];
const qualityTuple = QUALITY_REQUIREMENTS as unknown as [
  QualityRequirement,
  ...QualityRequirement[],
];

export const workloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().max(80).optional().default(""),
  modelId: z
    .string()
    .trim()
    .refine((id) => getModelById(id) !== undefined, {
      message: "Select a verified model from the catalog.",
    }),
  requestsPerMonth: z.coerce
    .number({ error: "Enter monthly requests as a number." })
    .int("Monthly requests must be a whole number.")
    .min(1, "Monthly requests must be at least 1.")
    .max(1_000_000_000, "Monthly requests cannot exceed 1,000,000,000."),
  avgInputTokens: z.coerce
    .number({ error: "Enter average input tokens as a number." })
    .int("Average input tokens must be a whole number.")
    .min(1, "Average input tokens must be at least 1.")
    .max(2_000_000, "Average input tokens cannot exceed 2,000,000."),
  avgOutputTokens: z.coerce
    .number({ error: "Enter average output tokens as a number." })
    .int("Average output tokens must be a whole number.")
    .min(1, "Average output tokens must be at least 1.")
    .max(1_000_000, "Average output tokens cannot exceed 1,000,000."),
  taskType: z.enum(taskTypeTuple, {
    error: "Select one of the 6 canonical task types.",
  }),
  qualityRequirement: z.enum(qualityTuple, {
    error: "Select a quality requirement.",
  }),
  repeatedPrefixShare: z.coerce
    .number({ error: "Enter repeated prefix share (0–100%)." })
    .min(0, "Repeated prefix share must be between 0% and 100%.")
    .max(100, "Repeated prefix share must be between 0% and 100%."),
  deferrableShare: z.coerce
    .number({ error: "Enter 24h-deferrable share (0–100%)." })
    .min(0, "Deferrable share must be between 0% and 100%.")
    .max(100, "Deferrable share must be between 0% and 100%."),
});

export const workloadLinesSchema = z
  .array(workloadLineSchema)
  .min(1, "Add at least 1 workload line.")
  .max(
    MAX_WORKLOAD_LINES,
    `Workloads are capped at ${MAX_WORKLOAD_LINES} lines.`,
  );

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
    requestsPerMonth: z.string().max(20),
    avgInputTokens: z.string().max(20),
    avgOutputTokens: z.string().max(20),
    taskType: z.enum(taskTypeTuple),
    qualityRequirement: z.enum(qualityTuple),
    repeatedPrefixShare: z.string().max(10),
    deferrableShare: z.string().max(10),
  })
  .strip();

export const workloadDraftSchema = z
  .object({
    schemaVersion: z.literal(WORKLOAD_DRAFT_SCHEMA_VERSION),
    lines: z.array(draftLineSchema).min(1).max(MAX_WORKLOAD_LINES),
  })
  .strip();

export function createBlankDraftLine(index = 1): DraftWorkloadLine {
  const defaultModelId = MODELS[0]?.id ?? "gpt-6.3-astra";
  return {
    id: `line-${index}-${Math.random().toString(36).slice(2, 7)}`,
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

export type LineFieldErrors = Partial<
  Record<keyof WorkloadLineInput | "modelId", string>
>;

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
    const candidate = {
      ...draft,
      requestsPerMonth:
        draft.requestsPerMonth.trim() === ""
          ? undefined
          : Number(draft.requestsPerMonth),
      avgInputTokens:
        draft.avgInputTokens.trim() === ""
          ? undefined
          : Number(draft.avgInputTokens),
      avgOutputTokens:
        draft.avgOutputTokens.trim() === ""
          ? undefined
          : Number(draft.avgOutputTokens),
      repeatedPrefixShare:
        draft.repeatedPrefixShare.trim() === ""
          ? undefined
          : Number(draft.repeatedPrefixShare),
      deferrableShare:
        draft.deferrableShare.trim() === ""
          ? undefined
          : Number(draft.deferrableShare),
    };

    const result = workloadLineSchema.safeParse(candidate);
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
