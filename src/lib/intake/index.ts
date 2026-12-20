import { z } from "zod";
import { QUALITY_REQUIREMENTS, TASK_TYPES, type QualityRequirement, type TaskType } from "@/data/models";
import { MAX_WORKLOAD_LINES, workloadLineSchema } from "@/lib/workload-schema";
import {
  getDefaultIntakeGuardStore,
  getUtcDateKey,
  hashVisitorIp,
  type IntakeGuardStore,
} from "./guard-store";
import { buildIntakePrompts } from "./prompt";
import {
  DAILY_GLOBAL_REQUEST_CAP,
  DAILY_LLM_SPEND_CAP_MICRODOLLARS,
  GEMINI_INPUT_MICRODOLLARS_PER_TOKEN,
  GEMINI_INTAKE_MODEL,
  GEMINI_OUTPUT_MICRODOLLARS_PER_TOKEN,
  INFERABLE_WORKLOAD_FIELDS,
  INTAKE_MAX_INPUT_CHARS,
  INTAKE_MAX_OUTPUT_TOKENS,
  INTAKE_RATE_LIMIT_MAX_REQUESTS,
  INTAKE_RATE_LIMIT_WINDOW_MS,
  INTAKE_TIMEOUT_MS,
  WORST_CASE_RESERVE_MICRODOLLARS,
  type ExtractedWorkloadLine,
  type GeminiIntakeClient,
  type InferableWorkloadField,
  type IntakeEnv,
  type IntakeResult,
} from "./types";

export * from "./types";
export {
  createInMemoryIntakeGuardStore,
  getDefaultIntakeGuardStore,
  getUtcDateKey,
  hashVisitorIp,
  type IntakeGuardStore,
} from "./guard-store";
export {
  PostgresIntakeGuardStore,
  createPostgresIntakeGuardStore,
} from "./postgres-guard-store";

const taskTypeTuple = TASK_TYPES as unknown as [TaskType, ...TaskType[]];
const qualityTuple = QUALITY_REQUIREMENTS as unknown as [
  QualityRequirement,
  ...QualityRequirement[],
];
const inferableFieldTuple = INFERABLE_WORKLOAD_FIELDS as unknown as [
  InferableWorkloadField,
  ...InferableWorkloadField[],
];

const intakeRequestSchema = z.strictObject({
  text: z.string().max(INTAKE_MAX_INPUT_CHARS).trim().min(1),
});

const geminiLineOutputSchema = z.strictObject({
  label: z.string().trim().max(80).optional().default(""),
  modelId: z.string().trim().min(1),
  requestsPerMonth: z.number(),
  avgInputTokens: z.number(),
  avgOutputTokens: z.number(),
  taskType: z.enum(taskTypeTuple),
  qualityRequirement: z.enum(qualityTuple),
  repeatedPrefixShare: z.number(),
  deferrableShare: z.number(),
  inferredFields: z.array(z.enum(inferableFieldTuple)).max(9).optional().default([]),
});

const geminiEnvelopeSchema = z.strictObject({
  rejected: z.boolean().optional().default(false),
  lines: z.array(geminiLineOutputSchema).max(MAX_WORKLOAD_LINES),
});

function hasAllFieldsInferred(
  inferredFields: readonly InferableWorkloadField[],
): boolean {
  const uniqueInferred = new Set(inferredFields);
  return INFERABLE_WORKLOAD_FIELDS.every((field) => uniqueInferred.has(field));
}

export interface ProcessIntakeInput {
  body: unknown;
  clientIp: string;
}

export interface ProcessIntakeDeps {
  env?: IntakeEnv;
  geminiClient: GeminiIntakeClient;
  guardStore?: IntakeGuardStore;
  nowMs?: number;
}

function isInputTooLong(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return false;
  }
  const text = (body as Record<string, unknown>).text;
  return typeof text === "string" && text.length > INTAKE_MAX_INPUT_CHARS;
}

export function isAiIntakeEnabled(rawFlag: string | undefined): boolean {
  if (rawFlag === undefined) return false;
  return rawFlag.trim().toLowerCase() === "true";
}

