import type { WorkloadLineInput } from "@/lib/cost-engine";

export const GEMINI_INTAKE_MODEL = "gemini-3.5-flash-lite" as const;
export const INTAKE_MAX_INPUT_CHARS = 2000;
export const INTAKE_TIMEOUT_MS = 12_000;
export const INTAKE_MAX_OUTPUT_TOKENS = 2048;

/** Hard daily spend ceiling in microdollars ($5.00/day per ADR-0003). */
export const DAILY_LLM_SPEND_CAP_MICRODOLLARS = 5_000_000;
/** Global daily request cap on Google AI Studio Free Tier. */
export const DAILY_GLOBAL_REQUEST_CAP = 500;
/** Per-IP hourly rate limit for intake requests (per docs/spec.md). */
export const INTAKE_RATE_LIMIT_MAX_REQUESTS = 10;
export const INTAKE_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

/**
 * Gemini 3.5 Flash-Lite verified pricing (PRICING_SOURCES.md, 2026-12-17):
 * $0.30 / 1M input tokens = 0.3 microdollars / token
 * $2.50 / 1M output tokens = 2.5 microdollars / token
 */
export const GEMINI_INPUT_MICRODOLLARS_PER_TOKEN = 0.3;
export const GEMINI_OUTPUT_MICRODOLLARS_PER_TOKEN = 2.5;
export const WORST_CASE_INPUT_TOKENS = 3_000;
export const WORST_CASE_RESERVE_MICRODOLLARS = Math.ceil(
  WORST_CASE_INPUT_TOKENS * GEMINI_INPUT_MICRODOLLARS_PER_TOKEN +
    INTAKE_MAX_OUTPUT_TOKENS * GEMINI_OUTPUT_MICRODOLLARS_PER_TOKEN,
);

export const INFERABLE_WORKLOAD_FIELDS = [
  "label",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "deferrableShare",
] as const;

export type InferableWorkloadField = (typeof INFERABLE_WORKLOAD_FIELDS)[number];

export interface ExtractedWorkloadLine extends WorkloadLineInput {
  id: string;
  label: string;
  inferredFields: InferableWorkloadField[];
}

export type IntakeErrorCode =
  | "INVALID_REQUEST"
  | "INPUT_TOO_LONG"
  | "AI_DISABLED"
  | "AI_UNCONFIGURED"
  | "GUARD_UNAVAILABLE"
  | "RATE_LIMITED"
  | "DAILY_CAP_REACHED"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_AI_OUTPUT";

export interface IntakeSuccessResult {
  ok: true;
  fallbackToManual: false;
  model: typeof GEMINI_INTAKE_MODEL;
  lines: ExtractedWorkloadLine[];
}

export interface IntakeFailureResult {
  ok: false;
  fallbackToManual: true;
  code: IntakeErrorCode;
  message: string;
  retryAfterSeconds?: number;
}

export type IntakeResult = IntakeSuccessResult | IntakeFailureResult;

export interface GeminiGenerationRequest {
  model: typeof GEMINI_INTAKE_MODEL;
  systemInstruction: string;
  userPrompt: string;
  timeoutMs: number;
  maxOutputTokens: number;
}

export interface GeminiGenerationResponse {
  rawText: string;
  usage?: {
    promptTokens: number;
    candidateTokens: number;
  };
}

export interface GeminiIntakeClient {
  generateWorkloadJson(
    req: GeminiGenerationRequest,
  ): Promise<GeminiGenerationResponse>;
}

export interface IntakeEnv {
  GEMINI_API_KEY?: string;
  AI_INTAKE_ENABLED?: string;
  IP_HASH_SECRET?: string;
}