export async function processWorkloadIntake(
  input: ProcessIntakeInput,
  deps: ProcessIntakeDeps,
): Promise<IntakeResult> {
  const env = deps.env ?? process.env;
  const guardStore = deps.guardStore ?? getDefaultIntakeGuardStore();
  const nowMs = deps.nowMs ?? Date.now();

  if (!isAiIntakeEnabled(env.AI_INTAKE_ENABLED)) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "AI_DISABLED",
      message:
        "AI plain-English intake is currently turned off. Please use the manual workload form below.",
    };
  }

  const apiKey = env.GEMINI_API_KEY?.trim() ?? "";
  if (apiKey.length === 0) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "AI_UNCONFIGURED",
      message:
        "AI plain-English intake is not configured on this server. Please use the manual workload form below.",
    };
  }

  const parsedBody = intakeRequestSchema.safeParse(input.body);
  if (!parsedBody.success) {
    if (isInputTooLong(input.body)) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "INPUT_TOO_LONG",
        message: `Description exceeds the ${INTAKE_MAX_INPUT_CHARS}-character limit. Please shorten it or use the manual workload form below.`,
      };
    }
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_REQUEST",
      message: "Invalid intake request. Please enter your workload manually below.",
    };
  }

  const ipHash = hashVisitorIp(input.clientIp, env.IP_HASH_SECRET);
  let rateLimit;
  try {
    rateLimit = await guardStore.checkAndConsumeIpRateLimit({
      ipHash,
      nowMs,
      windowMs: INTAKE_RATE_LIMIT_WINDOW_MS,
      maxRequests: INTAKE_RATE_LIMIT_MAX_REQUESTS,
    });
  } catch {
    return {
      ok: false,
      fallbackToManual: true,
      code: "GUARD_UNAVAILABLE",
      message:
        "AI intake safety checks are temporarily unavailable. Please use the manual workload form below.",
    };
  }

  if (!rateLimit.allowed) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "RATE_LIMITED",
      retryAfterSeconds: rateLimit.retryAfterSeconds,
      message:
        "Hourly AI intake limit reached for your IP. Please use the manual workload form below.",
    };
  }

  const utcDate = getUtcDateKey(nowMs);
  let budgetReservation;
  try {
    budgetReservation = await guardStore.reserveDailyBudget({
      utcDate,
      worstCaseMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
      maxDailyMicrodollars: DAILY_LLM_SPEND_CAP_MICRODOLLARS,
      maxDailyRequests: DAILY_GLOBAL_REQUEST_CAP,
    });
  } catch {
    return {
      ok: false,
      fallbackToManual: true,
      code: "GUARD_UNAVAILABLE",
      message:
        "AI intake budget guard is temporarily unavailable. Please use the manual workload form below.",
    };
  }

  if (!budgetReservation.allowed) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "DAILY_CAP_REACHED",
      message:
        "Daily AI intake capacity has been reached. Please use the manual workload form below.",
    };
  }

  const { systemInstruction, userPrompt } = buildIntakePrompts(parsedBody.data.text);

  let response;
  try {
    response = await deps.geminiClient.generateWorkloadJson({
      model: GEMINI_INTAKE_MODEL,
      systemInstruction,
      userPrompt,
      timeoutMs: INTAKE_TIMEOUT_MS,
      maxOutputTokens: INTAKE_MAX_OUTPUT_TOKENS,
    });
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    if (isTimeout) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "UPSTREAM_TIMEOUT",
        message:
          "AI intake timed out. Please enter your workload manually below.",
      };
    }
    return {
      ok: false,
      fallbackToManual: true,
      code: "UPSTREAM_ERROR",
      message:
        "AI intake is temporarily unavailable. Please enter your workload manually below.",
    };
  }

  if (response.usage) {
    const actualMicrodollars = Math.ceil(
      response.usage.promptTokens * GEMINI_INPUT_MICRODOLLARS_PER_TOKEN +
        response.usage.candidateTokens * GEMINI_OUTPUT_MICRODOLLARS_PER_TOKEN,
    );
    try {
      await guardStore.reconcileDailySpend({
        utcDate,
        reservedMicrodollars: WORST_CASE_RESERVE_MICRODOLLARS,
        actualMicrodollars,
      });
    } catch {
      console.warn("[intake] Daily spend reconciliation failed; keeping worst-case reservation.");
    }
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(response.rawText);
  } catch {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_AI_OUTPUT",
      message:
        "AI output was not valid JSON. Please enter your workload manually below.",
    };
  }
  const envelopeResult = geminiEnvelopeSchema.safeParse(parsedJson);
  if (!envelopeResult.success) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_AI_OUTPUT",
      message:
        "AI output did not match the strict workload schema. Please use the manual workload form below.",
    };
  }

  if (envelopeResult.data.rejected || envelopeResult.data.lines.length === 0) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_AI_OUTPUT",
      message:
        "Could not extract a valid LLM workload from that description. Your draft lines are unchanged—please use the manual workload form below.",
    };
  }

  const validatedLines: ExtractedWorkloadLine[] = [];
  for (const line of envelopeResult.data.lines) {
    const { inferredFields, ...workloadFields } = line;
    const strictLine = workloadLineSchema.safeParse({
      id: `intake-${crypto.randomUUID()}`,
      ...workloadFields,
    });
    if (!strictLine.success) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_AI_OUTPUT",
        message:
          "AI output contained invalid workload fields. Please use the manual workload form below.",
      };
    }
    validatedLines.push({
      ...strictLine.data,
      inferredFields,
    });
  }

  if (validatedLines.every((line) => hasAllFieldsInferred(line.inferredFields))) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_AI_OUTPUT",
      message:
        "Could not ground any workload fields in your description. Your draft lines are unchanged—please use the manual workload form below.",
    };
  }

  return {
    ok: true,
    fallbackToManual: false,
    model: GEMINI_INTAKE_MODEL,
    lines: validatedLines,
  };
}
